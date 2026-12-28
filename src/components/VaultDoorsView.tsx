import React from 'react';
import { KeyRound, ShieldAlert, ShieldCheck, GlobeLock, Lock } from 'lucide-react';
import { SovereignState } from '../engine/sovereignEngine';

interface VaultDoorsViewProps {
  state: SovereignState;
  onToggleOffline: () => void;
  onToggleCloudRoute: (routeId: string) => void;
  onOpenColdKeyModal: () => void;
  onLockToPeek: () => void;
  onOpenDoor3Modal: () => void;
}

export function VaultDoorsView({
  state,
  onToggleOffline,
  onToggleCloudRoute,
  onOpenColdKeyModal,
  onLockToPeek,
  onOpenDoor3Modal,
}: VaultDoorsViewProps) {
  const isAuthed = state.accessMode === 'cold-key-authorized';

  return (
    <div className="space-y-6">
      {/* Access Posture & Cold Key Summary */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              3-Door Post-Quantum Cryptographic System
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
              Compartmentalizes Golden Storage, Ephemeral Agent Swarms, and Emergency Recovery across zero-shared-key domains. Without a physical Cold Key, observers can peek at integrity digests but never gain write or decryption access.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {state.tamperLocked ? (
              <button
                type="button"
                onClick={onOpenDoor3Modal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-red-600 text-white hover:bg-red-700 whitespace-nowrap cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                Door 3 Emergency Recovery
              </button>
            ) : isAuthed ? (
              <button
                type="button"
                onClick={onLockToPeek}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                Eject Cold Key (Return to Peek-Only)
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenColdKeyModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                Verify Cold Key
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-6 text-xs font-mono text-slate-600 dark:text-slate-400">
          <span>
            Session Mode:{' '}
            <strong className="text-slate-900 dark:text-white">
              {state.tamperLocked
                ? 'PERMANENT TAMPER LOCK'
                : isAuthed
                  ? 'COLD KEY AUTHORIZED'
                  : 'PEEK-ONLY (NO ACCESS)'}
            </strong>
          </span>
          <span>
            Hardware Signature:{' '}
            <strong className="text-slate-900 dark:text-white">
              {state.coldKeyFingerprint ?? 'None (Unauthenticated Observer)'}
            </strong>
          </span>
          <span>
            Hardware Encryption:{' '}
            <strong className="text-slate-900 dark:text-white">vChip AES-256-XTS Enabled by Default</strong>
          </span>
        </div>
      </section>

      {/* 3 Doors Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {state.doors.map((door) => {
          const isEmergency = door.doorNumber === 3;
          const statusLabel =
            door.status === 'emergency-locked'
              ? 'TAMPER LOCKED'
              : door.status === 'authorized'
                ? 'Cold Key Authorized'
                : door.status === 'peek-allowed'
                  ? 'Peek-Only Inspection'
                  : 'Sealed (Break-Glass Only)';

          const statusTone =
            door.status === 'emergency-locked'
              ? 'text-red-600 dark:text-red-400'
              : door.status === 'authorized'
                ? 'text-emerald-700 dark:text-emerald-400'
                : door.status === 'peek-allowed'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-600 dark:text-slate-400';

          return (
            <article
              key={door.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Compartment 0{door.doorNumber}
                  </span>
                  <span className={`text-xs font-semibold font-mono ${statusTone}`}>
                    {statusLabel}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-2">
                  {door.name}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {door.domain}
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-400 mt-4 leading-relaxed">
                  {door.description}
                </p>

                <dl className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Post-Quantum Primitive</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {door.pqcAlgorithm}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Hardware Enforcement</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {door.hardwareEncryption}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Access Policy</dt>
                    <dd className="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {door.accessRule}
                    </dd>
                  </div>
                </dl>
              </div>

              {isEmergency && (
                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onOpenDoor3Modal}
                    className="w-full px-4 py-2 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  >
                    Open Door 3 Emergency Override Console
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Offline Sovereign Mode & Hybrid Cloud Boundary */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <GlobeLock className="w-5 h-5 text-slate-700 dark:text-slate-300 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Sovereign Offline Posture &amp; Hybrid Cloud Boundary
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Designed to sit right beside hyperscalers: sensitive workloads stay 100% local and offline, while optional cloud burst routes require explicit per-route elevation. Cloud never receives access to Master Containers.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={state.tamperLocked}
            onClick={onToggleOffline}
            aria-pressed={state.offlineSovereignMode}
            className={`px-4 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
              state.offlineSovereignMode
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-700 dark:border-emerald-700'
                : 'bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-700 dark:hover:bg-sky-950'
            }`}
          >
            {state.offlineSovereignMode
              ? '100% Offline Sovereign: ACTIVE (Switch to Hybrid)'
              : 'Hybrid Sovereign-Cloud: ACTIVE (Lock to 100% Offline)'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6">Cloud Bridge Service</th>
                <th className="py-3 px-4">Transport &amp; Endpoint</th>
                <th className="py-3 px-4">Permitted Data Scope</th>
                <th className="py-3 px-4">Master Container Access</th>
                <th className="py-3 px-6 text-right">Elevated Permission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {state.cloudRoutes.map((route) => (
                <tr key={route.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-white">
                    {route.service}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                    <div>{route.protocol}</div>
                    <div className="truncate max-w-[260px]">{route.endpoint}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {route.dataScope}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {route.masterContainerAccess}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    <button
                      type="button"
                      disabled={state.tamperLocked}
                      onClick={() => onToggleCloudRoute(route.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                        route.elevatedPermission
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {route.elevatedPermission
                        ? `Elevated (${route.ttlMinutes}m TTL) · Revoke`
                        : 'Blocked · Elevate Route'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
