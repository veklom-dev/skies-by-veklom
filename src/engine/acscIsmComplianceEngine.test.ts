import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACSC_ISM_BASELINES,
  ACSC_ISM_CONTROL_MATRIX,
  evaluateAcscIsmCompliance,
} from './acscIsmComplianceEngine';

describe('ACSC ISM December 2026 + OSCAL 1.1.2 SECRET / TOP SECRET Compliance Engine', () => {
  it('indexes both official OSCAL 1.1.2 SECRET and TOP SECRET baseline UUIDs and honest assurance tiers', () => {
    assert.equal(ACSC_ISM_BASELINES.secret.uuid, 'c6012c64-8c7c-41ec-b954-288124511891');
    assert.equal(ACSC_ISM_BASELINES.top_secret.uuid, 'f0e4f1af-ff6e-4f49-8cdc-0223a94cec33');
    assert.ok(
      ACSC_ISM_CONTROL_MATRIX.some(
        (c) => c.assuranceTier === 'REQUIRES_PHYSICAL_ORG_OR_IRAP_ATTESTATION'
      )
    );
  });

  it('enforces ISM-2169 (zero AI training consent), ISM-1559 (>=8 char password), and ISM-2230 (24h package quarantine) fail-closed', () => {
    const failed = evaluateAcscIsmCompliance({
      baseline: 'top_secret',
      allowOrgDataForModelTraining: true,
      phishingResistantMfaEnabled: true,
      minMfaPasswordLength: 6,
      pqcAlgorithmsConfigured: true,
      centralizedLoggingAndTimeSync: true,
      thirdPartyArtifactAgeHours: 4,
      dnssecFailClosedValidation: false,
    });
    assert.equal(failed.technicalRuntimePassed, false);
    assert.equal(failed.verdict, 'FAIL_CLOSED_ISM_VIOLATION');
    assert.equal(failed.violations.length, 4);
    assert.equal(failed.consequenceDeltaCad, 0);
  });

  it('passes technical controls honestly as IRAP-pending until physical/org IRAP attestation is supplied', () => {
    const technicalPass = evaluateAcscIsmCompliance({
      baseline: 'secret',
      allowOrgDataForModelTraining: false,
      phishingResistantMfaEnabled: true,
      minMfaPasswordLength: 12,
      pqcAlgorithmsConfigured: true,
      centralizedLoggingAndTimeSync: true,
      thirdPartyArtifactAgeHours: 72,
      dnssecFailClosedValidation: true,
      irapAndPhysicalAttestationCompleted: false,
    });
    assert.equal(technicalPass.technicalRuntimePassed, true);
    assert.equal(technicalPass.fullStatutoryAccreditationReady, false);
    assert.equal(technicalPass.verdict, 'TECHNICAL_CONTROLS_VERIFIED_IRAP_PENDING');
  });
});
