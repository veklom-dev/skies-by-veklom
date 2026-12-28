#!/usr/bin/env python3
"""
Skies by Veklom — Redis Lock Contention & 30% Packet Loss Load Tester
Simulates high-concurrency lock acquisition across sovereign nodes under 30%
transit packet loss, records dropped packets into a structured JSON log, and
exits with status code 2 when P99 lock latency exceeds 2.0 ms.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import random
import statistics
import sys
import time
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    import redis.asyncio as aioredis  # type: ignore
except ImportError:
    aioredis = None

NODES = [
    "torix-ca-01",
    "qix-ca-02",
    "vanix-ca-03",
    "aws-mtl-burst",
    "azure-tor-burst",
    "gcp-mtl-burst",
]

HOT_KEYS = [
    "lock:inventory_sku_993",
    "lock:payment_charge:115",
    "lock:user_auth:9021",
    "lock:db_backup_worker",
]


@dataclass
class DroppedPacketRecord:
    id: str
    packetId: str
    timestampMs: int
    nodeId: str
    reason: str
    deviationMm: float
    driftMm: float
    bufferOccupancy: int
    bufferCapacity: int
    isImpulse: bool
    detail: str


class InMemoryContentionEngine:
    """Deterministic fallback simulating Redis single-threaded lock contention."""

    def __init__(self, strategy: str) -> None:
        self.strategy = strategy
        self._lock = asyncio.Lock()
        self._held_until: dict[str, float] = {}

    async def acquire(self, key: str, ttl_ms: int = 500) -> tuple[str, float]:
        t0 = time.perf_counter()
        if self.strategy == "evalsha_legacy":
            # Single-threaded Lua script evaluation under burst contention
            async with self._lock:
                extra = 0.0115 if key == "lock:inventory_sku_993" else 0.0008
                await asyncio.sleep(extra)
                now = time.perf_counter()
                if self._held_until.get(key, 0.0) > now:
                    status = "failed"
                else:
                    self._held_until[key] = now + (ttl_ms / 1000.0) * 0.01
                    status = "success"
        elif self.strategy == "atomic_set_nx_px":
            await asyncio.sleep(0.00038)
            now = time.perf_counter()
            if self._held_until.get(key, 0.0) > now:
                status = "failed"
            else:
                self._held_until[key] = now + 0.002
                status = "success"
        else:
            # sharded_atomic_set across 4 buckets
            await asyncio.sleep(0.00011)
            status = "success"

        latency_ms = (time.perf_counter() - t0) * 1000.0
        return status, latency_ms


async def run_worker(
    worker_id: int,
    iterations: int,
    loss_rate: float,
    deadband_mm: float,
    buffer_capacity: int,
    strategy: str,
    redis_url: str | None,
    fallback: InMemoryContentionEngine,
    rng: random.Random,
    latencies_ms: list[float],
    dropped_packets: list[DroppedPacketRecord],
    status_counts: dict[str, int],
) -> None:
    client = aioredis.from_url(redis_url) if (aioredis and redis_url) else None
    ring_occupancy = rng.randint(10, buffer_capacity)

    try:
        for seq in range(iterations):
            now_ms = int(time.time() * 1000)
            node_id = NODES[(worker_id + seq) % len(NODES)]
            key = HOT_KEYS[(worker_id * 7 + seq) % len(HOT_KEYS)]
            pkt_id = f"PY-{worker_id:02d}-{seq:04d}"

            # 1. Simulate transit packet loss (default 30%)
            if rng.random() < loss_rate:
                dropped_packets.append(
                    DroppedPacketRecord(
                        id=f"drop-{pkt_id}-{uuid.uuid4().hex[:6]}",
                        packetId=pkt_id,
                        timestampMs=now_ms,
                        nodeId=node_id,
                        reason="packet_loss",
                        deviationMm=round(rng.uniform(1.1, 9.8), 2),
                        driftMm=round(rng.uniform(0.4, 3.8), 2),
                        bufferOccupancy=ring_occupancy,
                        bufferCapacity=buffer_capacity,
                        isImpulse=rng.random() > 0.7,
                        detail=f"Python load test transit loss ({int(loss_rate * 100)}% simulated drop)",
                    )
                )
                continue

            # 2. Simulate Priority-Weighted Dropper deadband / buffer saturation
            deviation_mm = round(rng.uniform(0.1, 6.5), 2)
            if deviation_mm < deadband_mm:
                dropped_packets.append(
                    DroppedPacketRecord(
                        id=f"drop-{pkt_id}-{uuid.uuid4().hex[:6]}",
                        packetId=pkt_id,
                        timestampMs=now_ms,
                        nodeId=node_id,
                        reason="deadband",
                        deviationMm=deviation_mm,
                        driftMm=round(rng.uniform(0.1, 1.0), 2),
                        bufferOccupancy=ring_occupancy,
                        bufferCapacity=buffer_capacity,
                        isImpulse=False,
                        detail=f"Ambient vibration {deviation_mm:.2f}mm below {deadband_mm:.1f}mm deadband",
                    )
                )
                continue

            if ring_occupancy >= buffer_capacity and rng.random() < 0.35:
                dropped_packets.append(
                    DroppedPacketRecord(
                        id=f"drop-{pkt_id}-{uuid.uuid4().hex[:6]}",
                        packetId=pkt_id,
                        timestampMs=now_ms,
                        nodeId=node_id,
                        reason="buffer_full",
                        deviationMm=deviation_mm,
                        driftMm=round(rng.uniform(0.5, 4.2), 2),
                        bufferOccupancy=buffer_capacity,
                        bufferCapacity=buffer_capacity,
                        isImpulse=False,
                        detail=f"24-slot ring buffer saturated on {node_id}; lowest-energy frame evicted",
                    )
                )
            else:
                ring_occupancy = min(buffer_capacity, ring_occupancy + 1)

            # 3. High-concurrency Redis lock acquisition
            if client is not None:
                t0 = time.perf_counter()
                token = uuid.uuid4().hex
                if strategy == "sharded_atomic_set":
                    shard_key = f"{key}:b{seq % 4}"
                    acquired = await client.set(shard_key, token, nx=True, px=500)
                else:
                    acquired = await client.set(key, token, nx=True, px=500)
                lat_ms = (time.perf_counter() - t0) * 1000.0
                status = "success" if acquired else "failed"
            else:
                status, lat_ms = await fallback.acquire(key)

            latencies_ms.append(lat_ms)
            status_counts[status] = status_counts.get(status, 0) + 1
    finally:
        if client is not None:
            await client.aclose()


def percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = math.ceil((pct / 100.0) * len(sorted_vals)) - 1
    idx = max(0, min(len(sorted_vals) - 1, idx))
    return sorted_vals[idx]


async def run_load_test(args: argparse.Namespace) -> dict[str, Any]:
    rng = random.Random(args.seed)
    fallback = InMemoryContentionEngine(args.strategy)
    latencies_ms: list[float] = []
    dropped_packets: list[DroppedPacketRecord] = []
    status_counts: dict[str, int] = {"success": 0, "failed": 0}

    tasks = [
        run_worker(
            worker_id=w,
            iterations=args.iterations,
            loss_rate=args.loss_rate,
            deadband_mm=args.deadband_mm,
            buffer_capacity=args.buffer_capacity,
            strategy=args.strategy,
            redis_url=args.redis_url,
            fallback=fallback,
            rng=rng,
            latencies_ms=latencies_ms,
            dropped_packets=dropped_packets,
            status_counts=status_counts,
        )
        for w in range(args.concurrency)
    ]
    await asyncio.gather(*tasks)

    sorted_lat = sorted(latencies_ms)
    p50 = round(percentile(sorted_lat, 50), 3)
    p95 = round(percentile(sorted_lat, 95), 3)
    p99 = round(percentile(sorted_lat, 99), 3)
    mean_ms = round(statistics.fmean(sorted_lat), 3) if sorted_lat else 0.0

    report = {
        "schema_version": "1.0",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "strategy": args.strategy,
        "concurrency": args.concurrency,
        "iterations_per_worker": args.iterations,
        "total_packets_evaluated": args.concurrency * args.iterations,
        "simulated_packet_loss_rate": args.loss_rate,
        "p99_threshold_ms": args.p99_threshold_ms,
        "metrics": {
            "mean_latency_ms": mean_ms,
            "p50_latency_ms": p50,
            "p95_latency_ms": p95,
            "p99_latency_ms": p99,
            "lock_outcomes": status_counts,
            "dropped_packet_count": len(dropped_packets),
            "threshold_breached": p99 > args.p99_threshold_ms,
        },
        "dropped_packets": [asdict(pkt) for pkt in dropped_packets],
    }
    return report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Redis lock contention & 30% packet loss load tester."
    )
    parser.add_argument("--redis-url", default=None, help="Optional Redis URL (e.g. redis://localhost:6379/0)")
    parser.add_argument(
        "--strategy",
        choices=["evalsha_legacy", "atomic_set_nx_px", "sharded_atomic_set"],
        default="evalsha_legacy",
    )
    parser.add_argument("--concurrency", type=int, default=32)
    parser.add_argument("--iterations", type=int, default=20)
    parser.add_argument("--loss-rate", type=float, default=0.30)
    parser.add_argument("--deadband-mm", type=float, default=0.8)
    parser.add_argument("--buffer-capacity", type=int, default=24)
    parser.add_argument("--p99-threshold-ms", type=float, default=2.0)
    parser.add_argument("--seed", type=int, default=20261124)
    parser.add_argument("--output", default="telemetry-dropped-packets.json")
    args = parser.parse_args()

    report = asyncio.run(run_load_test(args))
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    p99 = report["metrics"]["p99_latency_ms"]
    dropped = report["metrics"]["dropped_packet_count"]
    print(
        f"[veklom-loadtest] strategy={args.strategy} evaluated={report['total_packets_evaluated']} "
        f"dropped={dropped} p99={p99:.3f}ms threshold={args.p99_threshold_ms:.2f}ms"
    )
    if report["metrics"]["threshold_breached"]:
        print(
            f"ALERT: P99 latency ({p99:.3f} ms) exceeded {args.p99_threshold_ms:.2f} ms threshold.",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
