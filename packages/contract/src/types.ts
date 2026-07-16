// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * TypeScript types for the crmy.action_context.v1 contract, derived from the
 * canonical Zod schemas. These are the types third-party implementations and
 * agent runtimes program against.
 */

import type { z } from 'zod';
import type * as S from './schema.js';

export type OperatingMode = z.infer<typeof S.operatingMode>;
export type ReadinessStatus = z.infer<typeof S.readinessStatus>;
export type RiskLevel = z.infer<typeof S.riskLevel>;
export type ProposedActionType = z.infer<typeof S.proposedActionType>;
export type SubjectType = z.infer<typeof S.subjectType>;
export type TokenBudgetProfile = z.infer<typeof S.tokenBudgetProfile>;
export type EvidenceMode = z.infer<typeof S.evidenceMode>;
export type PolicyDecision = z.infer<typeof S.policyDecision>;
export type PacketItemKind = z.infer<typeof S.packetItemKind>;
export type DominantSource = z.infer<typeof S.dominantSource>;
export type HandoffType = z.infer<typeof S.handoffType>;

export type PacketEvidence = z.infer<typeof S.packetEvidence>;
export type PacketItem = z.infer<typeof S.packetItem>;
export type RecommendedAction = z.infer<typeof S.recommendedAction>;
export type SourcePosture = z.infer<typeof S.sourcePosture>;
export type PolicySummary = z.infer<typeof S.policySummary>;
export type AllowedAction = z.infer<typeof S.allowedAction>;
export type ContextPacking = z.infer<typeof S.contextPacking>;
export type HumanUnblock = z.infer<typeof S.humanUnblock>;
export type RequiredHandoff = z.infer<typeof S.requiredHandoff>;
export type Guidance = z.infer<typeof S.guidance>;
export type Readiness = z.infer<typeof S.readiness>;
export type Proof = z.infer<typeof S.proof>;

/** The agent-facing action packet. */
export type ActionContextPacket = z.infer<typeof S.actionPacket>;

/** The full Action Context envelope. */
export type ActionContext = z.infer<typeof S.actionContext>;
