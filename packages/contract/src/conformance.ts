// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * The conformance kit.
 *
 * `checkConformance(payload)` is the single entry point third parties use to
 * claim (and CRMy uses to verify) that a value speaks crmy.action_context.v1.
 * It runs two passes:
 *   1. Shape validation against the canonical Zod schema.
 *   2. Semantic invariants (invariants.ts), only when the shape is valid.
 *
 * The result is a structured report — never a thrown error — so it can drive a
 * CLI exit code, a CI gate, or a certification decision.
 */

import { actionContext as actionContextSchema } from './schema.js';
import { evaluateInvariants, INVARIANTS } from './invariants.js';
import type { Severity } from './invariants.js';
import { ACTION_CONTEXT_CONTRACT_VERSION } from './version.js';
import type { ActionContext } from './types.js';

export interface ConformanceIssue {
  /** Rule id (a semantic-invariant id, or `schema` for shape failures). */
  rule: string;
  severity: Severity;
  message: string;
  /** JSON Pointer into the payload, when known. */
  pointer?: string;
}

export interface ConformanceReport {
  contract: typeof ACTION_CONTEXT_CONTRACT_VERSION;
  /** True when there are zero `error`-severity issues. */
  ok: boolean;
  /** True when the payload matched the canonical shape. */
  shapeValid: boolean;
  errors: ConformanceIssue[];
  warnings: ConformanceIssue[];
  /** Ids of every semantic invariant that was evaluated (for auditability). */
  evaluatedRules: string[];
}

function toPointer(path: Array<string | number>): string {
  if (path.length === 0) return '/';
  return '/' + path.map((segment) => String(segment)).join('/');
}

/**
 * Validate a value against the crmy.action_context.v1 contract.
 *
 * @param payload  The parsed Action Context object (already JSON-decoded).
 */
export function checkConformance(payload: unknown): ConformanceReport {
  const errors: ConformanceIssue[] = [];
  const warnings: ConformanceIssue[] = [];

  const parsed = actionContextSchema.safeParse(payload);

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push({
        rule: 'schema',
        severity: 'error',
        message: issue.message,
        pointer: toPointer(issue.path),
      });
    }
    return {
      contract: ACTION_CONTEXT_CONTRACT_VERSION,
      ok: false,
      shapeValid: false,
      errors,
      warnings,
      evaluatedRules: [],
    };
  }

  const ctx: ActionContext = parsed.data;
  for (const violation of evaluateInvariants(ctx)) {
    const issue: ConformanceIssue = {
      rule: violation.rule,
      severity: violation.severity,
      message: violation.message,
      pointer: violation.pointer,
    };
    if (violation.severity === 'error') errors.push(issue);
    else warnings.push(issue);
  }

  return {
    contract: ACTION_CONTEXT_CONTRACT_VERSION,
    ok: errors.length === 0,
    shapeValid: true,
    errors,
    warnings,
    evaluatedRules: INVARIANTS.map((i) => i.rule),
  };
}

/** Convenience: true only when shape-valid and free of error-severity issues. */
export function isConformant(payload: unknown): boolean {
  return checkConformance(payload).ok;
}
