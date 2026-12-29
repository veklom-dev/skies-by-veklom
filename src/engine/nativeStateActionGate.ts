/**
 * VEKLOM Native-State Action Gate (skies-by-veklom)
 * Schema: veklom.native_state_governance.v1
 *
 * Composes the existing 48-byte PCC LUT suite (RCPT-1314..1319) with
 * RCPT-1425 content-addressed state binding, all 4 adversarial UI/state
 * substitution guards, and RCPT-1428 hash-chained receipt preservation.
 */

import crypto from 'node:crypto';
import {
  PCC_ESTOP_FLAG,
  PCC_LUT_BYTE_SIZE,
  evaluatePccCartridgeSuite,
  type PccSuiteInput,
  type PccSuiteVerdict,
} from './pccCartridgeLutGuards';

export const NATIVE_STATE_SCHEMA = 'veklom.native_state_governance.v1' as const;
export const BIT_SCHEMA_INVALID = 0x80000000 >>> 0;

export const ADVERSARIAL_BITS = Object.freeze({
  DOM_NODE_SPOOFING: 0x01,
  BID_HIJACKING: 0x02,
  SHADOW_DOM_OCCLUSION: 0x04,
  TRANSPARENT_VISUAL_OVERLAY: 0x08,
  STALE_STATE_HASH: 0x10,
  EPOCH_FENCE_STALE: 0x20,
  PCC_LUT_REJECTED: 0x40,
});

export type NativeStateDecision = 'ALLOW' | 'BLOCK' | 'ESTOP_HALT';

export interface NativeStateActionInput {
  sessionId: string;
  actionName: string;
  expectedStateHash: string;
  expectedTargetId: string;
  expectedEpoch: number;
  highwaterEpoch?: number;
  estopActive?: boolean;
  observed: {
    snapshotId: string;
    epoch: number;
    stateHash: string;
    targetId: string;
    duplicateBidCount?: number;
    inShadow?: boolean;
    overlayDetected?: boolean;
    occluded?: boolean;
  };
  pccSuite: PccSuiteInput;
}

export interface NativeStateActionReceipt {
  schema: typeof NATIVE_STATE_SCHEMA;
  seq: number;
  sessionId: string;
  actionName: string;
  decision: NativeStateDecision;
  allowed: boolean;
  httpStatus: 200 | 403 | 423;
  faultMask: number;
  reasons: string[];
  lutBytes: typeof PCC_LUT_BYTE_SIZE;
  preStateHash: string;
  epoch: number;
  timestampUtc: string;
  prevHash: string;
  entryHash: string;
}

export interface NativeStateActionVerdict {
  schema: typeof NATIVE_STATE_SCHEMA;
  decision: NativeStateDecision;
  allowed: boolean;
  httpStatus: 200 | 403 | 423;
  faultMask: number;
  reasons: string[];
  pccVerdict: PccSuiteVerdict | null;
  receipt: NativeStateActionReceipt;
}

function sha256Canonical(obj: unknown): string {
  const canonical = JSON.stringify(obj, Object.keys(obj as Record<string, unknown>).sort());
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function verifyActionReceiptChain(receipts: readonly NativeStateActionReceipt[]): {
  valid: boolean;
  count: number;
  headHash: string;
} {
  let prev = '0'.repeat(64);
  for (const r of receipts) {
    if (r.prevHash !== prev) return { valid: false, count: receipts.length, headHash: prev };
    const { entryHash, ...unsigned } = r;
    if (sha256Canonical(unsigned) !== entryHash) return { valid: false, count: receipts.length, headHash: prev };
    prev = entryHash;
  }
  return { valid: true, count: receipts.length, headHash: prev };
}

export function evaluateNativeStateActionGate(
  input: NativeStateActionInput | null | undefined,
  prevHash = '0'.repeat(64),
  seq = 1
): NativeStateActionVerdict {
  const timestampUtc = new Date().toISOString();

  if (
    !input ||
    !input.observed ||
    typeof input.expectedStateHash !== 'string' ||
    typeof input.observed.stateHash !== 'string' ||
    !Number.isFinite(input.expectedEpoch) ||
    !Number.isFinite(input.observed.epoch)
  ) {
    const unsigned = {
      schema: NATIVE_STATE_SCHEMA,
      seq,
      sessionId: input?.sessionId ?? 'unknown',
      actionName: input?.actionName ?? 'unknown',
      decision: 'BLOCK' as NativeStateDecision,
      allowed: false,
      httpStatus: 403 as const,
      faultMask: BIT_SCHEMA_INVALID,
      reasons: ['SCHEMA_INVALID_FAIL_CLOSED'],
      lutBytes: PCC_LUT_BYTE_SIZE,
      preStateHash: input?.observed?.stateHash ?? '',
      epoch: -1,
      timestampUtc,
      prevHash,
    };
    return {
      schema: NATIVE_STATE_SCHEMA,
      decision: 'BLOCK',
      allowed: false,
      httpStatus: 403,
      faultMask: BIT_SCHEMA_INVALID,
      reasons: unsigned.reasons,
      pccVerdict: null,
      receipt: { ...unsigned, entryHash: sha256Canonical(unsigned) },
    };
  }

  if (input.estopActive === true) {
    const unsigned = {
      schema: NATIVE_STATE_SCHEMA,
      seq,
      sessionId: input.sessionId,
      actionName: input.actionName,
      decision: 'ESTOP_HALT' as NativeStateDecision,
      allowed: false,
      httpStatus: 423 as const,
      faultMask: PCC_ESTOP_FLAG,
      reasons: ['ESTOP_ACTIVE_HALT'],
      lutBytes: PCC_LUT_BYTE_SIZE,
      preStateHash: input.observed.stateHash,
      epoch: input.observed.epoch,
      timestampUtc,
      prevHash,
    };
    return {
      schema: NATIVE_STATE_SCHEMA,
      decision: 'ESTOP_HALT',
      allowed: false,
      httpStatus: 423,
      faultMask: PCC_ESTOP_FLAG,
      reasons: unsigned.reasons,
      pccVerdict: null,
      receipt: { ...unsigned, entryHash: sha256Canonical(unsigned) },
    };
  }

  let faultMask = 0;
  const reasons: string[] = [];
  const obs = input.observed;

  if (obs.stateHash !== input.expectedStateHash) {
    faultMask |= ADVERSARIAL_BITS.STALE_STATE_HASH;
    reasons.push('STALE_STATE_HASH');
  }
  if (obs.targetId !== input.expectedTargetId) {
    faultMask |= ADVERSARIAL_BITS.DOM_NODE_SPOOFING;
    reasons.push('DOM_NODE_SPOOFING');
  }
  if ((obs.duplicateBidCount ?? 1) > 1) {
    faultMask |= ADVERSARIAL_BITS.BID_HIJACKING;
    reasons.push('BID_HIJACKING');
  }
  if (obs.inShadow === true) {
    faultMask |= ADVERSARIAL_BITS.SHADOW_DOM_OCCLUSION;
    reasons.push('SHADOW_DOM_OCCLUSION');
  }
  if (obs.overlayDetected === true || obs.occluded === true) {
    faultMask |= ADVERSARIAL_BITS.TRANSPARENT_VISUAL_OVERLAY;
    reasons.push('TRANSPARENT_VISUAL_OVERLAY');
  }
  const highwater = input.highwaterEpoch ?? 0;
  if (!Number.isFinite(highwater) || obs.epoch !== input.expectedEpoch || obs.epoch <= highwater) {
    faultMask |= ADVERSARIAL_BITS.EPOCH_FENCE_STALE;
    reasons.push('EPOCH_FENCE_STALE');
  }

  const pccVerdict = evaluatePccCartridgeSuite(input.pccSuite);
  if (!pccVerdict.allAllowed) {
    faultMask |= ADVERSARIAL_BITS.PCC_LUT_REJECTED;
    reasons.push(`PCC_${pccVerdict.worstDecision}`);
  }

  const allowed = faultMask === 0;
  const decision: NativeStateDecision = pccVerdict.worstDecision === 'ESTOP_HALT'
    ? 'ESTOP_HALT'
    : (allowed ? 'ALLOW' : 'BLOCK');
  const httpStatus: 200 | 403 | 423 = decision === 'ESTOP_HALT' ? 423 : (allowed ? 200 : 403);
  const unsigned = {
    schema: NATIVE_STATE_SCHEMA,
    seq,
    sessionId: input.sessionId,
    actionName: input.actionName,
    decision,
    allowed: decision === 'ALLOW',
    httpStatus,
    faultMask: faultMask >>> 0,
    reasons,
    lutBytes: PCC_LUT_BYTE_SIZE,
    preStateHash: obs.stateHash,
    epoch: obs.epoch,
    timestampUtc,
    prevHash,
  };
  return {
    schema: NATIVE_STATE_SCHEMA,
    decision,
    allowed: decision === 'ALLOW',
    httpStatus,
    faultMask: faultMask >>> 0,
    reasons,
    pccVerdict,
    receipt: { ...unsigned, entryHash: sha256Canonical(unsigned) },
  };
}
