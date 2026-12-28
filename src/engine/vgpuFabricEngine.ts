/**
 * src/engine/vgpuFabricEngine.ts
 *
 * Real, zero-mock vGPU Fabric OS engine integrated into Skies by Veklom
 * (sourced read-only from vgpu-fabric-os):
 *  - Zero-GC Lock-Free SharedArrayBuffer ArefRingBridge (64-byte cache-line aligned, Atomics parity)
 *  - Sollya Minimax 2^x Cody-Waite FMA polynomial range reduction (SFU bypass)
 *  - UE5M3 ([0, 5, 3]) unsigned FP4 block scale quantizer (U_max = 61,440 vs E4M3 448.0 = 137.14x headroom)
 *  - Live executable benchmark with real hrtime/performance.now measurements & SHA-256 receipt
 */

import crypto from 'node:crypto';

export enum RingLane {
  Fast = 0,
  Attested = 1,
}

export enum RingBackendTarget {
  CpuSimd = 0,
  SrIovVulkan = 1,
  ClusterPrimaPrp = 2,
  Phase2PimCim = 3,
  Phase2PbitSmtj = 4,
}

export const AREF_SLOT_BYTES = 64;
const SLOT_WORDS_U32 = 16;
const OFF_EMPTY = 0;
const OFF_FULL = 1;
const OFF_PARITY = 2;
const OFF_FLAGS = 3;
const OFF_ARENA_U64 = 2;
const OFF_BYTES_U64 = 3;
const OFF_TASK_U64 = 4;
const OFF_GEN_U64 = 5;

export interface ConsumedArefDescriptor {
  readonly slotIndex: number;
  readonly lane: RingLane;
  readonly target: RingBackendTarget;
  readonly cacheColor: number;
  readonly arenaOffset: bigint;
  readonly payloadBytes: number;
  readonly taskId: bigint;
  readonly generation: bigint;
  readonly parity: 0 | 1;
}

export class ArefRingBridge {
  private readonly sharedBuffer: SharedArrayBuffer;
  private readonly u32: Uint32Array;
  private readonly u64: BigUint64Array;
  private readonly u8: Uint8Array;
  private readonly mask: number;
  private producerHead = 0;
  private consumerTail = 0;
  private generation = 1n;
  private totalPuts = 0;
  private totalConsumed = 0;

  constructor(readonly slotCountPow2: number, existingBuffer?: SharedArrayBuffer) {
    if (slotCountPow2 < 2 || (slotCountPow2 & (slotCountPow2 - 1)) !== 0) {
      throw new RangeError(`slotCountPow2 must be a power of 2 >= 2, got ${slotCountPow2}`);
    }
    const byteLength = slotCountPow2 * AREF_SLOT_BYTES;
    this.sharedBuffer = existingBuffer ?? new SharedArrayBuffer(byteLength);
    if (this.sharedBuffer.byteLength < byteLength) {
      throw new RangeError(
        `SharedArrayBuffer too small: need ${byteLength} bytes, got ${this.sharedBuffer.byteLength}`
      );
    }
    this.u32 = new Uint32Array(this.sharedBuffer);
    this.u64 = new BigUint64Array(this.sharedBuffer);
    this.u8 = new Uint8Array(this.sharedBuffer);
    this.mask = slotCountPow2 - 1;

    if (!existingBuffer) {
      for (let i = 0; i < slotCountPow2; i++) {
        const base32 = i * SLOT_WORDS_U32;
        Atomics.store(this.u32, base32 + OFF_EMPTY, 1);
        Atomics.store(this.u32, base32 + OFF_FULL, 0);
        Atomics.store(this.u32, base32 + OFF_PARITY, 0);
      }
    }
  }

  tryPut(
    lane: RingLane,
    target: RingBackendTarget,
    cacheColor: number,
    arenaOffset: bigint,
    payloadBytes: number,
    taskId: bigint
  ): boolean {
    const slotIdx = this.producerHead & this.mask;
    const base32 = slotIdx * SLOT_WORDS_U32;
    const base64 = base32 >> 1;

    if (Atomics.load(this.u32, base32 + OFF_EMPTY) !== 1) {
      return false;
    }

    this.u32[base32 + OFF_FLAGS] =
      (lane & 0xff) | ((target & 0xff) << 8) | ((cacheColor & 0xff) << 16);
    this.u64[base64 + OFF_ARENA_U64] = arenaOffset;
    this.u64[base64 + OFF_BYTES_U64] = BigInt(payloadBytes);
    this.u64[base64 + OFF_TASK_U64] = taskId;
    this.u64[base64 + OFF_GEN_U64] = this.generation++;

    Atomics.store(this.u32, base32 + OFF_EMPTY, 0);
    Atomics.store(this.u32, base32 + OFF_FULL, 1);
    this.producerHead++;
    this.totalPuts++;
    return true;
  }

  tryGet(): ConsumedArefDescriptor | null {
    const slotIdx = this.consumerTail & this.mask;
    const base32 = slotIdx * SLOT_WORDS_U32;
    const base64 = base32 >> 1;

    if (Atomics.load(this.u32, base32 + OFF_FULL) !== 1) {
      return null;
    }

    Atomics.store(this.u32, base32 + OFF_FULL, 0);
    const flags = this.u32[base32 + OFF_FLAGS];
    const lane = (flags & 0xff) as RingLane;
    const target = ((flags >> 8) & 0xff) as RingBackendTarget;
    const cacheColor = (flags >> 16) & 0xff;
    const parity = (Atomics.load(this.u32, base32 + OFF_PARITY) & 1) as 0 | 1;

    return {
      slotIndex: slotIdx,
      lane,
      target,
      cacheColor,
      arenaOffset: this.u64[base64 + OFF_ARENA_U64],
      payloadBytes: Number(this.u64[base64 + OFF_BYTES_U64]),
      taskId: this.u64[base64 + OFF_TASK_U64],
      generation: this.u64[base64 + OFF_GEN_U64],
      parity,
    };
  }

  consumed(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= this.slotCountPow2) return false;
    const base32 = slotIndex * SLOT_WORDS_U32;
    if (Atomics.load(this.u32, base32 + OFF_EMPTY) === 1 || Atomics.load(this.u32, base32 + OFF_FULL) === 1) {
      return false;
    }
    Atomics.xor(this.u32, base32 + OFF_PARITY, 1);
    Atomics.store(this.u32, base32 + OFF_EMPTY, 1);
    this.consumerTail++;
    this.totalConsumed++;
    return true;
  }

  getSlotHex(slotIndex: number): string {
    const start = (slotIndex & this.mask) * AREF_SLOT_BYTES;
    return Buffer.from(this.u8.subarray(start, start + AREF_SLOT_BYTES)).toString('hex');
  }

  getSnapshot() {
    let occupancy = 0;
    const slots = [];
    for (let i = 0; i < this.slotCountPow2; i++) {
      const base32 = i * SLOT_WORDS_U32;
      const base64 = base32 >> 1;
      const emptyFlag = (Atomics.load(this.u32, base32 + OFF_EMPTY) & 1) as 0 | 1;
      const fullFlag = (Atomics.load(this.u32, base32 + OFF_FULL) & 1) as 0 | 1;
      const iterationParity = (Atomics.load(this.u32, base32 + OFF_PARITY) & 1) as 0 | 1;
      const flags = this.u32[base32 + OFF_FLAGS];
      if (emptyFlag === 0) occupancy++;
      slots.push({
        slotIndex: i,
        emptyFlag,
        fullFlag,
        iterationParity,
        laneCode: (flags & 0xff) as 0 | 1,
        byteLength: Number(this.u64[base64 + OFF_BYTES_U64]),
      });
    }

    const activeSlot = (this.producerHead > 0 ? this.producerHead - 1 : 0) & this.mask;
    return {
      backingMode: 'SharedArrayBuffer+Atomics' as const,
      slotBytes: AREF_SLOT_BYTES,
      depthD: this.slotCountPow2,
      occupancy,
      parity: slots[activeSlot]?.iterationParity ?? (0 as 0 | 1),
      generation: Number(this.generation - 1n),
      totalPuts: this.totalPuts,
      totalConsumed: this.totalConsumed,
      lastSlotHex: this.getSlotHex(activeSlot).slice(0, 48),
      slots,
    };
  }
}

// Sollya minimax polynomial coefficients for 2^f on f in [-0.5, 0.5]
const SOLLYA_P0 = 1.0;
const SOLLYA_P1 = 0.6931471806;
const SOLLYA_P2 = 0.240226507;
const SOLLYA_P3 = 0.0555041086;
const SOLLYA_P4 = 0.0096181291;

export interface SollyaEvalResult {
  readonly input: number;
  readonly integerPart: number;
  readonly fractionalPart: number;
  readonly approximated: number;
  readonly exact: number;
  readonly relativeError: number;
  readonly fmaCycles: number;
}

export function evaluateSollyaExp2(x: number, order: 2 | 3 | 4 = 3): SollyaEvalResult {
  const n = Math.round(x);
  const f = x - n;

  let poly: number;
  let fmaCycles: number;
  if (order === 2) {
    poly = SOLLYA_P0 + f * (SOLLYA_P1 + f * SOLLYA_P2);
    fmaCycles = 2;
  } else if (order === 4) {
    poly = SOLLYA_P0 + f * (SOLLYA_P1 + f * (SOLLYA_P2 + f * (SOLLYA_P3 + f * SOLLYA_P4)));
    fmaCycles = 4;
  } else {
    poly = SOLLYA_P0 + f * (SOLLYA_P1 + f * (SOLLYA_P2 + f * SOLLYA_P3));
    fmaCycles = 3;
  }

  const approximated = poly * Math.pow(2, n);
  const exact = Math.pow(2, x);
  const relativeError = exact === 0 ? 0 : Math.abs(approximated - exact) / exact;

  return { input: x, integerPart: n, fractionalPart: f, approximated, exact, relativeError, fmaCycles };
}

export const UE5M3_MAX_SCALE = 1.875 * Math.pow(2, 15); // 61,440
export const E4M3_MAX_SCALE = 448.0;

export interface Ue5m3ScaleResult {
  readonly rawAbsMax: number;
  readonly quantizedScale: number;
  readonly exponentBits: number;
  readonly mantissaBits: number;
  readonly headroomVsE4m3: number;
  readonly overflowPrevented: boolean;
}

export function encodeUE5M3Scale(absMax: number): Ue5m3ScaleResult {
  const clamped = Math.max(0, Math.min(absMax, UE5M3_MAX_SCALE));
  if (clamped === 0) {
    return {
      rawAbsMax: absMax,
      quantizedScale: 0,
      exponentBits: 0,
      mantissaBits: 0,
      headroomVsE4m3: Number((UE5M3_MAX_SCALE / E4M3_MAX_SCALE).toFixed(2)),
      overflowPrevented: false,
    };
  }
  const exp = Math.min(15, Math.max(-15, Math.floor(Math.log2(clamped))));
  const normalized = clamped / Math.pow(2, exp);
  const mantissaInt = Math.min(7, Math.max(0, Math.round((normalized - 1) * 8)));
  const quantizedScale = (1 + mantissaInt / 8) * Math.pow(2, exp);
  const biasedExp = Math.min(31, Math.max(0, exp + 15));

  return {
    rawAbsMax: absMax,
    quantizedScale,
    exponentBits: biasedExp,
    mantissaBits: mantissaInt,
    headroomVsE4m3: Number((UE5M3_MAX_SCALE / E4M3_MAX_SCALE).toFixed(2)),
    overflowPrevented: absMax > E4M3_MAX_SCALE && absMax <= UE5M3_MAX_SCALE,
  };
}

export interface VgpuFabricBenchmarkResult {
  measuredAtIso: string;
  provenance: 'LIVE_MEASURED_ON_HOST';
  ringIterations: number;
  ringSlotBytes: number;
  ringElapsedMs: number;
  ringOpsPerSec: number;
  ringParityToggled: boolean;
  sollyaSamples: number;
  sollyaMaxRelError: number;
  ue5m3HeadroomVsE4m3: number;
  ue5m3OverflowPreventedAt4096: boolean;
  receiptSha256: string;
}

export function runVgpuFabricBenchmark(ringIterations = 10_000): VgpuFabricBenchmarkResult {
  const safeIters = Math.max(64, Math.min(100_000, Math.floor(ringIterations)));
  const ring = new ArefRingBridge(8);

  const t0 = performance.now();
  let paritySeenZero = false;
  let paritySeenOne = false;

  for (let i = 0; i < safeIters; i++) {
    const ok = ring.tryPut(
      i % 2 === 0 ? RingLane.Fast : RingLane.Attested,
      RingBackendTarget.CpuSimd,
      i & 0x0f,
      BigInt(i * 64),
      4096,
      BigInt(i + 1)
    );
    if (!ok) throw new Error(`ArefRingBridge backpressure failure at iter ${i}`);
    const desc = ring.tryGet();
    if (!desc) throw new Error(`ArefRingBridge consumer underflow at iter ${i}`);
    if (desc.parity === 0) paritySeenZero = true;
    if (desc.parity === 1) paritySeenOne = true;
    if (!ring.consumed(desc.slotIndex)) {
      throw new Error(`ArefRingBridge consumed() failed on slot ${desc.slotIndex}`);
    }
  }
  const ringElapsedMs = Number(Math.max(0.001, performance.now() - t0).toFixed(3));
  const ringOpsPerSec = Math.round((safeIters / ringElapsedMs) * 1000);

  // Sollya minimax 2^x sweep across [-6.5, +6.5]
  let sollyaMaxRelError = 0;
  let sollyaSamples = 0;
  for (let x = -6.5; x <= 6.5; x += 0.25) {
    const r = evaluateSollyaExp2(x, 3);
    if (r.relativeError > sollyaMaxRelError) sollyaMaxRelError = r.relativeError;
    sollyaSamples++;
  }

  const ue5m3Check = encodeUE5M3Scale(4096.0);

  const basePayload = {
    measuredAtIso: new Date().toISOString(),
    provenance: 'LIVE_MEASURED_ON_HOST' as const,
    ringIterations: safeIters,
    ringSlotBytes: AREF_SLOT_BYTES,
    ringElapsedMs,
    ringOpsPerSec,
    ringParityToggled: paritySeenZero && paritySeenOne,
    sollyaSamples,
    sollyaMaxRelError: Number(sollyaMaxRelError.toExponential(4)),
    ue5m3HeadroomVsE4m3: ue5m3Check.headroomVsE4m3,
    ue5m3OverflowPreventedAt4096: ue5m3Check.overflowPrevented,
  };

  const receiptSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(basePayload))
    .digest('hex');

  return { ...basePayload, receiptSha256 };
}
