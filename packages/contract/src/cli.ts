#!/usr/bin/env node
// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * crmy-conformance — validate an Action Context packet against
 * crmy.action_context.v1 from the command line.
 *
 * Usage:
 *   crmy-conformance <file.json>          Validate a JSON file.
 *   crmy-conformance -                    Validate JSON from stdin.
 *   crmy-conformance --url <endpoint>     GET the endpoint and validate the body.
 *       [--header "Authorization: Bearer …"]  Repeatable request header.
 *       [--field action_context]          Extract a nested field before validating.
 *   crmy-conformance --list-rules         Print the invariant registry and exit.
 *   [--json]                              Emit the machine-readable report.
 *
 * Exit code is 0 when conformant (no error-severity issues), 1 otherwise.
 */

import { readFile } from 'node:fs/promises';
import { checkConformance } from './conformance.js';
import { INVARIANTS } from './invariants.js';
import { ACTION_CONTEXT_CONTRACT_VERSION } from './version.js';

interface Args {
  file?: string;
  url?: string;
  headers: string[];
  field?: string;
  json: boolean;
  listRules: boolean;
  stdin: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { headers: [], json: false, listRules: false, stdin: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '--url':
        args.url = argv[++i];
        break;
      case '--header':
        args.headers.push(argv[++i]);
        break;
      case '--field':
        args.field = argv[++i];
        break;
      case '--json':
        args.json = true;
        break;
      case '--list-rules':
        args.listRules = true;
        break;
      case '-':
        args.stdin = true;
        break;
      case '-h':
      case '--help':
        printUsage();
        process.exit(0);
        break;
      default:
        if (!arg.startsWith('-')) args.file = arg;
    }
  }
  return args;
}

function printUsage(): void {
  process.stdout.write(
    [
      `crmy-conformance — validate against ${ACTION_CONTEXT_CONTRACT_VERSION}`,
      '',
      'Usage:',
      '  crmy-conformance <file.json>',
      '  crmy-conformance -                 # read stdin',
      '  crmy-conformance --url <endpoint> [--header "K: V"] [--field path.to.ctx]',
      '  crmy-conformance --list-rules',
      '',
      'Flags: --json (machine report), -h/--help',
      '',
    ].join('\n'),
  );
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function extractField(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, value);
}

async function loadPayload(args: Args): Promise<unknown> {
  let raw: string;
  if (args.url) {
    const headers: Record<string, string> = {};
    for (const header of args.headers) {
      const idx = header.indexOf(':');
      if (idx > 0) headers[header.slice(0, idx).trim()] = header.slice(idx + 1).trim();
    }
    const response = await fetch(args.url, { headers });
    if (!response.ok) {
      throw new Error(`GET ${args.url} failed: ${response.status} ${response.statusText}`);
    }
    raw = await response.text();
  } else if (args.stdin || !args.file) {
    raw = await readStdin();
  } else {
    raw = await readFile(args.file, 'utf8');
  }

  const parsed = JSON.parse(raw);
  return args.field ? extractField(parsed, args.field) : parsed;
}

function renderHuman(report: ReturnType<typeof checkConformance>): string {
  const lines: string[] = [];
  const mark = report.ok ? 'PASS' : 'FAIL';
  lines.push(`${mark}  ${report.contract}`);
  lines.push(`  shape: ${report.shapeValid ? 'valid' : 'invalid'}` +
    `  errors: ${report.errors.length}  warnings: ${report.warnings.length}`);
  for (const issue of report.errors) {
    lines.push(`  ✗ [${issue.rule}] ${issue.message}${issue.pointer ? `  (${issue.pointer})` : ''}`);
  }
  for (const issue of report.warnings) {
    lines.push(`  ! [${issue.rule}] ${issue.message}${issue.pointer ? `  (${issue.pointer})` : ''}`);
  }
  if (report.ok && report.warnings.length === 0) {
    lines.push('  fully conformant — no issues.');
  }
  return lines.join('\n');
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.listRules) {
    if (args.json) {
      process.stdout.write(JSON.stringify(INVARIANTS, null, 2) + '\n');
    } else {
      for (const inv of INVARIANTS) {
        process.stdout.write(`${inv.severity === 'error' ? 'MUST  ' : 'SHOULD'} ${inv.rule}\n        ${inv.summary}\n`);
      }
    }
    process.exit(0);
  }

  let payload: unknown;
  try {
    payload = await loadPayload(args);
  } catch (err) {
    process.stderr.write(`error: ${(err as Error).message}\n`);
    process.exit(2);
  }

  const report = checkConformance(payload);
  if (args.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    process.stdout.write(renderHuman(report) + '\n');
  }
  process.exit(report.ok ? 0 : 1);
}

void main();
