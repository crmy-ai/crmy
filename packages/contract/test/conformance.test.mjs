// Copyright 2026 CRMy Contributors
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  checkConformance,
  isConformant,
  INVARIANTS,
  ACTION_CONTEXT_CONTRACT_VERSION,
} from '../dist/index.js';

const here = dirname(fileURLToPath(import.meta.url));

const posture = {
  summary: 'Mostly customer-authored.',
  dominant_source: 'customer_authored',
  counts: { customer_authored: 2, seller_authored: 0, system_of_record: 0, internal: 0, unknown: 0 },
  customer_authored_claims_present: true,
  seller_authored_context_present: false,
  weak_or_unknown_sources_present: false,
  instructions: [],
};

/** A fully conformant baseline packet. Each test clones and mutates it. */
function base() {
  return {
    contract_version: ACTION_CONTEXT_CONTRACT_VERSION,
    subject_type: 'account',
    subject_id: 'acct-1',
    generated_at: '2026-07-16T12:00:00.000Z',
    operating_mode: 'inform',
    guidance: {
      summary: 'Safe to draft outreach.',
      can_execute: true,
      warning_reasons: [],
      review_reasons: [],
      recommended_next_steps: [],
    },
    action_packet: {
      version: ACTION_CONTEXT_CONTRACT_VERSION,
      objective: 'Draft customer outreach',
      status: 'ready',
      risk_level: 'low',
      operating_mode: 'inform',
      can_execute: true,
      agent_instructions: ['Cite evidence for any customer claim.'],
      use_as_truth: [{ kind: 'memory', id: 'm1', title: 'Security review is the blocker', summary: 'Confirmed.' }],
      use_with_caution: [],
      do_not_use_as_truth: [],
      evidence_to_cite: [{ kind: 'memory', id: 'm1', title: 'Security review is the blocker', summary: 'Confirmed.' }],
      source_posture: posture,
      recommended_actions: [],
      action_boundaries: { allowed: ['customer_outreach'], warnings: [], blocked: [], required_review: [] },
      next_tools: [],
    },
    briefing: {},
    readiness: { status: 'ready', risk_level: 'low', reasons: [], blockers: [], review_required: false },
    checks: {},
    allowed_actions: [],
    source_posture: posture,
    next_tools: [],
    context_packing: { evidence_mode: 'summary', ranking_strategy: 'default' },
    required_handoffs: [],
    proof: { used_context_entry_ids: ['m1'], used_signal_group_ids: [], expected_receipts: [] },
  };
}

function rules(report) {
  return new Set([...report.errors, ...report.warnings].map((i) => i.rule));
}

test('baseline packet is fully conformant with no issues', () => {
  const report = checkConformance(base());
  assert.equal(report.ok, true, JSON.stringify(report.errors));
  assert.equal(report.shapeValid, true);
  assert.equal(report.errors.length, 0);
  assert.equal(report.warnings.length, 0);
  assert.equal(report.contract, ACTION_CONTEXT_CONTRACT_VERSION);
  assert.equal(isConformant(base()), true);
});

test('missing required field fails shape validation', () => {
  const packet = base();
  delete packet.proof;
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.equal(report.shapeValid, false);
  assert.ok(report.errors.some((i) => i.rule === 'schema'));
  // Invariants are not evaluated once the shape is invalid.
  assert.equal(report.evaluatedRules.length, 0);
});

test('wrong contract_version fails shape (literal)', () => {
  const packet = base();
  packet.contract_version = 'crmy.action_context.v2';
  const report = checkConformance(packet);
  assert.equal(report.shapeValid, false);
});

test('version.packet-match: packet version drift is a MUST failure', () => {
  const packet = base();
  packet.action_packet.version = 'crmy.action_context.v0';
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('version.packet-match'));
});

test('execute.guidance-consistency: can_execute must agree', () => {
  const packet = base();
  packet.guidance.can_execute = false;
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('execute.guidance-consistency'));
});

test('review.blocks-execution: require_review must block execution', () => {
  const packet = base();
  packet.operating_mode = 'require_review';
  packet.action_packet.operating_mode = 'require_review';
  packet.readiness.review_required = true;
  packet.required_handoffs = [{ type: 'policy_approval', title: 'Approve outreach' }];
  // can_execute stays true -> violation
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('review.blocks-execution'));
});

test('blocked.no-execute: blocked readiness forbids execution', () => {
  const packet = base();
  packet.readiness.status = 'blocked';
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('blocked.no-execute'));
});

test('truth.partition-disjoint: an item cannot be trusted and untrusted', () => {
  const packet = base();
  packet.action_packet.do_not_use_as_truth = [
    { kind: 'memory', id: 'm1', title: 'Security review is the blocker', summary: 'Contested.' },
  ];
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('truth.partition-disjoint'));
});

test('evidence.not-untrusted: cannot cite a do_not_use item', () => {
  const packet = base();
  packet.action_packet.evidence_to_cite = [
    { kind: 'signal', id: 's9', title: 'Procurement not involved', summary: 'Unconfirmed.' },
  ];
  packet.action_packet.do_not_use_as_truth = [
    { kind: 'signal', id: 's9', title: 'Procurement not involved', summary: 'Unconfirmed.' },
  ];
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('evidence.not-untrusted'));
});

test('unblock.requires-review: a required unblock implies require_review', () => {
  const packet = base();
  packet.action_packet.human_unblock = {
    required: true,
    question: 'Approve sending this email?',
    reasons: ['External customer effect'],
  };
  // operating_mode stays inform -> violation
  const report = checkConformance(packet);
  assert.equal(report.ok, false);
  assert.ok(rules(report).has('unblock.requires-review'));
});

test('review.names-unblock: review without a route is a SHOULD warning', () => {
  const packet = base();
  packet.operating_mode = 'require_review';
  packet.action_packet.operating_mode = 'require_review';
  packet.action_packet.can_execute = false;
  packet.guidance.can_execute = false;
  packet.readiness.review_required = true;
  packet.readiness.status = 'review_needed';
  packet.action_packet.next_tools = ['action_context_request_human_unblock'];
  // no required_handoffs, no human_unblock -> warning only
  const report = checkConformance(packet);
  assert.equal(report.ok, true, JSON.stringify(report.errors));
  assert.ok(report.warnings.some((i) => i.rule === 'review.names-unblock'));
});

test('proof.traceable-truth: trusted memory must be in the proof block', () => {
  const packet = base();
  packet.proof.used_context_entry_ids = [];
  const report = checkConformance(packet);
  // A SHOULD: still ok overall, surfaced as a warning.
  assert.equal(report.ok, true);
  assert.ok(report.warnings.some((i) => i.rule === 'proof.traceable-truth'));
});

test('INVARIANTS registry is stable and non-empty', () => {
  assert.ok(INVARIANTS.length >= 10);
  const ids = INVARIANTS.map((i) => i.rule);
  assert.equal(new Set(ids).size, ids.length, 'rule ids must be unique');
});

test('committed JSON Schema is present and well-formed', async () => {
  const schemaPath = resolve(here, '../schema/action-context.v1.schema.json');
  const doc = JSON.parse(await readFile(schemaPath, 'utf8'));
  assert.ok(String(doc.$id).includes(ACTION_CONTEXT_CONTRACT_VERSION));
  const props = doc.properties ?? doc.definitions?.ActionContext?.properties ?? {};
  for (const key of ['contract_version', 'action_packet', 'proof', 'readiness']) {
    assert.ok(key in props, `schema missing top-level property ${key}`);
  }
});
