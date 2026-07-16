// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Canonical Zod schemas for the crmy.action_context.v1 contract.
 *
 * This module is the single source of truth for the contract's machine-readable
 * shape. The TypeScript types (types.ts) are derived from these schemas via
 * z.infer, and the JSON Schema (schema/action-context.v1.schema.json) is
 * generated from them. Do not hand-edit the generated JSON Schema.
 *
 * Design principle: the contract precisely defines the DECISION and PROOF
 * surface an agent needs before it acts. The bulk context payload (`briefing`)
 * and granular per-domain `checks` are deliberately left as opaque, extensible
 * records — implementations MAY put anything there without breaking conformance.
 */

import { z } from 'zod';
import { ACTION_CONTEXT_CONTRACT_VERSION } from './version.js';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const operatingMode = z.enum(['inform', 'warn', 'require_review']);
export const readinessStatus = z.enum(['ready', 'review_needed', 'blocked']);
export const riskLevel = z.enum(['low', 'medium', 'high']);

export const proposedActionType = z.enum([
  'customer_outreach',
  'assignment_create',
  'memory_promote',
  'record_update',
  'external_writeback',
  'sequence_step',
  'workflow_action',
  'agent_task',
]);

export const subjectType = z.enum(['contact', 'account', 'opportunity', 'use_case']);
export const tokenBudgetProfile = z.enum(['tiny', 'standard', 'deep', 'evidence_heavy']);
export const evidenceMode = z.enum(['summary', 'full', 'none']);

export const policyDecision = z.enum(['allowed', 'approval_required', 'blocked', 'draft_only']);
export const allowedActionStatus = z.enum(['allowed', 'approval_required', 'blocked']);

export const packetItemKind = z.enum([
  'memory',
  'signal',
  'signal_group',
  'stale_memory',
  'contradiction',
  'assignment',
  'source_authority',
  'policy',
  'permission',
]);

export const recommendedPriority = z.enum(['primary', 'secondary', 'background']);
export const handoffType = z.enum(['assignment', 'signal_review', 'policy_approval', 'source_conflict']);
export const dominantSource = z.enum([
  'customer_authored',
  'seller_authored',
  'system_of_record',
  'internal',
  'mixed',
  'unknown',
]);

// ---------------------------------------------------------------------------
// Leaf objects
// ---------------------------------------------------------------------------

export const packetEvidence = z.object({
  source_type: z.string().optional(),
  source_id: z.string().optional(),
  source_ref: z.string().optional(),
  source_label: z.string().optional(),
  observed_at: z.string().optional(),
  snippet: z.string().optional(),
  confidence: z.number().optional(),
});

/**
 * A single item in one of the trust partitions. `id`, when present, is the
 * traceability key that MUST also appear in the proof block for items an agent
 * is told to treat as truth (see the proof.traceable-truth invariant).
 */
export const packetItem = z.object({
  kind: packetItemKind,
  id: z.string().optional(),
  context_type: z.string().optional(),
  title: z.string(),
  summary: z.string(),
  status: z.string().optional(),
  confidence: z.number().optional(),
  evidence_refs: z.array(packetEvidence).optional(),
});

export const recommendedAction = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string(),
  priority: recommendedPriority,
  can_execute_now: z.boolean(),
  customer_or_system_effect: z.boolean(),
  requires_human_review: z.boolean(),
  next_tool: z.string().optional(),
  reason_refs: z.array(z.string()).optional(),
  proposed_action_type: proposedActionType.optional(),
});

export const sourcePosture = z.object({
  summary: z.string(),
  dominant_source: dominantSource,
  counts: z.object({
    customer_authored: z.number(),
    seller_authored: z.number(),
    system_of_record: z.number(),
    internal: z.number(),
    unknown: z.number(),
  }),
  customer_authored_claims_present: z.boolean(),
  seller_authored_context_present: z.boolean(),
  weak_or_unknown_sources_present: z.boolean(),
  instructions: z.array(z.string()),
});

export const policySummary = z.object({
  decision: policyDecision,
  reasons: z.array(z.string()),
  required_approval: z.boolean().optional(),
  required_evidence: z.boolean().optional(),
  risk_level: riskLevel,
  policy: z.string(),
});

export const allowedAction = z.object({
  action_type: proposedActionType,
  status: allowedActionStatus,
  required_scopes: z.array(z.string()),
  reasons: z.array(z.string()),
  policy: policySummary.optional(),
});

export const contextPacking = z.object({
  token_budget_profile: tokenBudgetProfile.optional(),
  token_budget: z.number().int().optional(),
  evidence_mode: evidenceMode,
  ranking_strategy: z.string(),
});

export const humanUnblock = z.object({
  required: z.boolean(),
  question: z.string(),
  reasons: z.array(z.string()),
  handoff_type: handoffType.optional(),
});

export const requiredHandoff = z.object({
  type: handoffType,
  id: z.string().optional(),
  status: z.string().optional(),
  title: z.string(),
});

// ---------------------------------------------------------------------------
// The agent-facing action packet — the heart of the contract
// ---------------------------------------------------------------------------

export const actionPacket = z.object({
  // A version string; equality with the envelope's contract_version is enforced
  // by the `version.packet-match` semantic invariant rather than the shape, so
  // a drifted packet is reported as a coherence failure instead of a parse error.
  version: z.string(),
  action_type: proposedActionType.optional(),
  objective: z.string(),
  status: readinessStatus,
  risk_level: riskLevel,
  operating_mode: operatingMode,
  can_execute: z.boolean(),
  agent_instructions: z.array(z.string()),
  use_as_truth: z.array(packetItem),
  use_with_caution: z.array(packetItem),
  do_not_use_as_truth: z.array(packetItem),
  evidence_to_cite: z.array(packetItem),
  source_posture: sourcePosture,
  recommended_actions: z.array(recommendedAction),
  action_boundaries: z.object({
    allowed: z.array(z.string()),
    warnings: z.array(z.string()),
    blocked: z.array(z.string()),
    required_review: z.array(z.string()),
  }),
  human_unblock: humanUnblock.optional(),
  next_tools: z.array(z.string()),
});

// ---------------------------------------------------------------------------
// The proof envelope — the un-copyable half of the contract
// ---------------------------------------------------------------------------

export const proof = z.object({
  retrieval_event_id: z.number().optional(),
  used_context_entry_ids: z.array(z.string()),
  used_signal_group_ids: z.array(z.string()),
  used_knowledge_snippet_ids: z.array(z.string()).optional(),
  knowledge_retrieval_receipt_ids: z.array(z.string()).optional(),
  expected_receipts: z.array(z.string()),
});

export const guidance = z.object({
  summary: z.string(),
  can_execute: z.boolean(),
  warning_reasons: z.array(z.string()),
  review_reasons: z.array(z.string()),
  recommended_next_steps: z.array(z.string()),
});

export const readiness = z.object({
  status: readinessStatus,
  risk_level: riskLevel,
  reasons: z.array(z.string()),
  blockers: z.array(z.string()),
  review_required: z.boolean(),
});

// ---------------------------------------------------------------------------
// The top-level envelope
// ---------------------------------------------------------------------------

/**
 * The full Action Context envelope returned by `action_context_get`.
 *
 * `briefing` and `checks` are intentionally opaque: they carry
 * implementation-specific context payloads that MUST NOT affect conformance.
 * Everything else is the normative decision-and-proof surface.
 */
export const actionContext = z.object({
  contract_version: z.literal(ACTION_CONTEXT_CONTRACT_VERSION),
  subject_type: subjectType,
  subject_id: z.string(),
  generated_at: z.string(),
  operating_mode: operatingMode,
  guidance,
  action_packet: actionPacket,
  briefing: z.record(z.unknown()),
  readiness,
  checks: z.record(z.unknown()),
  allowed_actions: z.array(allowedAction),
  policy: policySummary.optional(),
  source_posture: sourcePosture,
  human_unblock: humanUnblock.optional(),
  next_tools: z.array(z.string()),
  context_packing: contextPacking,
  required_handoffs: z.array(requiredHandoff),
  proof,
});

/** Alias: the packet-only view, for consumers that validate just the packet. */
export const actionContextPacket = actionPacket;
