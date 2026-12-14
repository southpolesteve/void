import { isRecord } from '@void/deploy-core';
import type { DeployManifest } from '@void/deploy-core';
import type { VoidConfig } from '../config.ts';
import { managedCloudflareKeySupport } from './managed-cloudflare-support.ts';

export const MANAGED_CLOUDFLARE_SUPPORT_DOCS =
  'https://void.cloud/reference/cloudflare-platform-support';

/**
 * Authored `cloudflare` keys a Void platform refuses, in config order. It reads only the
 * config, so `void deploy` checks it before building.
 */
export function findRefusedManagedCloudflareKeys(config: VoidConfig): Array<string> {
  const refused: Array<string> = [];
  for (const [key, value] of Object.entries(config.cloudflare ?? {})) {
    if (value === undefined) {
      continue;
    }
    const { status, fields } = managedCloudflareKeySupport(key);
    if (status === 'refused') {
      refused.push(`cloudflare.${key}`);
    } else if (fields && isRecord(value)) {
      for (const [field, fieldValue] of Object.entries(value)) {
        if (fieldValue !== undefined && !fields.includes(field)) {
          refused.push(`cloudflare.${key}.${field}`);
        }
      }
    }
  }
  return refused;
}

/**
 * The config a Void platform deploy builds from: `cloudflare.vars` merged into `worker.vars`
 * and `cloudflare.limits.cpu_ms` read as `worker.limits.cpu_ms`, so every managed path reads
 * one place. A name set differently in both is an error rather than a silent winner.
 */
export function managedVoidConfig(config: VoidConfig): VoidConfig {
  const vars = config.cloudflare?.vars;
  const limits = config.cloudflare?.limits;
  if (vars === undefined && limits === undefined) {
    return config;
  }
  const worker = { ...config.worker };
  if (vars !== undefined) {
    if (!isRecord(vars)) {
      throw new Error('deploy: cloudflare.vars in void.config.ts must be an object.');
    }
    const merged = { ...worker.vars };
    for (const [name, value] of Object.entries(vars)) {
      if (typeof value !== 'string') {
        throw new Error(
          `deploy: Void platforms take only string variables, so cloudflare.vars.${name} must be a string.`,
        );
      }
      if (merged[name] !== undefined && merged[name] !== value) {
        throw new Error(
          `deploy: cloudflare.vars.${name} and worker.vars.${name} differ in void.config.ts. Keep one.`,
        );
      }
      merged[name] = value;
    }
    worker.vars = merged;
  }
  if (limits !== undefined) {
    if (!isRecord(limits)) {
      throw new Error('deploy: cloudflare.limits in void.config.ts must be an object.');
    }
    for (const field of ['cpu_ms', 'subrequests'] as const) {
      const value = limits[field];
      if (
        value !== undefined &&
        (typeof value !== 'number' || !Number.isInteger(value) || value < 1)
      ) {
        throw new Error(
          `deploy: cloudflare.limits.${field} in void.config.ts must be a positive integer.`,
        );
      }
    }
    if (typeof limits.cpu_ms === 'number') {
      if (worker.limits?.cpu_ms !== undefined && worker.limits.cpu_ms !== limits.cpu_ms) {
        throw new Error(
          'deploy: cloudflare.limits.cpu_ms and worker.limits.cpu_ms differ in void.config.ts. Keep one.',
        );
      }
      worker.limits = { ...worker.limits, cpu_ms: limits.cpu_ms };
    }
  }
  return { ...config, worker };
}

/**
 * The settings in `cloudflare` that need a platform accepting manifest v10, so `void deploy`
 * can check before building.
 */
export function findManagedWorkerSettings(config: VoidConfig): Array<string> {
  const { placement, version_metadata, limits, assets, ai } = config.cloudflare ?? {};
  return [
    placement !== undefined && 'cloudflare.placement',
    version_metadata !== undefined && 'cloudflare.version_metadata',
    isRecord(limits) && limits.subrequests !== undefined && 'cloudflare.limits.subrequests',
    isRecord(assets) &&
      typeof assets.binding === 'string' &&
      assets.binding !== 'ASSETS' &&
      'cloudflare.assets.binding',
    isRecord(ai) && typeof ai.binding === 'string' && 'cloudflare.ai',
  ].filter((setting): setting is string => typeof setting === 'string');
}

/**
 * One line per authored key that only says where a direct deploy goes. A platform deploy skips
 * these keys, and each line names the platform's equivalent. Keys with nothing to say get none.
 */
export function managedCloudflareNativeOnlyNotes(config: VoidConfig): Array<string> {
  return Object.entries(config.cloudflare ?? {}).flatMap(([key, value]) => {
    const { status, note } = managedCloudflareKeySupport(key);
    return value !== undefined && status === 'native-only' && note
      ? [
          `Skipping cloudflare.${key}, which applies only to \`void deploy --platform cloudflare\`. ${note}`,
        ]
      : [];
  });
}

/** The authored entries of a binding array that name a binding in `field`. */
function bindingsOf(entries: unknown, field: string): Array<Record<string, unknown>> {
  return Array.isArray(entries)
    ? entries.filter(
        (entry): entry is Record<string, unknown> =>
          isRecord(entry) && typeof entry[field] === 'string',
      )
    : [];
}

/**
 * Entries of `per-project` and `proxied` keys that the platform does not bind for this app,
 * in config order. What the platform binds depends on the packaged app, so this reads the
 * manifest. A single binding reads `cloudflare.<key> binding <NAME>`.
 */
export function findUnprovidedManagedCloudflareBindings(
  config: VoidConfig,
  manifest: DeployManifest,
): Array<string> {
  const bindings = manifest.bindings;
  const names = new Map<string, ReadonlyArray<string>>([
    ['d1_databases', bindings.d1 ?? []],
    ['kv_namespaces', bindings.kv ?? []],
    ['r2_buckets', bindings.r2 ?? []],
    ['hyperdrive', bindings.hyperdrive ?? []],
  ]);
  const proxiedNames = new Map([
    ['browser', bindings.browser],
    ['images', bindings.images],
    ['ai', bindings.workersAi],
  ]);
  const unprovided: Array<string> = [];
  for (const [key, value] of Object.entries(config.cloudflare ?? {})) {
    const deployedNames = names.get(key);
    if (deployedNames) {
      for (const { binding } of bindingsOf(value, 'binding')) {
        if (!deployedNames.includes(String(binding))) {
          unprovided.push(`cloudflare.${key} binding ${String(binding)}`);
        }
      }
    }
    if (
      proxiedNames.has(key) &&
      isRecord(value) &&
      typeof value.binding === 'string' &&
      value.binding !== proxiedNames.get(key)
    ) {
      unprovided.push(`cloudflare.${key} binding ${value.binding}`);
    }
    if (key === 'durable_objects' && isRecord(value)) {
      const classes = new Map<string, string>();
      for (const entry of [
        ...(manifest.durableObjects?.bindings ?? []),
        ...(manifest.websocket?.routes ?? []),
        manifest.live,
        manifest.sandbox,
      ]) {
        if (entry) {
          classes.set(entry.bindingName ?? entry.className, entry.className);
        }
      }
      for (const { name, class_name } of bindingsOf(value.bindings, 'name')) {
        if (typeof class_name !== 'string' || classes.get(String(name)) !== class_name) {
          unprovided.push(`cloudflare.durable_objects binding ${String(name)}`);
        }
      }
    }
    // The platform runs only the sandbox's container.
    if (key === 'containers') {
      for (const { class_name } of bindingsOf(value, 'class_name')) {
        if (class_name !== manifest.sandbox?.className) {
          unprovided.push(`cloudflare.containers class ${String(class_name)}`);
        }
      }
    }
  }
  return unprovided;
}

/**
 * The error for `cloudflare` settings a Void platform cannot honor, or `undefined` when there
 * are none. A deploy that dropped them would leave the bindings undefined in production.
 */
export function managedCloudflareRefusal(settings: ReadonlyArray<string>): Error | undefined {
  if (!settings.length) {
    return undefined;
  }
  const lines = [
    `Void platforms don't support ${settings.join(', ')} in void.config.ts. These settings work with \`void deploy --platform cloudflare\`. Remove them to deploy to a Void platform.`,
  ];
  if (
    settings.some((setting) =>
      /^cloudflare\.(d1_databases|kv_namespaces|r2_buckets) /.test(setting),
    )
  ) {
    lines.push(
      'Void provisions D1, KV and R2 when enabled or inferred. Set inference.bindings to rename their bindings.',
    );
  }
  if (settings.some((setting) => setting.startsWith('cloudflare.durable_objects '))) {
    lines.push('Define Durable Objects in durable-objects/ to deploy them on a Void platform.');
  }
  if (settings.some((setting) => setting.startsWith('cloudflare.containers '))) {
    lines.push('Void platforms run only the sandbox container.');
  }
  lines.push(`See ${MANAGED_CLOUDFLARE_SUPPORT_DOCS} for each key.`);
  return new Error(lines.join('\n'));
}
