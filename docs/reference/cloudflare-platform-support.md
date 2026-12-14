---
description: 'Which cloudflare keys in void.config.ts work on a Void platform, and what happens to the rest.'
---

# Cloudflare Keys on a Void Platform

`void deploy --platform cloudflare` passes every [`cloudflare`](./config.md#cloudflare) key in `void.config.ts` to your Worker. A Void platform runs your app as one project among many in its own Cloudflare account, so it honors only the keys below. It skips keys that only say where a direct deploy goes, such as `routes`. When your config sets a key the platform can't honor, `void deploy` stops before building and names the key.

## When a Deploy Stops

Say your config sends analytics events and sets how assets handle trailing slashes:

```ts
// void.config.ts
import { defineConfig } from 'void/config';

export default defineConfig({
  cloudflare: {
    analytics_engine_datasets: [{ binding: 'EVENTS', dataset: 'my_app_events' }],
    assets: { html_handling: 'drop-trailing-slash' },
  },
});
```

`void deploy` to a Void platform stops with:

```txt
Void platforms don't support cloudflare.analytics_engine_datasets, cloudflare.assets.html_handling in void.config.ts. These settings work with `void deploy --platform cloudflare`. Remove them to deploy to a Void platform.
See https://void.cloud/reference/cloudflare-platform-support for each key.
```

Use [`routing.trailingSlash`](./config.md#routing) instead of `html_handling`, which works on both. `analytics_engine_datasets` works only on direct Cloudflare deploys, so deploy with `--platform cloudflare` or remove it.

::: info Upgrading
Earlier releases deployed with a warning and dropped these keys, so code reading their bindings failed at runtime. Deploys that printed "Void platform deploys ignore …" now stop until you move or remove those keys. Configs written by `void migrate` often declare `DB` and `KV` bindings. If the app doesn't use one, remove its entry. If it does, set [`inference.bindings`](./config.md#inference-bindings) so the platform provides it.
:::

## Statuses

- **Supported**: the deploy accepts the setting. The notes say when a platform honours only some of its fields or ignores it.
- **Proxied**: the platform binds the name to its own proxy, which meters usage and keeps projects apart.
- **Per project**: the platform provides one resource of this kind for your project, under the name Void infers. Other entries stop the deploy once the app is packaged.
- **Native only**: ignored on platforms. These keys only say where a direct deploy goes, so the app can keep them for `--platform cloudflare`. `void deploy` prints the platform's equivalent, such as `void domain add` for `routes`.
- **Refused**: `void deploy` stops before building. So does a field a supported key doesn't list, such as `assets.html_handling`.

A key not listed here is refused.

## Keys

<!-- managed-cloudflare-support:start -->

| Key                            | On a Void platform | Notes                                                                                                                                                                                                                 |
| ------------------------------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$schema`                      | Supported          | Editor tooling only.                                                                                                                                                                                                  |
| `access`                       | Refused            |                                                                                                                                                                                                                       |
| `account_id`                   | Native only        |                                                                                                                                                                                                                       |
| `addresses`                    | Refused            |                                                                                                                                                                                                                       |
| `agent_memory`                 | Refused            |                                                                                                                                                                                                                       |
| `ai`                           | Proxied            | Bound to the platform’s Workers AI proxy, which shares the [`void/ai`](../guide/ai.md) allowance, when the platform enables AI. `run()`, `models()` and `toMarkdown()` work.                                          |
| `ai_search`                    | Refused            |                                                                                                                                                                                                                       |
| `ai_search_namespaces`         | Refused            |                                                                                                                                                                                                                       |
| `alias`                        | Refused            |                                                                                                                                                                                                                       |
| `analytics`                    | Refused            |                                                                                                                                                                                                                       |
| `analytics_engine_datasets`    | Refused            |                                                                                                                                                                                                                       |
| `artifacts`                    | Refused            |                                                                                                                                                                                                                       |
| `assets`                       | Supported          | The `binding` name, and `run_worker_first` rules added to the ones Void infers. The platform serves your build output, so `directory` is read locally. Configure other serving with [`routing`](./config.md#routing). |
| `base_dir`                     | Refused            |                                                                                                                                                                                                                       |
| `browser`                      | Proxied            | Bound to the platform’s Browser Run proxy. See [Image generation](../guide/image-generation.md).                                                                                                                      |
| `build`                        | Refused            |                                                                                                                                                                                                                       |
| `cache`                        | Refused            |                                                                                                                                                                                                                       |
| `cloudchamber`                 | Refused            |                                                                                                                                                                                                                       |
| `compatibility_date`           | Supported          |                                                                                                                                                                                                                       |
| `compatibility_flags`          | Supported          |                                                                                                                                                                                                                       |
| `compliance_region`            | Refused            |                                                                                                                                                                                                                       |
| `connect`                      | Refused            |                                                                                                                                                                                                                       |
| `containers`                   | Per project        | Only the [sandbox](../guide/sandboxes.md) container. Other containers are refused.                                                                                                                                    |
| `d1_databases`                 | Per project        | Only the D1 binding Void infers: `DB`, or the name in [`inference.bindings`](./config.md#inference-bindings).                                                                                                         |
| `data_blobs`                   | Refused            |                                                                                                                                                                                                                       |
| `define`                       | Refused            |                                                                                                                                                                                                                       |
| `dependencies_instrumentation` | Refused            |                                                                                                                                                                                                                       |
| `dev`                          | Supported          | Local development only.                                                                                                                                                                                               |
| `dispatch_namespaces`          | Refused            |                                                                                                                                                                                                                       |
| `durable_objects`              | Per project        | Only classes in `durable-objects/`, WebSocket routes, live updates and the sandbox.                                                                                                                                   |
| `env`                          | Refused            |                                                                                                                                                                                                                       |
| `exports`                      | Supported          |                                                                                                                                                                                                                       |
| `federated_credentials`        | Refused            |                                                                                                                                                                                                                       |
| `find_additional_modules`      | Refused            |                                                                                                                                                                                                                       |
| `first_party_worker`           | Refused            |                                                                                                                                                                                                                       |
| `flagship`                     | Refused            | Use [`void/flags`](../guide/flags.md).                                                                                                                                                                                |
| `hyperdrive`                   | Per project        | Only `HYPERDRIVE`, for [PostgreSQL and MySQL apps](../guide/database.md).                                                                                                                                             |
| `images`                       | Proxied            | Bound to the platform’s Images proxy. See [Images](../guide/images.md#void-platform).                                                                                                                                 |
| `jsx_factory`                  | Refused            |                                                                                                                                                                                                                       |
| `jsx_fragment`                 | Refused            |                                                                                                                                                                                                                       |
| `k2`                           | Refused            |                                                                                                                                                                                                                       |
| `keep_names`                   | Refused            |                                                                                                                                                                                                                       |
| `keep_vars`                    | Refused            |                                                                                                                                                                                                                       |
| `kv_namespaces`                | Per project        | Only the KV binding Void infers: `KV`, or the name in [`inference.bindings`](./config.md#inference-bindings).                                                                                                         |
| `limits`                       | Supported          | `cpu_ms` works like [`worker.limits`](./config.md#worker). The platform’s plan caps both `cpu_ms` and `subrequests`.                                                                                                  |
| `logfwdr`                      | Refused            |                                                                                                                                                                                                                       |
| `logpush`                      | Refused            |                                                                                                                                                                                                                       |
| `main`                         | Supported          |                                                                                                                                                                                                                       |
| `media`                        | Refused            | Media Transformations need their own platform metering.                                                                                                                                                               |
| `migrations`                   | Per project        | The platform writes migrations for the Durable Objects it provides.                                                                                                                                                   |
| `minify`                       | Refused            |                                                                                                                                                                                                                       |
| `mtls_certificates`            | Refused            |                                                                                                                                                                                                                       |
| `name`                         | Supported          |                                                                                                                                                                                                                       |
| `no_bundle`                    | Refused            |                                                                                                                                                                                                                       |
| `observability`                | Refused            |                                                                                                                                                                                                                       |
| `oidc_tokens`                  | Refused            |                                                                                                                                                                                                                       |
| `otlp`                         | Refused            |                                                                                                                                                                                                                       |
| `pages_build_output_dir`       | Refused            |                                                                                                                                                                                                                       |
| `pipelines`                    | Refused            |                                                                                                                                                                                                                       |
| `placement`                    | Supported          | Smart Placement only: `mode` and `hint`.                                                                                                                                                                              |
| `preserve_file_names`          | Refused            |                                                                                                                                                                                                                       |
| `preview_urls`                 | Native only        | The platform gives every project its own URL.                                                                                                                                                                         |
| `previews`                     | Refused            |                                                                                                                                                                                                                       |
| `python_modules`               | Refused            |                                                                                                                                                                                                                       |
| `queues`                       | Refused            | Define consumers in [`queues/`](../guide/queues.md).                                                                                                                                                                  |
| `r2_buckets`                   | Per project        | Only the R2 binding Void infers: `STORAGE`, or the name in [`inference.bindings`](./config.md#inference-bindings).                                                                                                    |
| `ratelimits`                   | Refused            |                                                                                                                                                                                                                       |
| `realtimekit`                  | Refused            |                                                                                                                                                                                                                       |
| `route`                        | Native only        | Add domains with `void domain add`.                                                                                                                                                                                   |
| `routes`                       | Native only        | Add domains with `void domain add`.                                                                                                                                                                                   |
| `rules`                        | Refused            |                                                                                                                                                                                                                       |
| `secrets`                      | Refused            | Use [`void secrets`](./cli/secrets.md).                                                                                                                                                                               |
| `secrets_store_secrets`        | Refused            |                                                                                                                                                                                                                       |
| `send_email`                   | Refused            | Use [`void/email`](../guide/email.md). An `EmailMessage` cannot cross to the platform proxy.                                                                                                                          |
| `send_metrics`                 | Refused            |                                                                                                                                                                                                                       |
| `services`                     | Refused            |                                                                                                                                                                                                                       |
| `site`                         | Refused            |                                                                                                                                                                                                                       |
| `stream`                       | Refused            |                                                                                                                                                                                                                       |
| `streaming_tail_consumers`     | Refused            |                                                                                                                                                                                                                       |
| `tail_consumers`               | Refused            |                                                                                                                                                                                                                       |
| `text_blobs`                   | Refused            |                                                                                                                                                                                                                       |
| `triggers`                     | Refused            | Define schedules in [`crons/`](../guide/jobs.md).                                                                                                                                                                     |
| `tsconfig`                     | Refused            |                                                                                                                                                                                                                       |
| `unsafe`                       | Refused            |                                                                                                                                                                                                                       |
| `unsafe_hello_world`           | Refused            |                                                                                                                                                                                                                       |
| `upload_source_maps`           | Refused            |                                                                                                                                                                                                                       |
| `vars`                         | Supported          | String values, merged with [`worker.vars`](./config.md#worker).                                                                                                                                                       |
| `vectorize`                    | Refused            |                                                                                                                                                                                                                       |
| `version_metadata`             | Supported          |                                                                                                                                                                                                                       |
| `vpc_networks`                 | Refused            |                                                                                                                                                                                                                       |
| `vpc_services`                 | Refused            |                                                                                                                                                                                                                       |
| `wasm_modules`                 | Refused            |                                                                                                                                                                                                                       |
| `websearch`                    | Refused            |                                                                                                                                                                                                                       |
| `worker_loaders`               | Refused            |                                                                                                                                                                                                                       |
| `workers_dev`                  | Native only        | The platform gives every project its own URL.                                                                                                                                                                         |
| `workflows`                    | Supported          | Only workflows defined in [`workflows/`](../guide/workflows.md).                                                                                                                                                      |

<!-- managed-cloudflare-support:end -->
