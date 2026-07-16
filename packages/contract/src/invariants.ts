// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Semantic invariants for crmy.action_context.v1.
 *
 * Shape validation (Zod / JSON Schema) proves a packet is well-formed. These
 * invariants prove it is COHERENT — that its governance decision, its trust
 * partition, and its proof block agree with each other. They are the part of
 * the contract a look-alike implementation cannot fake by copying field names.
 *
 * Each rule has a stable id and a severity:
 *   - `error`   (MUST):  a conforming packet cannot violate it.
 *   - `warning` (SHOULD): a conforming packet is expected to satisfy it; a
 *                         violation is a governance smell worth surfacing.
 *
 * Rules operate on an already shape-valid packet (see conformance.ts).
 */

import type { ActionContext, PacketItem } from './types.js';

export type Severity = 'error' | 'warning';

export interface Invariant {
  readonly rule: string;
  readonly severity: Severity;
  readonly summary: string;
}

export interface InvariantViolation extends Invariant {
  readonly message: string;
  readonly pointer?: string;
}

/** The registry of normative rules, for documentation and tooling. */
export const INVARIANTS: readonly Invariant[] = [
  { rule: 'version.packet-match', severity: 'error', summary: 'action_packet.version equals contract_version.' },
  { rule: 'execute.guidance-consistency', severity: 'error', summary: 'action_packet.can_execute equals guidance.can_execute.' },
  { rule: 'review.blocks-execution', severity: 'error', summary: 'require_review implies can_execute is false.' },
  { rule: 'review.flag-consistency', severity: 'error', summary: 'require_review implies readiness.review_required is true.' },
  { rule: 'blocked.no-execute', severity: 'error', summary: 'blocked readiness implies can_execute is false.' },
  { rule: 'truth.partition-disjoint', severity: 'error', summary: 'No item id is in both use_as_truth and do_not_use_as_truth.' },
  { rule: 'evidence.not-untrusted', severity: 'error', summary: 'No evidence_to_cite item id is marked do_not_use_as_truth.' },
  { rule: 'unblock.requires-review', severity: 'error', summary: 'A required human_unblock implies operating_mode require_review.' },
  { rule: 'review.names-unblock', severity: 'warning', summary: 'review_required implies a required_handoff or human_unblock exists.' },
  { rule: 'proof.traceable-truth', severity: 'warning', summary: 'Trusted memory/signal_group items are referenced in the proof block.' },
  { rule: 'next-tools.present-when-blocked', severity: 'warning', summary: 'When execution is blocked, a next step is offered.' },
] as const;

function idsOf(items: PacketItem[]): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    if (typeof item.id === 'string' && item.id.length > 0) ids.add(item.id);
  }
  return ids;
}

function intersect(a: Set<string>, b: Set<string>): string[] {
  const out: string[] = [];
  for (const value of a) if (b.has(value)) out.push(value);
  return out;
}

/**
 * Evaluate every semantic invariant against a shape-valid Action Context.
 * Returns the list of violations (empty when fully coherent).
 */
export function evaluateInvariants(ctx: ActionContext): InvariantViolation[] {
  const violations: InvariantViolation[] = [];
  const packet = ctx.action_packet;

  const fail = (rule: string, message: string, pointer?: string) => {
    const def = INVARIANTS.find((i) => i.rule === rule)!;
    violations.push({ ...def, message, pointer });
  };

  // version.packet-match
  if (packet.version !== ctx.contract_version) {
    fail(
      'version.packet-match',
      `action_packet.version (${packet.version}) does not match contract_version (${ctx.contract_version}).`,
      '/action_packet/version',
    );
  }

  // execute.guidance-consistency
  if (packet.can_execute !== ctx.guidance.can_execute) {
    fail(
      'execute.guidance-consistency',
      `action_packet.can_execute (${packet.can_execute}) disagrees with guidance.can_execute (${ctx.guidance.can_execute}).`,
      '/action_packet/can_execute',
    );
  }

  // review.blocks-execution
  if (ctx.operating_mode === 'require_review' && packet.can_execute) {
    fail(
      'review.blocks-execution',
      'operating_mode is require_review but action_packet.can_execute is true; a review gate must block execution.',
      '/action_packet/can_execute',
    );
  }

  // review.flag-consistency
  if (ctx.operating_mode === 'require_review' && !ctx.readiness.review_required) {
    fail(
      'review.flag-consistency',
      'operating_mode is require_review but readiness.review_required is false.',
      '/readiness/review_required',
    );
  }

  // blocked.no-execute
  if (ctx.readiness.status === 'blocked' && packet.can_execute) {
    fail(
      'blocked.no-execute',
      'readiness.status is blocked but action_packet.can_execute is true.',
      '/action_packet/can_execute',
    );
  }

  // truth.partition-disjoint
  const truthIds = idsOf(packet.use_as_truth);
  const untrustedIds = idsOf(packet.do_not_use_as_truth);
  const bothTrustAndNot = intersect(truthIds, untrustedIds);
  if (bothTrustAndNot.length > 0) {
    fail(
      'truth.partition-disjoint',
      `Item id(s) appear in both use_as_truth and do_not_use_as_truth: ${bothTrustAndNot.join(', ')}.`,
      '/action_packet/use_as_truth',
    );
  }

  // evidence.not-untrusted
  const citeIds = idsOf(packet.evidence_to_cite);
  const citedButUntrusted = intersect(citeIds, untrustedIds);
  if (citedButUntrusted.length > 0) {
    fail(
      'evidence.not-untrusted',
      `evidence_to_cite references item id(s) marked do_not_use_as_truth: ${citedButUntrusted.join(', ')}.`,
      '/action_packet/evidence_to_cite',
    );
  }

  // unblock.requires-review
  if (packet.human_unblock?.required && ctx.operating_mode !== 'require_review') {
    fail(
      'unblock.requires-review',
      `human_unblock.required is true but operating_mode is ${ctx.operating_mode}, not require_review.`,
      '/action_packet/human_unblock/required',
    );
  }

  // review.names-unblock (SHOULD)
  if (ctx.readiness.review_required) {
    const hasHandoff = ctx.required_handoffs.length > 0;
    const hasUnblock = ctx.human_unblock?.required === true || packet.human_unblock?.required === true;
    if (!hasHandoff && !hasUnblock) {
      fail(
        'review.names-unblock',
        'readiness.review_required is true but no required_handoffs entry or human_unblock is provided to route the review.',
        '/required_handoffs',
      );
    }
  }

  // proof.traceable-truth (SHOULD)
  const provenContext = new Set(ctx.proof.used_context_entry_ids);
  const provenSignalGroups = new Set(ctx.proof.used_signal_group_ids);
  for (const item of packet.use_as_truth) {
    if (typeof item.id !== 'string' || item.id.length === 0) continue;
    if ((item.kind === 'memory' || item.kind === 'stale_memory') && !provenContext.has(item.id)) {
      fail(
        'proof.traceable-truth',
        `use_as_truth memory item "${item.id}" is not listed in proof.used_context_entry_ids.`,
        '/proof/used_context_entry_ids',
      );
    } else if (item.kind === 'signal_group' && !provenSignalGroups.has(item.id)) {
      fail(
        'proof.traceable-truth',
        `use_as_truth signal_group item "${item.id}" is not listed in proof.used_signal_group_ids.`,
        '/proof/used_signal_group_ids',
      );
    }
  }

  // next-tools.present-when-blocked (SHOULD)
  if (!packet.can_execute && ctx.next_tools.length === 0 && packet.next_tools.length === 0) {
    fail(
      'next-tools.present-when-blocked',
      'Execution is not permitted but neither next_tools nor action_packet.next_tools offers a next step.',
      '/next_tools',
    );
  }

  return violations;
}
