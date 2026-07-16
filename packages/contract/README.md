# @crmy/contract

The canonical, implementation-neutral definition of the **`crmy.action_context`**
governance-and-proof contract — the packet an agent receives before it acts on a
customer: what is trustworthy, what is allowed, what needs a human, and what
proof will exist afterward.

This package is the single source of truth for the contract's shape and
semantics. It has no dependency on the CRMy server, so any agent runtime can
implement or validate against it.

- **Zod schemas** (`src/schema.ts`) — the canonical machine-readable shape.
- **TypeScript types** (`src/types.ts`) — derived from the schemas via `z.infer`.
- **JSON Schema** (`schema/action-context.v1.schema.json`) — generated, for
  non-TypeScript consumers.
- **Conformance kit** (`checkConformance`, `crmy-conformance`) — shape validation
  plus the semantic invariants that a look-alike cannot fake.
- **Normative spec** — [`docs/spec/action-context-v1.md`](../../docs/spec/action-context-v1.md).

## Install

```bash
npm install @crmy/contract
```

## Use — validate a packet in code

```ts
import { checkConformance, isConformant } from '@crmy/contract';

const report = checkConformance(payload);
if (!report.ok) {
  for (const issue of report.errors) {
    console.error(`[${issue.rule}] ${issue.message} ${issue.pointer ?? ''}`);
  }
}
```

`checkConformance` never throws; it returns a structured report
(`ok`, `shapeValid`, `errors`, `warnings`, `evaluatedRules`) suitable for a CI
gate, a CLI exit code, or a certification decision.

## Use — validate from the command line

```bash
# A file, stdin, or a live endpoint:
npx crmy-conformance path/to/action-context.json
cat action-context.json | npx crmy-conformance -
npx crmy-conformance --url https://host/api/v1/action-context \
  --header "Authorization: Bearer $CRMY_API_KEY" --field action_context

# The normative invariants, MUST and SHOULD:
npx crmy-conformance --list-rules

# Machine-readable report:
npx crmy-conformance --json path/to/action-context.json
```

Exit `0` = conformant (no MUST violations), `1` = failed, `2` = could not read
input.

## Types

```ts
import type { ActionContext, ActionContextPacket, OperatingMode } from '@crmy/contract';
```

## What conformance means

A value conforms to `crmy.action_context.v1` when it (1) matches the canonical
shape and (2) satisfies every MUST invariant — e.g. `require_review` blocks
execution, the trust partition is disjoint, and trusted claims are traceable in
the proof block. See the [spec](../../docs/spec/action-context-v1.md) §7–8 for
the full list. `briefing` and `checks` are opaque payloads and never affect
conformance.

## Regenerating the JSON Schema

The committed JSON Schema is generated from the Zod source. After changing
`src/schema.ts`:

```bash
npm run build && npm run generate:schema
```

## Versioning

The contract is versioned independently of the CRMy product. A new MAJOR
version is minted only for a breaking change; additive changes stay within the
current version. See [`CHANGELOG.md`](./CHANGELOG.md).

## License

Apache-2.0
