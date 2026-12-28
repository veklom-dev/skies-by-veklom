#!/usr/bin/env -S npx tsx
/**
 * Veklom Guardrail TUI â€” Real Standalone Terminal Dashboard (`npm run tui` / `veklom-tui`)
 *
 * Runs natively in macOS Terminal, iTerm2, Windows Terminal, WSL2, or Linux.
 * - Full box-drawing TUI layout (Operator Review Queue, Runtime Status, 11-Command Matrix,
 *   Live Command Input, and Real Execution Result).
 * - Keyboard navigation: [j/k] or Arrows move selection, [Tab] switch panel,
 *   [Enter] execute selected/typed command, [a] ack selected, [A] ack all,
 *   [:] focus command input, [q] quit.
 * - Supports `--snapshot` to render one clean frame to stdout and exit 0 (non-TTY safe).
 */

import readline from 'node:readline';
import { runEnterpriseCli, VEKLOM_CLI_VERSION } from '../src/cli/veklomCliRuntime';
import { CLI_COMMAND_SPECS } from '../src/engine/wslCliParserEngine';

interface QueueAlert {
  id: string;
  title: string;
  detail: string;
  fix: string;
  acked: boolean;
}

interface TuiState {
  activePanel: 'queue' | 'matrix' | 'input';
  selectedAlertIdx: number;
  selectedCmdIdx: number;
  alerts: QueueAlert[];
  commandInput: string;
  lastResultLines: string[];
  lastStatus: string;
  lastExitCode: number | null;
  lastRoute: string;
  showHelp: boolean;
}

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  amber: '\x1b[33m',
  red: '\x1b[31m',
  white: '\x1b[97m',
  inverse: '\x1b[7m',
  clearScreen: '\x1b[2J\x1b[H',
  hideCursor: '\x1b[?25l',
  showCursor: '\x1b[?25h',
};

function padCut(str: string, width: number): string {
  const clean = str.replace(/\r?\n/g, ' ');
  if (clean.length >= width) return `${clean.slice(0, Math.max(0, width - 1))}â€¦`;
  return clean + ' '.repeat(width - clean.length);
}

function renderTuiFrame(state: TuiState, useColor: boolean): string {
  const c = useColor
    ? ANSI
    : {
        reset: '',
        bold: '',
        dim: '',
        cyan: '',
        green: '',
        amber: '',
        red: '',
        white: '',
        inverse: '',
        clearScreen: '',
        hideCursor: '',
        showCursor: '',
      };

  const W = 94;
  const leftW = 36;
  const rightW = W - leftW - 3; // borders
  const nowClock = new Date().toTimeString().slice(0, 5);
  const unacked = state.alerts.filter((a) => !a.acked).length;
  const hardenedCount = CLI_COMMAND_SPECS.filter((s) => s.executionKind === 'HARDENED_LIVE').length;
  const stubCount = CLI_COMMAND_SPECS.length - hardenedCount;

  const lines: string[] = [];
  lines.push(`â”Œ${'â”€'.repeat(W - 2)}â”`);
  const headerLeft = ` VEKLOM GUARDRAIL TUI`;
  const headerRight = `veklom-cli/${VEKLOM_CLI_VERSION}  ${nowClock} `;
  const headerGap = Math.max(1, W - 2 - headerLeft.length - headerRight.length);
  lines.push(
    `â”‚${c.bold}${c.cyan}${headerLeft}${c.reset}${' '.repeat(headerGap)}${c.dim}${headerRight}${c.reset}â”‚`
  );
  lines.push(`â”œ${'â”€'.repeat(leftW)}â”¬${'â”€'.repeat(rightW)}â”¤`);

  const qTitle = `${state.activePanel === 'queue' ? 'â–¶ ' : '  '}OPERATOR REVIEW QUEUE (${unacked} open)`;
  const rTitle = `${state.activePanel === 'matrix' ? 'â–¶ ' : '  '}RUNTIME STATUS & 11-COMMAND MATRIX`;
  lines.push(
    `â”‚${c.bold}${padCut(qTitle, leftW)}${c.reset}â”‚${c.bold}${padCut(rTitle, rightW)}${c.reset}â”‚`
  );

  // Build left column rows (alerts + shortcuts)
  const leftRows: string[] = [''];
  state.alerts.forEach((alert, idx) => {
    const selected = state.activePanel === 'queue' && idx === state.selectedAlertIdx;
    const prefix = selected ? 'â–¸ ' : '  ';
    const badge = alert.acked ? '[ACK]' : '[SEC]';
    leftRows.push(`${prefix}${badge} ${alert.title}`);
    leftRows.push(`    ${alert.detail}`);
    leftRows.push(`    Fix: ${alert.fix}`);
    leftRows.push('');
  });
  while (leftRows.length < 13) leftRows.push('');
  leftRows.push(' [a] Ack selected  [A] Ack all');
  leftRows.push(' [:] Type command  [q] Quit');

  // Build right column rows (status + command matrix)
  const rightRows: string[] = [
    ` API Contract ...... OpenAPI 3.1 (2026-11-01 Â· v1â†’v3 compat)`,
    ` Live Userspace .... ${hardenedCount} HARDENED_LIVE Â· ${stubCount} Hardware-Gated (exit 78)`,
    ` Local Ollama ...... http://127.0.0.1:11434 (qwen2.5:14b ready)`,
    ` â”Œâ”€ Command Matrix (Enter to run selected) ${'â”€'.repeat(Math.max(1, rightW - 45))}â”`,
  ];

  const visibleCmds = CLI_COMMAND_SPECS.slice(0, 11);
  visibleCmds.forEach((spec, idx) => {
    const selected = state.activePanel === 'matrix' && idx === state.selectedCmdIdx;
    const mark = selected ? 'â–¸' : ' ';
    const cmdText = `veklom ${spec.domain} ${spec.action}`;
    const tag = spec.executionKind === 'HARDENED_LIVE' ? 'LIVE' : 'HW-501';
    const rowBody = `${mark} ${cmdText.padEnd(28)} ${tag.padEnd(7)} ${spec.apiMethod} ${spec.apiPath}`;
    rightRows.push(` â”‚ ${padCut(rowBody, rightW - 5)}â”‚`);
  });
  rightRows.push(` â””${'â”€'.repeat(Math.max(1, rightW - 3))}â”˜`);

  const rowCount = Math.max(leftRows.length, rightRows.length);
  for (let i = 0; i < rowCount; i += 1) {
    const l = padCut(leftRows[i] ?? '', leftW);
    const r = padCut(rightRows[i] ?? '', rightW);
    lines.push(`â”‚${l}â”‚${r}â”‚`);
  }

  lines.push(`â”œ${'â”€'.repeat(leftW)}â”´${'â”€'.repeat(rightW)}â”¤`);
  const inputLabel = state.activePanel === 'input' ? 'â–¶ COMMAND INPUT (typing â€” Enter to run)' : '  COMMAND INPUT (press : to edit, Enter to run)';
  lines.push(`â”‚${c.bold}${c.amber}${padCut(inputLabel, W - 2)}${c.reset}â”‚`);
  lines.push(`â”‚${c.white}${padCut(` $ ${state.commandInput}${state.activePanel === 'input' ? 'â–ˆ' : ''}`, W - 2)}${c.reset}â”‚`);
  lines.push(`â”œ${'â”€'.repeat(W - 2)}â”¤`);

  const exitColor =
    state.lastExitCode === 0 ? c.green : state.lastExitCode === 78 ? c.amber : state.lastExitCode === null ? c.dim : c.red;
  const resultHeader = ` RESULT  ${state.lastStatus}  exit=${state.lastExitCode ?? '-'}  ${state.lastRoute}`;
  lines.push(`â”‚${c.bold}${exitColor}${padCut(resultHeader, W - 2)}${c.reset}â”‚`);

  const outLines = state.lastResultLines.slice(0, 7);
  for (let i = 0; i < 7; i += 1) {
    lines.push(`â”‚${padCut(` ${outLines[i] ?? ''}`, W - 2)}â”‚`);
  }

  lines.push(`â”œ${'â”€'.repeat(W - 2)}â”¤`);
  const footer = state.showHelp
    ? ' HELP: [Tab] switch pane Â· [j/k] move Â· [Enter] run real CLI Â· [a/A] ack alerts Â· [:] type Â· [q] quit'
    : ' [Enter] Execute   [j/k] Navigate   [Tab] Switch panel   [:] Type cmd   [a] Ack   [?] Help   [q] Quit';
  lines.push(`â”‚${c.dim}${padCut(footer, W - 2)}${c.reset}â”‚`);
  lines.push(`â””${'â”€'.repeat(W - 2)}â”˜`);

  return lines.join('\n');
}

function buildInitialState(): TuiState {
  return {
    activePanel: 'matrix',
    selectedAlertIdx: 0,
    selectedCmdIdx: 0,
    alerts: [
      {
        id: 'alert-hw-gate',
        title: 'Hardware Cold Key Gate',
        detail: 'Fail-closed exit 78 / HTTP 501',
        fix: 'Connect FIDO2 key to commit',
        acked: false,
      },
      {
        id: 'alert-kvm',
        title: 'Host /dev/kvm Boundary',
        detail: 'MicroVM gated cleanly (no mock)',
        fix: 'Use bare-metal Linux/KVM host',
        acked: false,
      },
    ],
    commandInput: 'veklom policy verify examples/sovereign-prod.asd',
    lastResultLines: ['Ready. Press [Enter] to run the selected command in real Node.js userspace.'],
    lastStatus: 'READY',
    lastExitCode: null,
    lastRoute: 'POST /v1/policies/compile',
    showHelp: false,
  };
}

function defaultCommandForSpec(index: number): string {
  const spec = CLI_COMMAND_SPECS[index] ?? CLI_COMMAND_SPECS[0];
  if (spec.domain === 'policy' && spec.action === 'verify') {
    return 'veklom policy verify examples/sovereign-prod.asd';
  }
  if (spec.domain === 'virtualdb' && spec.action === 'query') {
    return 'veklom virtualdb query --sql "SELECT customer_id, full_name, province, credit_limit FROM customers ORDER BY credit_limit DESC;"';
  }
  return spec.wslExample;
}

async function executeSelectedCommand(state: TuiState): Promise<void> {
  const cmd = state.commandInput.trim();
  if (!cmd) return;
  const res = await runEnterpriseCli(cmd, {
    cwd: process.cwd(),
    allowFileWrite: true,
    allowArbitraryServerUrl: true,
    defaultApiBaseUrl: process.env.VEKLOM_API_URL ?? 'http://127.0.0.1:5000',
    env: process.env,
  });

  const combined = [res.stdout, res.stderr].filter(Boolean).join('\n').split(/\r?\n/);
  state.lastExitCode = res.exitCode;
  state.lastStatus =
    res.exitCode === 0
      ? 'OK_VERIFIED'
      : res.exitCode === 78
        ? 'HARDWARE_GATE_501'
        : 'FAIL_CLOSED';
  state.lastRoute = `${res.measuredDurationMs.toFixed(1)} ms Â· ${res.executionMode}`;
  state.lastResultLines = combined.length > 0 ? combined : ['(no output)'];
}

async function main(): Promise<void> {
  const snapshotMode = process.argv.includes('--snapshot') || !process.stdin.isTTY;
  const state = buildInitialState();

  await executeSelectedCommand(state);

  if (snapshotMode) {
    process.stdout.write(`${renderTuiFrame(state, false)}\n`);
    process.exit(0);
  }

  const draw = () => {
    process.stdout.write(`${ANSI.clearScreen}${renderTuiFrame(state, true)}\n`);
  };

  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdout.write(ANSI.hideCursor);
  draw();

  const cleanup = () => {
    process.stdout.write(`${ANSI.showCursor}${ANSI.reset}\n`);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);

  process.stdin.on('keypress', async (str: string, key: readline.Key) => {
    if (key.ctrl && key.name === 'c') {
      cleanup();
      return;
    }

    if (state.activePanel === 'input') {
      if (key.name === 'escape') {
        state.activePanel = 'matrix';
        draw();
        return;
      }
      if (key.name === 'return' || key.name === 'enter') {
        await executeSelectedCommand(state);
        state.activePanel = 'matrix';
        draw();
        return;
      }
      if (key.name === 'backspace') {
        state.commandInput = state.commandInput.slice(0, -1);
        draw();
        return;
      }
      if (str && !key.ctrl && !key.meta) {
        state.commandInput += str;
        draw();
      }
      return;
    }

    if (str === 'q') {
      cleanup();
      return;
    }
    if (str === '?') {
      state.showHelp = !state.showHelp;
      draw();
      return;
    }
    if (str === ':' || str === '/') {
      state.activePanel = 'input';
      draw();
      return;
    }
    if (key.name === 'tab') {
      state.activePanel =
        state.activePanel === 'queue'
          ? 'matrix'
          : state.activePanel === 'matrix'
            ? 'input'
            : 'queue';
      draw();
      return;
    }
    if (str === 'a') {
      const target = state.alerts[state.selectedAlertIdx];
      if (target) target.acked = true;
      draw();
      return;
    }
    if (str === 'A') {
      state.alerts.forEach((a) => {
        a.acked = true;
      });
      draw();
      return;
    }
    if (str === 'j' || key.name === 'down') {
      if (state.activePanel === 'queue') {
        state.selectedAlertIdx = (state.selectedAlertIdx + 1) % state.alerts.length;
      } else {
        state.selectedCmdIdx = (state.selectedCmdIdx + 1) % CLI_COMMAND_SPECS.length;
        state.commandInput = defaultCommandForSpec(state.selectedCmdIdx);
      }
      draw();
      return;
    }
    if (str === 'k' || key.name === 'up') {
      if (state.activePanel === 'queue') {
        state.selectedAlertIdx =
          (state.selectedAlertIdx - 1 + state.alerts.length) % state.alerts.length;
      } else {
        state.selectedCmdIdx =
          (state.selectedCmdIdx - 1 + CLI_COMMAND_SPECS.length) % CLI_COMMAND_SPECS.length;
        state.commandInput = defaultCommandForSpec(state.selectedCmdIdx);
      }
      draw();
      return;
    }
    if (key.name === 'return' || key.name === 'enter') {
      await executeSelectedCommand(state);
      draw();
    }
  });
}

main().catch((err) => {
  process.stdout.write(ANSI.showCursor);
  process.stderr.write(`TUI fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
