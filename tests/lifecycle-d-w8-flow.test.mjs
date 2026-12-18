// Lifecycle D W8 — the email test-delivery agent's own steps (cinatra#3096
// items 9 and 19).
//
// (9) The test address step is the one place the flow itself stops for the
// person (the publish card in front of the send is the application's own
// stop). The manifest and the flow say so together: the step is the flow's one
// declared pause, it carries the approval flag, and the manifest claims the
// gate its flow has.
//
// (19) A run closes with plain sentences on how many test emails were handed
// to the mail connector, never with a raw answer.
//
// The last two arms re-state the runtime loader's two mount rules over this
// flow, as cinatra-ai/email-outreach-agent holds them in its own suite: (A)
// every input a step requires has a source on every path that reaches it, and
// (B) an OutputMessageNode declares only inputs its template reads.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => JSON.parse(readFileSync(path.join(root, rel), "utf8"));
const oas = read("cinatra/oas.json");
const pkg = read("package.json");

const refs = oas.$referenced_components;
const nodesOfType = (type) => Object.values(refs).filter((n) => n.component_type === type);
const controlEdges = (oas.control_flow_connections ?? []).map((e) => ({
  from: e.from_node.$component_ref,
  to: e.to_node.$component_ref,
  branch: e.from_branch,
}));
const hasEdge = (from, to, branch) =>
  controlEdges.some((e) => e.from === from && e.to === to && (branch === undefined || e.branch === branch));
const dataEdges = (oas.data_flow_connections ?? []).map((e) => [
  e.source_node.$component_ref + "." + e.source_output,
  e.destination_node.$component_ref + "." + e.destination_input,
]);
const countDataEdges = (from, to) => dataEdges.filter(([f, t]) => f === from && t === to).length;
const outsideComment = (message) => String(message ?? "").replace(/\{#[\s\S]*?#\}/g, "");

// ---------------------------------------------------------------------------
// (9) the test-delivery gate declared as the pause it is
// ---------------------------------------------------------------------------

test("(9) the sender choice and the test address step are declared as the two pauses they are", () => {
  const pauses = nodesOfType("InputMessageNode");
  assert.deepEqual(pauses.map((gate) => gate.id), ["from_gate", "address_gate"], "the run does not stop exactly twice");
  assert.equal(oas.metadata.cinatra.hitlScreens, undefined, "the flow names a screen of its own");
  assert.equal(oas.metadata.cinatra.reentrantGate, undefined, "the flow declares a re-entrant gate");
  for (const gate of pauses) assert.equal(gate.metadata.cinatra.requiresApproval, true, `the "${gate.id}" pause is not declared as a pause`);
});

test("(9) the manifest claims the gate its flow has", () => {
  assert.equal(pkg.cinatra.hasApprovalGates, true, "the manifest denies the pause its flow has");
});

// ---------------------------------------------------------------------------
// (19) a plain-language ending on an empty, failed or capped test run
// ---------------------------------------------------------------------------

test("(19) the run ends in plain language, after the read of what was handed over", () => {
  const summary = refs.test_summary;
  assert.ok(summary, "the run has no closing statement");
  assert.equal(summary.component_type, "OutputMessageNode");
  assert.ok(oas.nodes.some((n) => n.$component_ref === "test_summary"), "the closing statement is not a step of the flow");
  assert.ok(hasEdge("send", "read_items_used"), "the send is not followed by the read of what was handed over");
  assert.ok(hasEdge("read_items_used", "test_summary"), "the closing statement does not follow that read");
  assert.ok(hasEdge("test_summary", "end"), "the closing statement does not lead to the end");
  assert.ok(!hasEdge("send", "end"), "the run jumps straight from the send to its end");
  assert.deepEqual(refs.end.outputs.map((o) => o.title), ["sendItems", "decisionUsedWhole"]);
  assert.equal(countDataEdges("read_items_used.items", "end.sendItems"), 1);
  assert.equal(countDataEdges("read_items_used.decisionUsedWhole", "end.decisionUsedWhole"), 1);
});

test("(19) a run with none, one or several test emails handed over ends in plain language", () => {
  const summary = refs.test_summary;
  const message = String(summary.message ?? "");
  assert.match(message, /No test email was handed to the mail connector\./);
  assert.match(message, /1 test email was handed to the mail connector\./);
  assert.match(message, /test emails were handed to the mail connector\./);
  assert.match(message, /test email was not sent\./);
  assert.match(message, /not confirmed as delivered/);
  const rendered = outsideComment(message);
  assert.match(rendered, /\bitems\b/);
  assert.match(rendered, /\bdecisionUsedWhole\b/);
  assert.equal(summary.metadata?.cinatra?.purpose, "plain-language-test-delivery-ending");
  assert.deepEqual(summary.inputs.map((i) => i.title), ["decisionUsedWhole", "items"]);
  assert.equal(countDataEdges("read_items_used.items", "test_summary.items"), 1);
  assert.equal(countDataEdges("read_items_used.decisionUsedWhole", "test_summary.decisionUsedWhole"), 1);
});

test("(19) every refusal ends the run with its check's sentence, before the publish card", () => {
  for (const check of ["emails", "bodies", "address"]) {
    const refused = refs[`${check}_refused`];
    assert.equal(refused.message, "{{ sentence }}");
    assert.ok(hasEdge(`${check}_branch`, `${check}_refuse`, "default"));
    assert.ok(hasEdge(`${check}_refuse`, `${check}_refused`));
    assert.ok(hasEdge(`${check}_refused`, "end"));
    assert.equal(countDataEdges(`${check}_check.sentence`, `${check}_refused.sentence`), 1);
    assert.equal(countDataEdges(`${check}_check.sentence`, `${check}_refuse.sentence`), 1);
  }
});

// ---------------------------------------------------------------------------
// (A) every required step input has a source on every path that reaches it
// ---------------------------------------------------------------------------

/** The inputs a node CONSUMES: an EndNode names them under `outputs`, every
 *  other node declares `inputs`. */
function consumedInputs(node) {
  if (node.component_type === "EndNode") return node.outputs ?? [];
  return node.inputs ?? [];
}

/** Walk the flow the way the runtime loader does, returning each input it
 *  would demand from the StartStep. */
function unsourcedInputs() {
  const steps = new Map();
  for (const ref of oas.nodes ?? []) steps.set(ref.$component_ref, refs[ref.$component_ref]);
  const beginId = oas.start_node.$component_ref;
  const startTitles = new Set((steps.get(beginId)?.inputs ?? []).map((i) => i.title));
  const flowDataEdges = (oas.data_flow_connections ?? []).map((e) => ({
    from: e.source_node.$component_ref,
    key: `${e.destination_node.$component_ref}.${e.destination_input}`,
  }));
  const successors = (id) => controlEdges.filter((e) => e.from === id).map((e) => e.to);

  const violations = [];
  const visited = new Map();
  const queue = [[beginId, new Set()]];
  while (queue.length > 0) {
    const [id, incoming] = queue.pop();
    let produced = incoming;
    if (visited.has(id)) {
      const seen = visited.get(id);
      if ([...seen].every((k) => produced.has(k))) continue;
      produced = new Set([...produced].filter((k) => seen.has(k)));
    }
    visited.set(id, produced);

    const node = steps.get(id);
    if (!node) continue;
    if (id !== beginId) {
      for (const descriptor of consumedInputs(node)) {
        const key = `${id}.${descriptor.title}`;
        if (produced.has(key)) continue;
        if (Object.hasOwn(descriptor, "default")) continue;
        if (startTitles.has(descriptor.title)) continue;
        violations.push(key);
      }
    }

    const next = new Set(produced);
    for (const edge of flowDataEdges) if (edge.from === id) next.add(edge.key);
    for (const child of successors(id)) queue.push([child, new Set(next)]);
  }
  return violations;
}

test("every required step input has a source on every path that reaches it", () => {
  const found = unsourcedInputs();
  assert.deepEqual(
    found,
    [],
    "the runtime refuses to mount a flow whose step requires an input the StartStep does not carry: " + found.join(", "),
  );
});

// ---------------------------------------------------------------------------
// (B) an OutputMessageNode declares only inputs its template reads
// ---------------------------------------------------------------------------

test("an output message declares only inputs its template reads", () => {
  const offenders = [];
  for (const node of nodesOfType("OutputMessageNode")) {
    const rendered = outsideComment(node.message);
    for (const { title } of node.inputs ?? []) {
      if (!new RegExp(`\\b${title}\\b`).test(rendered)) offenders.push(`${node.id}.${title}`);
    }
  }
  assert.deepEqual(offenders, [], "the runtime rejects an input the template never reads: " + offenders.join(", "));
});

// ---------------------------------------------------------------------------
// (C) every declared default fits its declared type
// ---------------------------------------------------------------------------

/** Whether a default fits a declared JSON schema type, by the rule the
 *  runtime's spec loader applies at mount: null only where the type carries
 *  "null", an object only a plain object, an array only a list, a string only a
 *  string, and the numeric types (number, integer, boolean) a number or a
 *  boolean. A type written as a list is read as any of its members. */
function defaultFitsType(value, type) {
  if (Array.isArray(type)) return type.some((member) => defaultFitsType(value, member));
  if (value === null) return type === "null";
  switch (type) {
    case "object":
      return typeof value === "object" && !Array.isArray(value);
    case "array":
      return Array.isArray(value);
    case "string":
      return typeof value === "string";
    case "number":
    case "integer":
    case "boolean":
      return typeof value === "number" || typeof value === "boolean";
    default:
      return false;
  }
}

test("(19) every declared default fits its declared type", () => {
  assert.ok(nodesOfType("OutputMessageNode").length > 0, "the flow has no closing statement to check");
  const misfits = [];
  const check = (owner, descriptors) => {
    for (const d of descriptors ?? []) {
      if (!Object.hasOwn(d, "default") || d.type === undefined) continue;
      if (!defaultFitsType(d.default, d.type)) misfits.push(`${owner}.${d.title}`);
    }
  };
  check(oas.id, oas.inputs);
  check(oas.id, oas.outputs);
  for (const [id, component] of Object.entries(refs)) {
    check(id, component.outputs);
    // The runtime's loader drops a gate's declared inputs before the load.
    if (component.component_type !== "InputMessageNode") check(id, component.inputs);
  }
  assert.deepEqual(
    misfits,
    [],
    "the runtime refuses a default its declared type does not allow: " + misfits.join(", "),
  );
});
