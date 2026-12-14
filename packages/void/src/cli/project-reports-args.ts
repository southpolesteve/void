/** Arguments of `void project reports …` (custom Tier 2 reports on a Void platform). */
import { REPORT_TIERS } from './reports-api-types.ts';
import type { ReportTier } from './reports-api-types.ts';

export type ProjectReportsArgs = {
  subcommand: 'reports';
  projectSlug: string;
  json: boolean;
} & (
  | { action: '' | 'list' }
  | { action: 'show' | 'submit' | 'pause' | 'resume'; name: string }
  | { action: 'delete'; name: string; yes: boolean }
  | { action: 'create'; name: string; file: string; tier: ReportTier | null; window: string | null }
  | {
      action: 'edit';
      name: string;
      file: string | null;
      tier: ReportTier | null;
      window: string | null;
      rename: string | null;
    }
  | { action: 'check'; file: string; window: string | null }
  | { action: 'preview'; name: string; window: string | null }
  | {
      action: 'export';
      name: string;
      format: 'csv' | 'json';
      out: string | null;
      run: string | null;
    }
);

const USAGE =
  'project: Usage: void project reports <list|show|create|edit|check|preview|submit|pause|resume|delete|export> [<name>] [--file <query.sql>] [--tier <tier>] [--window <window>] [--project <name>] [--json].';

// Each action, whether it takes a report name, and the flags it accepts besides --project and --json.
const ACTIONS = new Map<string, { named: boolean; flags: ReadonlyArray<string> }>([
  ['list', { named: false, flags: [] }],
  ['show', { named: true, flags: [] }],
  ['create', { named: true, flags: ['--file', '--tier', '--window'] }],
  ['edit', { named: true, flags: ['--file', '--tier', '--window', '--rename'] }],
  ['check', { named: false, flags: ['--file', '--window'] }],
  ['preview', { named: true, flags: ['--window'] }],
  ['submit', { named: true, flags: [] }],
  ['pause', { named: true, flags: [] }],
  ['resume', { named: true, flags: [] }],
  ['delete', { named: true, flags: ['--yes'] }],
  ['export', { named: true, flags: ['--format', '--out', '--run'] }],
]);

const VALUE_FLAGS = new Set([
  '--project',
  '--file',
  '--tier',
  '--window',
  '--rename',
  '--format',
  '--out',
  '--run',
]);
const BOOLEAN_FLAGS = new Set(['--json', '--yes']);

/** A window like `30m`, `24h` or `7d`: digits without a leading zero, then m, h or d. */
export function isReportWindow(value: string): boolean {
  const unit = value.at(-1);
  const digits = value.slice(0, -1);
  if (digits === '' || digits.length > 5 || digits.startsWith('0')) {
    return false;
  }
  for (const char of digits) {
    if (char < '0' || char > '9') {
      return false;
    }
  }
  return unit === 'm' || unit === 'h' || unit === 'd';
}

/** Report names as the platform accepts them: 1-64 of letters, digits, `-`, `_`, `.`. */
export function isReportName(value: string): boolean {
  if (value.length < 1 || value.length > 64) {
    return false;
  }
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    const alnum =
      (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || (char >= '0' && char <= '9');
    if (!alnum && (index === 0 || (char !== '-' && char !== '_' && char !== '.'))) {
      return false;
    }
  }
  return true;
}

function isTier(value: string): value is ReportTier {
  return (REPORT_TIERS as ReadonlyArray<string>).includes(value);
}

export function parseReportsArgs(rest: Array<string>): ProjectReportsArgs {
  const [first = '', ...args] = rest;
  const action = first === '' ? '' : first;
  const spec = action === '' ? { named: false, flags: [] } : ACTIONS.get(action);
  if (!spec) {
    throw new Error(USAGE);
  }
  const values = new Map<string, string>();
  const booleans = new Set<string>();
  const positional: Array<string> = [];
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (VALUE_FLAGS.has(arg)) {
      if (arg !== '--project' && !spec.flags.includes(arg)) {
        throw new Error(`project: ${arg} is not used with reports ${action || 'list'}.`);
      }
      const value = args[++index];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`project: ${arg} requires a value.`);
      }
      if (values.has(arg)) {
        throw new Error(`project: Duplicate flag '${arg}'.`);
      }
      values.set(arg, value);
    } else if (BOOLEAN_FLAGS.has(arg)) {
      if (arg !== '--json' && !spec.flags.includes(arg)) {
        throw new Error(`project: ${arg} is not used with reports ${action || 'list'}.`);
      }
      if (booleans.has(arg)) {
        throw new Error(`project: Duplicate flag '${arg}'.`);
      }
      booleans.add(arg);
    } else if (arg.startsWith('-')) {
      throw new Error(`project: Unknown flag '${arg}'.`);
    } else {
      positional.push(arg);
    }
  }
  const projectSlug = values.get('--project') ?? '';
  const json = booleans.has('--json');
  if (positional.length > (spec.named ? 1 : 0)) {
    throw new Error(`project: Unexpected argument '${positional.at(-1)}'.`);
  }
  const name = positional[0] ?? '';
  if (spec.named && name === '') {
    throw new Error(
      `project: Name the report, for example: void project reports ${action} agent-files.`,
    );
  }
  if (spec.named && !isReportName(name)) {
    throw new Error(
      `project: '${name}' is not a report name. Use 1-64 letters, digits, "-", "_" or ".", starting with a letter or digit.`,
    );
  }
  const window = values.get('--window') ?? null;
  if (window !== null && !isReportWindow(window)) {
    throw new Error('project: --window must look like 1h, 24h, 7d or 90d.');
  }
  const tierText = values.get('--tier') ?? null;
  if (tierText !== null && !isTier(tierText)) {
    throw new Error(`project: --tier must be one of ${REPORT_TIERS.join(', ')}.`);
  }
  const tier = tierText;
  const base = { subcommand: 'reports' as const, projectSlug, json };

  switch (action) {
    case '':
    case 'list':
      return { ...base, action };
    case 'show':
    case 'submit':
    case 'pause':
    case 'resume':
      return { ...base, action, name };
    case 'delete':
      return { ...base, action, name, yes: booleans.has('--yes') };
    case 'create': {
      const file = values.get('--file');
      if (!file) {
        throw new Error('project: reports create needs --file <query.sql>.');
      }
      return { ...base, action, name, file, tier, window };
    }
    case 'edit': {
      const rename = values.get('--rename') ?? null;
      if (rename !== null && !isReportName(rename)) {
        throw new Error(`project: '${rename}' is not a report name.`);
      }
      const file = values.get('--file') ?? null;
      if (file === null && tier === null && window === null && rename === null) {
        throw new Error('project: reports edit needs --file, --tier, --window or --rename.');
      }
      return { ...base, action, name, file, tier, window, rename };
    }
    case 'check': {
      const file = values.get('--file');
      if (!file) {
        throw new Error('project: reports check needs --file <query.sql>.');
      }
      return { ...base, action, file, window };
    }
    case 'preview':
      return { ...base, action, name, window };
    default: {
      const format = values.get('--format') ?? 'csv';
      if (format !== 'csv' && format !== 'json') {
        throw new Error('project: --format must be csv or json.');
      }
      return {
        ...base,
        action: 'export',
        name,
        format,
        out: values.get('--out') ?? null,
        run: values.get('--run') ?? null,
      };
    }
  }
}
