// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Contract identity and versioning.
 *
 * The contract id is stable across the life of the contract. The version
 * string carries the MAJOR version and is embedded in every packet as
 * `contract_version`. A new MAJOR version (`crmy.action_context.v2`) is minted
 * only for a breaking change to the decision-and-proof surface; additive,
 * backward-compatible fields do NOT change the version string.
 *
 * See docs/spec/action-context-v1.md for the normative versioning policy.
 */

export const ACTION_CONTEXT_CONTRACT_ID = 'crmy.action_context' as const;

export const ACTION_CONTEXT_CONTRACT_MAJOR = 1 as const;

/** The value that MUST appear in `contract_version` and `action_packet.version`. */
export const ACTION_CONTEXT_CONTRACT_VERSION = 'crmy.action_context.v1' as const;

export type ActionContextContractVersion = typeof ACTION_CONTEXT_CONTRACT_VERSION;
