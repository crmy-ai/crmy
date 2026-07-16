// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Regenerate schema/action-context.v1.schema.json from the canonical Zod
 * schema. Run after `npm run build` (it reads the compiled dist output):
 *
 *   npm run build && npm run generate:schema
 *
 * The committed JSON Schema is the authoritative machine-readable artifact for
 * non-TypeScript consumers; this script keeps it in lockstep with schema.ts.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { actionContext } from '../dist/schema.js';
import { ACTION_CONTEXT_CONTRACT_VERSION } from '../dist/version.js';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, '../schema/action-context.v1.schema.json');

const jsonSchema = zodToJsonSchema(actionContext, {
  name: 'ActionContext',
  $refStrategy: 'root',
  target: 'jsonSchema2020-12',
});

jsonSchema.$id = `https://crmy.ai/spec/${ACTION_CONTEXT_CONTRACT_VERSION}.schema.json`;
jsonSchema.title = `CRMy Action Context (${ACTION_CONTEXT_CONTRACT_VERSION})`;
jsonSchema.description =
  'Governance-and-proof contract an agent receives before acting on a customer. ' +
  'See docs/spec/action-context-v1.md for normative semantics and invariants.';

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, JSON.stringify(jsonSchema, null, 2) + '\n', 'utf8');
process.stdout.write(`wrote ${outPath}\n`);
