# Changelog — @crmy/contract

The contract is versioned independently of the CRMy product release. This log
records changes to the `crmy.action_context` contract and this package.

Versioning policy: a new **MAJOR** contract version (`…v2`) is minted only for a
breaking change to the normative decision-and-proof surface. Additive,
backward-compatible changes are made within the current contract version. See
[the spec](../../docs/spec/action-context-v1.md) §2.

## 0.1.0 — initial extraction

- Extracted `crmy.action_context.v1` into a standalone, dependency-free package:
  canonical Zod schemas, `z.infer` TypeScript types, and a generated JSON
  Schema (`schema/action-context.v1.schema.json`).
- Added the conformance kit: `checkConformance` / `isConformant`, the exported
  `INVARIANTS` registry (8 MUST + 3 SHOULD rules), and the `crmy-conformance`
  CLI (file / stdin / URL input, human and `--json` reports).
- Published the normative specification at `docs/spec/action-context-v1.md`.

Contract surface at `crmy.action_context.v1`: the operating-mode verdict
(`inform` / `warn` / `require_review`), the `use_as_truth` /
`use_with_caution` / `do_not_use_as_truth` trust partition, action boundaries,
the human-unblock path, and the `proof` provenance block. `briefing` and
`checks` are opaque, extensible payloads and do not affect conformance.
