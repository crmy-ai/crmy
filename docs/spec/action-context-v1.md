# CRMy Action Context Contract — `crmy.action_context.v1`

**Status:** Draft · **Contract id:** `crmy.action_context` · **Version:** `crmy.action_context.v1`

This is the normative specification for the packet an agent receives before it
acts on a customer: what is trustworthy, what is allowed, what needs a human,
and what proof will exist afterward. It is implementation-neutral — any runtime
that emits a conforming packet speaks this contract, whether or not it runs
CRMy.

The machine-readable form lives in [`@crmy/contract`](../../packages/contract):
the canonical Zod schemas (`src/schema.ts`), the generated JSON Schema
(`schema/action-context.v1.schema.json`), and the conformance kit
(`checkConformance`, `crmy-conformance`). Where this prose and the schema
disagree about *shape*, the schema wins; where they disagree about *meaning*,
this document wins.

The key words **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, and **MAY**
are used as in RFC 2119.

---

## 1. Purpose and scope

An agent doing customer-facing work needs an answer to four questions before it
acts:

1. **What may I treat as true?** — the trust partition.
2. **Am I allowed to do this, and how risky is it?** — the operating mode and readiness.
3. **What needs a human first?** — the review and unblock path.
4. **What proof will exist afterward?** — the proof block.

`crmy.action_context.v1` is the shape and semantics of that answer. It is a
*decision-and-proof contract*, not a data-transfer format for a CRM. It
deliberately does not standardize how context is stored, retrieved, ranked, or
scored — only the governed decision surface an agent consumes.

### 1.1 What is normative vs. opaque

The contract precisely defines the **decision surface** (operating mode,
readiness, trust partition, action boundaries, unblock path) and the **proof
surface** (the `proof` block and receipts).

The bulk context payload is intentionally **opaque and extensible**:

- `briefing` — an implementation-defined context payload. Conforming validators
  MUST NOT reject a packet based on its contents.
- `checks` — implementation-defined per-domain diagnostics, likewise opaque.

Implementations MAY carry additional fields anywhere in the packet. Validators
MUST ignore unknown fields (they MUST NOT treat their presence as a failure).
This keeps the standard stable while implementations evolve.

---

## 2. Versioning policy

- The version string `crmy.action_context.v1` appears in the envelope as
  `contract_version` and MUST be present.
- A **new MAJOR version** (`…v2`) is minted only for a **breaking** change:
  removing or renaming a normative field, narrowing an enum, or changing an
  invariant such that a previously conforming packet stops conforming.
- **Additive, backward-compatible** changes — new optional fields, new enum
  members in an explicitly extensible position, new SHOULD-level invariants —
  are made **within** `v1` and MUST NOT change the version string.
- Consumers MUST accept unknown optional fields and MUST NOT assume the absence
  of a field they do not recognize implies anything.
- The contract is versioned independently of the CRMy product release. Contract
  changes are recorded in [`packages/contract/CHANGELOG.md`](../../packages/contract/CHANGELOG.md).

---

## 3. The envelope

A conforming Action Context is a JSON object with these normative members. Types
are given by the [JSON Schema](../../packages/contract/schema/action-context.v1.schema.json);
this section defines meaning.

| Field | Requirement | Meaning |
|---|---|---|
| `contract_version` | MUST equal `crmy.action_context.v1` | Identifies the contract. |
| `subject_type` | MUST be one of `contact`, `account`, `opportunity`, `use_case` | The customer record the packet is about. |
| `subject_id` | MUST be present | Opaque id of that record. |
| `generated_at` | MUST be an ISO-8601 timestamp | When the packet was produced. |
| `operating_mode` | MUST be `inform`, `warn`, or `require_review` | The governance verdict (§4). |
| `guidance` | MUST be present | Human-readable summary + `can_execute`. |
| `action_packet` | MUST be present | The agent-facing decision packet (§5). |
| `readiness` | MUST be present | Status, risk, blockers, `review_required`. |
| `source_posture` | MUST be present | Who authored the underlying context. |
| `allowed_actions` | MUST be present (MAY be empty) | Per-action-type permission verdicts. |
| `next_tools` | MUST be present (MAY be empty) | Suggested next tool calls. |
| `context_packing` | MUST be present | How context was budgeted (`evidence_mode`, ranking). |
| `required_handoffs` | MUST be present (MAY be empty) | Human decisions this action depends on. |
| `proof` | MUST be present | The provenance envelope (§6). |
| `briefing`, `checks` | MUST be present, opaque | Implementation payloads (§1.1). |
| `policy`, `human_unblock` | MAY be present | Policy verdict; envelope-level unblock. |

---

## 4. Operating mode — the governance verdict

`operating_mode` is the two-axis autonomy control the contract exists to carry.
It states how much unsupervised action the packet permits:

- **`inform`** — context is sound; the agent MAY proceed and cite evidence.
- **`warn`** — the agent MAY proceed but MUST surface the stated warnings
  (stale context, inferred claims, weak sources) and SHOULD reflect them.
- **`require_review`** — the agent MUST NOT execute the customer-or-system
  effect. It MUST route to a human via `required_handoffs` and/or
  `action_packet.human_unblock`, and MAY continue read-only work.

Operating mode governs *whether to act without a human*. It is independent of
`risk_level`, which describes *how consequential* the action is. A low-risk
action can still be `require_review` (e.g. authority conflict), and a high-risk
action can be `inform` when evidence and authority are strong.

---

## 5. The action packet

`action_packet` is the compact, agent-facing view. Its normative core:

### 5.1 The trust partition

Every claim offered to the agent is placed in exactly one of:

- **`use_as_truth`** — evidence-backed, promoted context the agent MAY rely on
  and state as fact.
- **`use_with_caution`** — relevant but qualified (aging, partially grounded);
  usable with hedging.
- **`do_not_use_as_truth`** — surfaced for awareness only (inferred, contested,
  or ungrounded). The agent MUST NOT state these as fact and MUST NOT cite them
  as evidence.

An item id MUST NOT appear in both `use_as_truth` and `do_not_use_as_truth`
(invariant `truth.partition-disjoint`). Items in `evidence_to_cite` MUST NOT be
drawn from `do_not_use_as_truth` (invariant `evidence.not-untrusted`).

### 5.2 Execution and boundaries

- `can_execute` MUST equal the envelope's `guidance.can_execute`
  (`execute.guidance-consistency`).
- When `operating_mode` is `require_review`, `can_execute` MUST be `false`
  (`review.blocks-execution`), and `readiness.review_required` MUST be `true`
  (`review.flag-consistency`).
- When `readiness.status` is `blocked`, `can_execute` MUST be `false`
  (`blocked.no-execute`).
- `action_boundaries` partitions concrete actions into `allowed`, `warnings`,
  `blocked`, and `required_review`.

### 5.3 The unblock path

If `action_packet.human_unblock.required` is `true`, the operating mode MUST be
`require_review` (`unblock.requires-review`). Whenever
`readiness.review_required` is `true`, the packet SHOULD name how to unblock —
at least one `required_handoffs` entry or a `human_unblock`
(`review.names-unblock`).

---

## 6. The proof block — provenance

`proof` is the part of the contract a look-alike cannot fake by copying field
names. It makes every packet independently auditable:

- `used_context_entry_ids` — Memory entries that informed this packet.
- `used_signal_group_ids` — inferred Signal groups considered.
- `used_knowledge_snippet_ids` / `knowledge_retrieval_receipt_ids` — Trusted
  Facts surfaced, and receipts proving what was retrieved or excluded.
- `expected_receipts` — the receipt types that MUST exist after the agent acts.

Traceability invariant (`proof.traceable-truth`, SHOULD): every `use_as_truth`
item of kind `memory`/`stale_memory` SHOULD appear in `used_context_entry_ids`,
and every `signal_group` item SHOULD appear in `used_signal_group_ids`. This is
what lets a second party — a reviewer, an auditor, or another agent — verify
that what the agent was told to trust is grounded in named sources.

---

## 7. Conformance

An implementation **conforms to `crmy.action_context.v1`** when, for every
Action Context it emits:

1. The packet validates against the canonical shape (JSON Schema / Zod), and
2. It satisfies every **MUST** invariant in §8.

A conforming packet SHOULD also satisfy the **SHOULD** invariants; violations
are surfaced as warnings, not failures.

Verify any packet with the conformance kit:

```bash
# From a file, stdin, or a live endpoint:
npx crmy-conformance path/to/action-context.json
cat action-context.json | npx crmy-conformance -
npx crmy-conformance --url https://host/api/v1/action-context \
  --header "Authorization: Bearer $CRMY_API_KEY" --field action_context

# List the normative invariants:
npx crmy-conformance --list-rules
```

Exit code `0` means conformant (no MUST violations); `1` means it failed. The
`--json` flag emits a machine-readable report suitable for a CI gate or a
certification decision.

---

## 8. Invariant reference

MUST invariants (a conforming packet cannot violate these):

| Rule | Statement |
|---|---|
| `version.packet-match` | `action_packet.version` equals `contract_version`. |
| `execute.guidance-consistency` | `action_packet.can_execute` equals `guidance.can_execute`. |
| `review.blocks-execution` | `require_review` ⇒ `can_execute` is `false`. |
| `review.flag-consistency` | `require_review` ⇒ `readiness.review_required` is `true`. |
| `blocked.no-execute` | `readiness.status` = `blocked` ⇒ `can_execute` is `false`. |
| `truth.partition-disjoint` | No item id is in both `use_as_truth` and `do_not_use_as_truth`. |
| `evidence.not-untrusted` | No `evidence_to_cite` item id is marked `do_not_use_as_truth`. |
| `unblock.requires-review` | A required `human_unblock` ⇒ `operating_mode` is `require_review`. |

SHOULD invariants (expected; violations are warnings):

| Rule | Statement |
|---|---|
| `review.names-unblock` | `review_required` ⇒ a `required_handoffs` entry or `human_unblock` exists. |
| `proof.traceable-truth` | Trusted `memory`/`signal_group` items are referenced in `proof`. |
| `next-tools.present-when-blocked` | When execution is blocked, a next step is offered. |

The invariant registry is exported programmatically as `INVARIANTS` from
`@crmy/contract` and is the source these tables mirror.

---

## 9. Relationship to the CRMy implementation

CRMy is the reference implementation of this contract: its `action_context_get`
tool (MCP/REST/CLI) returns a `crmy.action_context.v1` packet. The contract is
maintained as a standalone package so that:

- other runtimes can implement it without depending on CRMy's server, and
- CRMy's own output can be gated against it in CI, closing drift between the
  spec and the implementation.

Neutrality is a property of the contract, not a CRMy feature: the same packet
shape and invariants MUST hold whether the underlying system of record is
Salesforce, HubSpot, a warehouse, or the connector-free path. A published
cross-backend parity result is the evidence that this contract is genuinely
implementation-independent.
