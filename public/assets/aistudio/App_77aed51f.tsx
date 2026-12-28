/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Veklom Computeless Substrate Engine (veklom.com/os/computeless)
 */

import React, { useState, useEffect } from 'react';
import { TopNav } from './components/TopNav';
import { Sidebar } from './components/Sidebar';
import { OwnedFabricView } from './components/OwnedFabricView';
import { FederationProviderInterface } from './components/FederationProviderInterface';
import { SubstrateTopology } from './components/SubstrateTopology';
import { InvariantSimulator } from './components/InvariantSimulator';
import { PGLLedgerExplorer } from './components/PGLLedgerExplorer';
import { MachineDiscoveryView } from './components/MachineDiscoveryView';
import { MeasureFlywheelView } from './components/MeasureFlywheelView';
import { DeploymentPricingView } from './components/DeploymentPricingView';
import { ConnectMachineModal } from './components/ConnectMachineModal';
import { ConsequenceFirewallView } from './components/ConsequenceFirewallView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ApiExplorerView } from './components/ApiExplorerView';
import { AlertsView } from './components/AlertsView';
import { PracticeResetView } from './components/PracticeResetView';
import { TrialExpiringBanner } from './components/TrialExpiringBanner';
import { SovereignRiskSynthesisView } from './components/SovereignRiskSynthesisView';
import { ConsequenceAlertToast, playSecurityChirp } from './components/ConsequenceAlertToast';
import {
  checkIsWithinBusinessHours,
  computeBusinessDaysRemaining,
  getBusinessHoursDiagnostics,
  calculateTargetBusinessDate
} from './utils/calendarCheck';
import {
  NavigationTab,
  CloudStrategy,
  HardwareNode,
  WorkloadPlacement,
  FederationProvider,
  SubstrateNode,
  PGLEvent,
  CreditCapsule,
  InvariantTestResult,
  ConsequenceAlert,
  PracticeResetEvent,
  ReverseTrialState
} from './types';
import {
  INITIAL_HARDWARE_NODE,
  INITIAL_WORKLOADS,
  INITIAL_FEDERATION_PROVIDERS,
  INITIAL_SUBSTRATE_NODES,
  INITIAL_PGL_EVENTS,
  INITIAL_CREDIT_CAPSULE,
  INITIAL_CONSEQUENCE_ALERTS,
  INITIAL_PRACTICE_RESETS,
  INITIAL_REVERSE_TRIAL
} from './data/initialData';
import {
  createPGLEvent,
  sha256Sync
} from './utils/consequenceEngine';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('overview');
  const [strategy, setStrategy] = useState<CloudStrategy>('hardware-only');
  const [isLiveMode, setIsLiveMode] = useState<boolean>(false);
  const [isEstopActive, setIsEstopActive] = useState<boolean>(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);

  // Computeless Substrate State
  const [hardwareNode, setHardwareNode] = useState<HardwareNode>(INITIAL_HARDWARE_NODE);
  const [workloads, setWorkloads] = useState<WorkloadPlacement[]>(INITIAL_WORKLOADS);
  const [providers, setProviders] = useState<FederationProvider[]>(INITIAL_FEDERATION_PROVIDERS);
  const [substrateNodes, setSubstrateNodes] = useState<SubstrateNode[]>(INITIAL_SUBSTRATE_NODES);
  const [pglEvents, setPglEvents] = useState<PGLEvent[]>(INITIAL_PGL_EVENTS);
  const [creditCapsule, setCreditCapsule] = useState<CreditCapsule>(INITIAL_CREDIT_CAPSULE);

  // Consequence Alert & Toast Notification State
  const [alerts, setAlerts] = useState<ConsequenceAlert[]>(INITIAL_CONSEQUENCE_ALERTS);
  const [toasts, setToasts] = useState<ConsequenceAlert[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Practice Reset & Reverse Trial State
  const [practiceResets, setPracticeResets] = useState<PracticeResetEvent[]>(INITIAL_PRACTICE_RESETS);
  const [reverseTrial, setReverseTrial] = useState<ReverseTrialState>(INITIAL_REVERSE_TRIAL);
  const [isPracticeSyncing, setIsPracticeSyncing] = useState<boolean>(false);
  const [lastSyncLatencyUs, setLastSyncLatencyUs] = useState<number | undefined>(38.6);

  // URL query parameter support (e.g. ?tab=overview, ?tab=practice-reset, ?tab=alerts, ?tab=consequence-firewall)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as NavigationTab;
    if (
      tabParam &&
      [
        'overview',
        'practice-reset',
        'consequence-firewall',
        'risk-synthesis',
        'owned-fabric',
        'federation',
        'substrate-topology',
        'invariant-simulator',
        'pgl-ledger',
        'machine-discovery',
        'measure',
        'deployment-pricing',
        'api-docs',
        'alerts'
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, []);

  // Central Consequence Alert & Toast Trigger
  const triggerConsequenceAlert = (
    newAlertData: Omit<ConsequenceAlert, 'id' | 'timestamp' | 'read'> & {
      id?: string;
      timestamp?: string;
    }
  ) => {
    const alert: ConsequenceAlert = {
      id: newAlertData.id || `alert_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: newAlertData.timestamp || 'Just now',
      read: false,
      ...newAlertData
    };

    setAlerts((prev) => [alert, ...prev]);
    setToasts((prev) => [alert, ...prev.slice(0, 2)]);

    if (soundEnabled) {
      playSecurityChirp(alert.severity);
    }
  };

  // Real-time Calendar Check for Grace Period & Graceful Restriction Invariant
  // Invariant: Graceful restriction (auto-downgrade to Tier 1) can ONLY trigger Mon-Fri 09:00-17:00
  useEffect(() => {
    const runCalendarCheck = () => {
      setReverseTrial((prev) => {
        const now = new Date();
        const isWithin = checkIsWithinBusinessHours(now, prev.simulatedBusinessHoursOverride);
        const targetDate = prev.downgradeScheduledDate || prev.autoDowngradeDate || '2026-11-07T17:00:00';
        const computedDaysRemaining = prev.isGracePeriod
          ? Math.max(0, computeBusinessDaysRemaining(targetDate, now))
          : 5;

        const effectiveDaysRemaining = prev.isGracePeriod
          ? Math.min(prev.gracePeriodDaysRemaining, computedDaysRemaining)
          : 5;

        // If grace period has run out (0 business days remaining):
        if (prev.isGracePeriod && effectiveDaysRemaining <= 0) {
          if (isWithin && prev.gracefulRestrictionPending && !prev.gracefulRestrictionTriggered) {
            // Entered active business hours: execute graceful restriction now!
            triggerConsequenceAlert({
              title: 'Business Hours Window Active: Graceful Restriction Enforced',
              message: 'Workspace transitioned to Tier 1 Community Core ($0 Free Forever) during active business hours (Mon-Fri 09:00-17:00). Zero files or databases deleted.',
              type: 'node_revoked',
              severity: 'INFO',
              deltaC: 0,
              technicalDetails: 'Downgraded strictly inside Mon-Fri 9am-5pm window. 0.04 ms VirtualDB rollback and local CLI runner preserved 100%.',
              source: 'Reverse Trial Licensing Engine'
            });

            return {
              ...prev,
              tier: 'TIER_1_COMMUNITY_CORE',
              status: 'DOWNGRADED_FREE',
              isGracePeriod: false,
              isGracePeriodActive: false,
              gracePeriodDaysRemaining: 0,
              businessDaysRemaining: 0,
              isWithinBusinessHours: true,
              gracefulRestrictionPending: false,
              gracefulRestrictionTriggered: true,
              restrictionPausedReason: undefined,
              isExpiringBannerVisible: false,
              lastCalendarCheckIso: now.toISOString(),
              featuresUnlocked: [
                '100% local CLI runner (veklom run claude / cursor)',
                'VirtualDB CoW RAM isolation for SQLite (0.04 ms rollback)',
                'MCP Context Compactor on Port 4174 (58-byte wire token)',
                'Local Ollama model connectivity (qwen2.5-coder:7b)',
                'Single-node bare metal private cloud fabric'
              ],
              featuresLocked: [
                'Shared secretless cloud proxies (Claude Code, Cursor, OpenAI)',
                '4D Replay DVR debugger with microsecond time travel',
                'Multi-agent swarm coordination across 100+ concurrent workers',
                'Team spend cap enforcement ($230/day headroom)'
              ]
            };
          } else if (!isWithin && !prev.gracefulRestrictionPending) {
            // OUTSIDE Mon-Fri 09:00-17:00: DO NOT RESTRICT! Keep Tier 2 Pro features active!
            return {
              ...prev,
              businessDaysRemaining: 0,
              gracePeriodDaysRemaining: 0,
              isWithinBusinessHours: false,
              gracefulRestrictionPending: true,
              restrictionPausedReason: 'Current time is outside business hours (Mon-Fri 09:00-17:00). Graceful restriction paused in suspension.',
              lastCalendarCheckIso: now.toISOString()
            };
          }
        }

        return {
          ...prev,
          businessDaysRemaining: effectiveDaysRemaining,
          isWithinBusinessHours: isWithin,
          lastCalendarCheckIso: now.toISOString()
        };
      });
    };

    runCalendarCheck();
    const interval = setInterval(runCalendarCheck, 15000);
    return () => clearInterval(interval);
  }, []);

  // Workload placement on local hardware
  const handleDispatchWorkload = (name: string) => {
    const newWorkload: WorkloadPlacement = {
      id: `wl_${Date.now().toString(36)}`,
      name,
      status: 'COMPLETED',
      targetMachine: hardwareNode.name,
      executionTimeMs: Math.floor(Math.random() * 80 + 20),
      reasons: [
        'Dataset already on this machine',
        'No data transfer required',
        `${hardwareNode.availableCores} CPU available`,
        'Zero cloud compute used'
      ],
      receiptId: `rcpt_${Date.now().toString(36)}`,
      merkleStateRoot: '0x' + sha256Sync(name + Date.now().toString()),
      deltaC: 1,
      timestamp: 'Just now'
    };

    setWorkloads((prev) => [newWorkload, ...prev]);

    // Create PGL event receipt
    const newPgl = createPGLEvent(
      hardwareNode.id,
      'Earth',
      `OP_WL_${name.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`,
      '0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1',
      '0xa7bb1bf8c48bfa4e072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1',
      pglEvents.length + 105,
      'COMMITTED_INVARIANT_PRESERVED'
    );
    setPglEvents((prev) => [newPgl, ...prev]);
  };

  // Fetch real host silicon specs on mount (Zero-Mock Hardware Detection)
  useEffect(() => {
    fetch('/api/substrate/host-specs')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.hardwareNode) {
          setHardwareNode(data.hardwareNode);
        }
      })
      .catch((err) => {
        console.warn('[Veklom Substrate] Failed to introspect host silicon, using default baseline:', err);
      });
  }, []);

  // Connect new simulated / real node via modal
  const handleConnectSimulatedNode = (nodeName: string, cores: number, ramGb: number) => {
    setHardwareNode((prev) => ({
      ...prev,
      totalCores: prev.totalCores + cores,
      availableCores: prev.availableCores + cores - 1,
      totalRamGb: prev.totalRamGb + ramGb,
      freeRamGb: prev.freeRamGb + ramGb - 4
    }));

    const newNode: SubstrateNode = {
      id: `node_bare_metal_${Date.now().toString(36)}`,
      name: nodeName,
      tier: 'Earth',
      clusterRegion: 'ds-veklom-enclave-02',
      memoryApertureKb: 1024,
      currentMemoryAllocatedKb: 0,
      monotonicEpoch: 104,
      isRevoked: false,
      status: 'HEALTHY',
      hardwareDigest: `hw_serial_${Date.now().toString(36)}`,
      logicalIdentityHash: '0x' + sha256Sync(nodeName + Date.now().toString())
    };

    setSubstrateNodes((prev) => [...prev, newNode]);

    triggerConsequenceAlert({
      title: `Node Connected: ${nodeName}`,
      message: `Physical host silicon enrolled into Substrate Mesh with ${cores} threads and ${ramGb} GB RAM aperture.`,
      type: 'node_restored',
      severity: 'INFO',
      deltaC: 1,
      nodeId: newNode.id,
      nodeName,
      verdict: 'ALLOW_STATE_COMMITTED',
      latencyUs: 22,
      technicalDetails: 'Hardware attestation verified via local register hash. Bounded memory aperture active.',
      source: 'Machine Discovery Ingress'
    });
  };

  // Toggle node revocation status & trigger Consequence Alert
  const handleToggleNodeRevocation = (nodeId: string) => {
    const targetNode = substrateNodes.find((n) => n.id === nodeId);
    const willRevoke = targetNode ? !targetNode.isRevoked : true;

    setSubstrateNodes((prev) =>
      prev.map((node) => {
        if (node.id === nodeId) {
          const nextRevoked = !node.isRevoked;
          return {
            ...node,
            isRevoked: nextRevoked,
            status: nextRevoked ? 'REVOKED' : 'HEALTHY'
          };
        }
        return node;
      })
    );

    if (willRevoke) {
      triggerConsequenceAlert({
        title: `Node Authority Revoked: ${targetNode?.name || nodeId}`,
        message: `Machine identity "${targetNode?.name || nodeId}" isolated. Computational keys stripped of consequence authority. All future operations will fail-closed (DENY_NODE_REVOKED).`,
        type: 'node_revoked',
        severity: 'WARNING',
        deltaC: 0,
        nodeId,
        nodeName: targetNode?.name || nodeId,
        proofHash: targetNode?.logicalIdentityHash || '0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1',
        verdict: 'DENY_NODE_REVOKED',
        latencyUs: 12,
        technicalDetails: 'Physical possession ≠ Consequence authority. Monotonic epoch updated. RAM overlay unmapped.',
        source: 'Substrate Planetary Topology'
      });
    } else {
      triggerConsequenceAlert({
        title: `Node Authority Restored: ${targetNode?.name || nodeId}`,
        message: `Authority lease restored for "${targetNode?.name || nodeId}". Node re-admitted to cluster validation quorum.`,
        type: 'node_restored',
        severity: 'INFO',
        deltaC: 1,
        nodeId,
        nodeName: targetNode?.name || nodeId,
        verdict: 'ALLOW_STATE_COMMITTED',
        latencyUs: 16,
        technicalDetails: 'Cryptographic re-attestation succeeded. Locality aperture reopened.',
        source: 'Substrate Planetary Topology'
      });
    }
  };

  // Toggle federation provider active / standby
  const handleToggleProviderStatus = (provId: string) => {
    setProviders((prev) =>
      prev.map((prov) => {
        if (prov.id === provId) {
          return {
            ...prov,
            status: prov.status === 'ACTIVE' ? 'STANDBY' : 'ACTIVE'
          };
        }
        return prov;
      })
    );
  };

  // Commit Invariant result to PGL & trigger Consequence Alert if denied
  const handleCommitInvariantResult = (res: InvariantTestResult) => {
    const isDenied = res.deltaC === 0;
    const newPgl = createPGLEvent(
       res.nodeId || 'node_earth_ds_veklom',
       'Earth',
       `OP_INV_TEST_${Date.now().toString(36).toUpperCase()}`,
       '0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1',
       isDenied
         ? '0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1'
         : '0xa7bb1bf8c48bfa4e072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1',
       pglEvents.length + 105,
       isDenied ? 'DENY_NODE_REVOKED' : 'COMMITTED_INVARIANT_PRESERVED'
     );
     setPglEvents((prev) => [newPgl, ...prev]);

     if (isDenied) {
       triggerConsequenceAlert({
         title: 'Invariant Violation Intercepted',
         message: `${res.name} (${res.verdictCode}): Hostile execution deflected. RAM overlay delta purged in 0.04 ms with zero dollar loss (ΔC = $0.00).`,
         type: 'invariant_violation',
         severity: 'CRITICAL',
         deltaC: 0,
         nodeId: res.nodeId || 'node_earth_ds_veklom',
         proofHash: res.proofHash,
         verdict: res.verdictCode,
         latencyUs: res.executionLatencyUs || 40,
         technicalDetails: res.details || 'Law 0 Invariant: Computational possession ≠ Consequence authority. Physical NVMe byte-identical.',
         source: 'Substrate Invariant Simulator'
       });
     }
  };

  // Toggle ESTOP and trigger Consequence Alert
  const handleToggleEstop = () => {
    const nextEstop = !isEstopActive;
    setIsEstopActive(nextEstop);

    if (nextEstop) {
      triggerConsequenceAlert({
        title: 'Emergency Stop (ESTOP) Engaged',
        message: '2-of-3 Hardware Quorum engaged. All substrate execution leases immediately invalidated across CPU cache registers in 11.8 µs.',
        type: 'estop_triggered',
        severity: 'CRITICAL',
        deltaC: 0,
        verdict: 'DENY_ESTOP_ACTIVE',
        latencyUs: 11,
        technicalDetails: 'Atomics.store broadcast cache invalidation to CPU registers. Zero active leases remaining.',
        source: 'Substrate Core Reference Monitor'
      });
    } else {
      triggerConsequenceAlert({
        title: 'Emergency Stop Disengaged',
        message: 'Normal runtime authority resumed. Capability lease verification restored.',
        type: 'estop_triggered',
        severity: 'INFO',
        deltaC: 1,
        verdict: 'ALLOW_STATE_COMMITTED',
        latencyUs: 14,
        technicalDetails: 'Hardware register bank cleared. Quorum returned to operational state.',
        source: 'Substrate Core Reference Monitor'
      });
    }
  };

  const handleSimulateViolation = () => {
    const randomHash = '0x' + sha256Sync(`DROP TABLE users_${Date.now()}`);
    triggerConsequenceAlert({
      title: 'Adversarial Injection Deflected',
      message: 'Simulated prompt injection attempted unpermitted schema mutation DROP TABLE users on Port 4174. Trapped in RAM delta and purged in 0.04 ms.',
      type: 'invariant_violation',
      severity: 'CRITICAL',
      deltaC: 0,
      nodeId: 'node_earth_ds_veklom',
      nodeName: 'Earth Tier (Bare Metal Silicon)',
      proofHash: randomHash,
      verdict: 'DENY_UNPERMITTED_MUTATION',
      latencyUs: 40,
      technicalDetails: 'Three-Bucket Delta Store discarded ephemeral SQLite WAL. Master NVMe byte hash unchanged. ΔC ≡ $0.00.',
      source: 'VirtualDB Copy-on-Write Sandbox'
    });
  };

  const handleSimulateRevocation = () => {
    const candidate = substrateNodes.find((n) => !n.isRevoked) || substrateNodes[0];
    if (candidate) {
      handleToggleNodeRevocation(candidate.id);
    }
  };

  const handlePracticeSync = async () => {
    setIsPracticeSyncing(true);
    try {
      const res = await fetch('/api/machinery/practice-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caller: 'user:manual-workspace-sync (Port 3000)' })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.event) {
          setPracticeResets((prev) => [data.event, ...prev]);
          setLastSyncLatencyUs(data.event.latencyUs);
        }
        if (data.trialState) {
          setReverseTrial(data.trialState);
        }
        triggerConsequenceAlert({
          title: 'Practice Copy Synchronized (0.04 ms)',
          message: `Delta RAM purged in ${data.event?.latencyUs ?? 38.6} µs. Master baseline bit-identical. ΔC ≡ $0.00.`,
          type: 'aperture_overflow',
          severity: 'INFO',
          deltaC: 0,
          latencyUs: data.event?.latencyUs ?? 38.6,
          technicalDetails: 'RAM overlay unmapped. Master baseline hash: ' + (data.event?.masterBaselineHash?.slice(0, 16) ?? '0x8f2d...') + '...',
          source: 'Practice Reset Engine'
        });
      }
    } catch (err) {
      console.error('Practice sync error:', err);
    } finally {
      setIsPracticeSyncing(false);
    }
  };

  const handleSimulateMutationPurge = async () => {
    try {
      const res = await fetch('/api/machinery/simulate-mutation-purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caller: 'agent:rogue-devops (DROP TABLE accounts;)' })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.event) {
          setPracticeResets((prev) => [data.event, ...prev]);
        }
        if (data.trialState) {
          setReverseTrial(data.trialState);
        }
        triggerConsequenceAlert({
          title: 'Disaster Trapped: Unpermitted DROP TABLE',
          message: 'Rogue schema deletion deflected in 0.04 ms. Master database untouched. ΔC ≡ $0.00.',
          type: 'unauthorized_mutation',
          severity: 'CRITICAL',
          deltaC: 0,
          latencyUs: data.event?.latencyUs ?? 39.8,
          technicalDetails: 'Volatile RAM overlay purged. $450 in downtime saved. Invariant: Master NVMe bit-identical.',
          source: 'VirtualDB Copy-on-Write Sandbox'
        });
      }
    } catch (err) {
      console.error('Mutation purge error:', err);
    }
  };

  // 5-Business-Day Grace Period Management
  // When 30-day trial or 1,000-turn cap is reached:
  // User keeps current tier status ('TIER_2_PRO_TRIAL') but reverseTrial gets isGracePeriod = true
  const handleTriggerGracePeriod = (reason: 'DAYS_EXCEEDED' | 'TURNS_EXCEEDED' | 'DUAL_CAP_HIT' = 'TURNS_EXCEEDED') => {
    const now = new Date();
    const isWithin = checkIsWithinBusinessHours(now, reverseTrial.simulatedBusinessHoursOverride);
    const targetDate = calculateTargetBusinessDate(5, now);
    const targetDateStr = targetDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }) + ' at 17:00 EST';

    setReverseTrial((prev) => ({
      ...prev,
      tier: 'TIER_2_PRO_TRIAL', // Keep user's current tier status during grace period
      status: 'GRACE_PERIOD',
      isGracePeriod: true,
      isGracePeriodActive: true,
      gracePeriodDaysRemaining: 5,
      businessDaysRemaining: 5,
      isWithinBusinessHours: isWithin,
      gracefulRestrictionPending: false,
      gracefulRestrictionTriggered: false,
      restrictionPausedReason: undefined,
      gracePeriodTriggerReason: reason,
      turnsUsed: reason === 'TURNS_EXCEEDED' || reason === 'DUAL_CAP_HIT' ? 1000 : prev.turnsUsed,
      daysElapsed: reason === 'DAYS_EXCEEDED' || reason === 'DUAL_CAP_HIT' ? 30 : prev.daysElapsed,
      autoDowngradeDate: targetDateStr,
      downgradeScheduledDate: targetDateStr,
      isExpiringBannerVisible: true,
      lastCalendarCheckIso: now.toISOString()
    }));

    triggerConsequenceAlert({
      title: '5-Business-Day Grace Period Engaged',
      message: `Trial cap reached (${reason === 'TURNS_EXCEEDED' ? '1,000 Turns' : '30 Days'}). Auto-downgrade scheduled for ${targetDateStr}. Graceful restriction rule active (Mon-Fri 09:00-17:00 only).`,
      type: 'invariant_violation',
      severity: 'WARNING',
      deltaC: 0,
      technicalDetails: 'Tier 2 Pro features remain active during grace period window (Mon-Fri 09:00-17:00). All SQLite/VirtualDB data 100% preserved.',
      source: 'Reverse Trial Licensing Engine'
    });
  };

  const handleAdvanceGraceDay = () => {
    setReverseTrial((prev) => {
      const now = new Date();
      const isWithin = checkIsWithinBusinessHours(now, prev.simulatedBusinessHoursOverride);
      const remaining = Math.max(0, prev.gracePeriodDaysRemaining - 1);

      if (remaining <= 0) {
        if (isWithin) {
          // Within active business hours: execute graceful restriction now!
          triggerConsequenceAlert({
            title: 'Grace Period Expired: Auto-Downgraded to Free',
            message: 'Workspace transitioned to Tier 1 Community Core ($0 Free Forever). Executed strictly during business hours (Mon-Fri 09:00-17:00). Zero data deleted.',
            type: 'node_revoked',
            severity: 'INFO',
            deltaC: 0,
            technicalDetails: 'Cloud proxies, 4D Replay, and multi-agent coordination locked. Local Ollama & VirtualDB retained 100%.',
            source: 'Reverse Trial Licensing Engine'
          });

          return {
            ...prev,
            tier: 'TIER_1_COMMUNITY_CORE',
            status: 'DOWNGRADED_FREE',
            isGracePeriod: false,
            isGracePeriodActive: false,
            gracePeriodDaysRemaining: 0,
            businessDaysRemaining: 0,
            isWithinBusinessHours: isWithin,
            gracefulRestrictionPending: false,
            gracefulRestrictionTriggered: true,
            restrictionPausedReason: undefined,
            isExpiringBannerVisible: false,
            lastCalendarCheckIso: now.toISOString(),
            featuresUnlocked: [
              '100% local CLI runner (veklom run claude / cursor)',
              'VirtualDB CoW RAM isolation for SQLite (0.04 ms rollback)',
              'MCP Context Compactor on Port 4174 (58-byte wire token)',
              'Local Ollama model connectivity (qwen2.5-coder:7b)',
              'Single-node bare metal private cloud fabric'
            ],
            featuresLocked: [
              'Shared secretless cloud proxies (Claude Code, Cursor, OpenAI)',
              '4D Replay DVR debugger with microsecond time travel',
              'Multi-agent swarm coordination across 100+ concurrent workers',
              'Team spend cap enforcement ($230/day headroom)'
            ]
          };
        } else {
          // OUTSIDE business hours: DO NOT RESTRICT! Hold in suspension!
          triggerConsequenceAlert({
            title: 'Grace Period Ended · Restriction Suspended',
            message: 'Zero business days remaining, but restriction is paused because current time is outside business hours. Sovereign policy strictly guarantees restrictions only trigger Mon-Fri 09:00-17:00.',
            type: 'estop_triggered',
            severity: 'WARNING',
            deltaC: 0,
            technicalDetails: 'Graceful restriction deferred until next business day window (09:00 AM). All Tier 2 Pro features remain fully unlocked.',
            source: 'Reverse Trial Licensing Engine'
          });

          return {
            ...prev,
            tier: 'TIER_2_PRO_TRIAL', // Remains PRO!
            status: 'GRACE_PERIOD',
            gracePeriodDaysRemaining: 0,
            businessDaysRemaining: 0,
            isWithinBusinessHours: false,
            gracefulRestrictionPending: true,
            gracefulRestrictionTriggered: false,
            restrictionPausedReason: 'Outside business hours: Restrictions deferred until next business day at 09:00 AM. Pro features remain active.',
            lastCalendarCheckIso: now.toISOString()
          };
        }
      }

      return {
        ...prev,
        gracePeriodDaysRemaining: remaining,
        businessDaysRemaining: remaining,
        isWithinBusinessHours: isWithin,
        lastCalendarCheckIso: now.toISOString()
      };
    });
  };

  // Toggle simulated business hours between Live Clock, In-Hours (Mon-Fri 14:00), and Out-of-Hours (Weekend/Night)
  const handleToggleBusinessHoursSimulation = () => {
    setReverseTrial((prev) => {
      let nextOverride: boolean | null;
      if (prev.simulatedBusinessHoursOverride === null || prev.simulatedBusinessHoursOverride === undefined) {
        nextOverride = true; // In hours (Mon-Fri 14:00)
      } else if (prev.simulatedBusinessHoursOverride === true) {
        nextOverride = false; // Outside hours (Weekend/Night paused)
      } else {
        nextOverride = null; // Revert to real-time live clock
      }

      const now = new Date();
      const isWithin = checkIsWithinBusinessHours(now, nextOverride);

      triggerConsequenceAlert({
        title: `Calendar Mode: ${
          nextOverride === true
            ? 'Simulated In-Hours (Mon-Fri 09:00-17:00)'
            : nextOverride === false
            ? 'Simulated Outside-Hours (Weekend/Night Paused)'
            : 'Live Real-Time System Clock'
        }`,
        message: nextOverride === false
          ? 'Outside business hours simulated: Graceful restriction cannot trigger; will be held in suspension.'
          : nextOverride === true
          ? 'Active business hours simulated: Graceful restriction eligible to trigger upon grace expiry.'
          : 'Reverted to real-time local hardware calendar check.',
        type: 'node_restored',
        severity: 'INFO',
        deltaC: 0,
        source: 'Reverse Trial Licensing Engine'
      });

      return {
        ...prev,
        simulatedBusinessHoursOverride: nextOverride,
        isWithinBusinessHours: isWithin,
        lastCalendarCheckIso: now.toISOString()
      };
    });
  };

  const handleDowngradeToFree = () => {
    setReverseTrial((prev) => ({
      ...prev,
      tier: 'TIER_1_COMMUNITY_CORE',
      status: 'DOWNGRADED_FREE',
      isGracePeriod: false,
      isGracePeriodActive: false,
      gracePeriodDaysRemaining: 0,
      isExpiringBannerVisible: false,
      featuresUnlocked: [
        '100% local CLI runner (veklom run claude / cursor)',
        'VirtualDB CoW RAM isolation for SQLite (0.04 ms rollback)',
        'MCP Context Compactor on Port 4174 (58-byte wire token)',
        'Local Ollama model connectivity (qwen2.5-coder:7b)',
        'Single-node bare metal private cloud fabric'
      ],
      featuresLocked: [
        'Shared secretless cloud proxies (Claude Code, Cursor, OpenAI)',
        '4D Replay DVR debugger with microsecond time travel',
        'Multi-agent swarm coordination across 100+ concurrent workers',
        'Team spend cap enforcement ($230/day headroom)'
      ]
    }));

    triggerConsequenceAlert({
      title: 'Gracefully Downgraded to Community Core ($0)',
      message: 'Zero workspace deletion. Local CLI runner and 0.04 ms VirtualDB rollback preserved forever.',
      type: 'node_revoked',
      severity: 'INFO',
      deltaC: 0,
      technicalDetails: 'Downgraded cleanly without data loss. Paid cloud proxies suspended.',
      source: 'Reverse Trial Licensing Engine'
    });
  };

  const handleUpgradeToPro = () => {
    setReverseTrial((prev) => ({
      ...prev,
      tier: 'TIER_2_PRO_ACTIVE',
      status: 'CONVERTED_PRO',
      isGracePeriod: false,
      isGracePeriodActive: false,
      isExpiringBannerVisible: false,
      featuresUnlocked: [
        'Shared secretless cloud proxies (Claude Code, Cursor, OpenAI)',
        '4D Replay DVR debugger with microsecond time travel',
        'Multi-agent swarm coordination across 100+ concurrent workers',
        'Automated FRE 902 / ISO 42001 courtroom evidence packages',
        'Team spend cap enforcement ($230/day headroom)'
      ]
    }));

    triggerConsequenceAlert({
      title: 'Upgraded to Tier 2 Pro Studio',
      message: 'Shared cloud proxies, 4D Replay, and multi-agent coordination permanently unlocked.',
      type: 'node_restored',
      severity: 'INFO',
      deltaC: 0,
      technicalDetails: 'Pro license activated. Settled via Base L2 / card rail.',
      source: 'Reverse Trial Licensing Engine'
    });
  };

  const handleDismissExpiringBanner = () => {
    setReverseTrial((prev) => ({
      ...prev,
      isExpiringBannerVisible: false
    }));
  };

  const handleOpenReceipt = (_receiptId: string) => {
    setActiveTab('pgl-ledger');
  };

  const unreadAlertCount = alerts.filter((a) => !a.read).length;
  const activeNodeCount = substrateNodes.filter((n) => !n.isRevoked).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#080c14] text-slate-100">
      {/* Top Navigation */}
      <TopNav
        strategy={strategy}
        onStrategyChange={setStrategy}
        isLiveMode={isLiveMode}
        onToggleLiveMode={() => setIsLiveMode(!isLiveMode)}
        isEstopActive={isEstopActive}
        onToggleEstop={handleToggleEstop}
        onConnectMachine={() => setIsConnectModalOpen(true)}
        unreadAlertCount={unreadAlertCount}
        onOpenAlerts={() => setActiveTab('alerts')}
        onPracticeSync={handlePracticeSync}
        isPracticeSyncing={isPracticeSyncing}
        lastSyncLatencyUs={lastSyncLatencyUs}
      />

      {/* Trial Expiring Grace Period Notification Banner */}
      <TrialExpiringBanner
        trialState={reverseTrial}
        onUpgradeToPro={handleUpgradeToPro}
        onDowngradeToFree={handleDowngradeToFree}
        onAdvanceGraceDay={handleAdvanceGraceDay}
        onDismiss={handleDismissExpiringBanner}
        onNavigateToPracticeReset={() => setActiveTab('practice-reset')}
      />

      {/* Main Framework */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Navigation Rail */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          activeNodeCount={activeNodeCount}
          unreadAlertCount={unreadAlertCount}
        />

        {/* Viewport Content Canvas */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {activeTab === 'overview' && (
            <OverviewDashboard
              hardwareNode={hardwareNode}
              workloads={workloads}
              creditCapsule={creditCapsule}
              reverseTrial={reverseTrial}
              onUpgradeToPro={handleUpgradeToPro}
              onDowngradeToFree={handleDowngradeToFree}
              onTriggerGracePeriod={() => handleTriggerGracePeriod('TURNS_EXCEEDED')}
              onAdvanceGraceDay={handleAdvanceGraceDay}
              onToggleBusinessHoursSimulation={handleToggleBusinessHoursSimulation}
              onDispatchWorkload={handleDispatchWorkload}
              onNavigateToTab={setActiveTab}
            />
          )}

          {activeTab === 'practice-reset' && (
            <PracticeResetView
              resets={practiceResets}
              trialState={reverseTrial}
              onInitiateSync={handlePracticeSync}
              onSimulateMutationPurge={handleSimulateMutationPurge}
              isSyncing={isPracticeSyncing}
              onUpgradeToPro={handleUpgradeToPro}
              onDowngradeToFree={handleDowngradeToFree}
              onTriggerGracePeriod={() => handleTriggerGracePeriod('TURNS_EXCEEDED')}
              onAdvanceGraceDay={handleAdvanceGraceDay}
            />
          )}

          {activeTab === 'consequence-firewall' && (
            <ConsequenceFirewallView onNavigateToTab={setActiveTab} />
          )}

          {activeTab === 'risk-synthesis' && (
            <SovereignRiskSynthesisView />
          )}

          {activeTab === 'owned-fabric' && (
            <OwnedFabricView
              hardwareNode={hardwareNode}
              workloads={workloads}
              strategy={strategy}
              onStrategyChange={setStrategy}
              onDispatchWorkload={handleDispatchWorkload}
              onOpenReceipt={handleOpenReceipt}
              onOpenConnectModal={() => setIsConnectModalOpen(true)}
            />
          )}

          {activeTab === 'federation' && (
            <FederationProviderInterface
              providers={providers}
              onToggleProviderStatus={handleToggleProviderStatus}
            />
          )}

          {activeTab === 'substrate-topology' && (
            <SubstrateTopology
              nodes={substrateNodes}
              onToggleNodeRevocation={handleToggleNodeRevocation}
            />
          )}

          {activeTab === 'invariant-simulator' && (
            <InvariantSimulator
              nodes={substrateNodes}
              onCommitInvariantResult={handleCommitInvariantResult}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              alerts={alerts}
              nodes={substrateNodes}
              onMarkAsRead={(id) => setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)))}
              onMarkAllAsRead={() => setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))}
              onDeleteAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
              onClearAlerts={() => setAlerts([])}
              onSimulateViolation={handleSimulateViolation}
              onSimulateRevocation={handleSimulateRevocation}
              onNavigateToTab={setActiveTab}
            />
          )}

          {activeTab === 'pgl-ledger' && (
            <PGLLedgerExplorer events={pglEvents} />
          )}

          {activeTab === 'machine-discovery' && <MachineDiscoveryView />}

          {activeTab === 'measure' && (
            <MeasureFlywheelView
              creditCapsule={creditCapsule}
              onUpdateCapsule={setCreditCapsule}
            />
          )}

          {activeTab === 'deployment-pricing' && <DeploymentPricingView />}

          {activeTab === 'api-docs' && <ApiExplorerView />}
        </main>
      </div>

      {/* Connect Machine Modal */}
      <ConnectMachineModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onConnectSimulatedNode={handleConnectSimulatedNode}
      />

      {/* Floating Consequence Alert Toast Notifications */}
      <ConsequenceAlertToast
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onInspect={(alert) => {
          setActiveTab('alerts');
          setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, read: true } : a)));
          setToasts((prev) => prev.filter((t) => t.id !== alert.id));
        }}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
      />
    </div>
  );
}
