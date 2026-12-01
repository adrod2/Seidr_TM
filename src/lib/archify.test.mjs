import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildArchifyModel } from './archify.ts';
import { createArchifyFrame } from './archifyFrame.ts';
import { mapThreats } from './threatMap.ts';

const graph = {
  components: [
    { id: 'api/<unsafe>', name: 'API', type: 'Process', c4Type: 'Container', c4Level: 'L2' },
    { id: 'db', name: 'Database', type: 'DataStore', c4Type: 'Database', c4Level: 'L2' },
    { id: 'worker', name: 'Worker', type: 'Process', c4Type: 'Component', c4Level: 'L3' },
  ],
  edges: [{ id: 'flow 1', sourceId: 'api/<unsafe>', targetId: 'db', label: 'Reads data', protocol: 'TLS' }],
  trustBoundaries: [],
};
const threats = [
  { id: 'T-COMP', title: 'Authorization bypass', severity: 'Critical', affectedComponentIds: ['api/<unsafe>'] },
  { id: 'T-FLOW', title: 'Intercept data', severity: 'High', affectedComponentIds: [], affectedFlowIds: ['flow 1'] },
  { id: 'T-BOTH', title: 'Tamper data', severity: 'Medium', affectedComponentIds: ['db'], affectedFlowIds: ['flow 1'] },
  { id: 'T-L3', title: 'Worker threat', severity: 'Low', affectedComponentIds: ['worker'] },
  { id: 'T-UNKNOWN', title: 'Unresolved', severity: 'High', affectedComponentIds: ['missing'] },
];

test('Archify preserves exact component and flow targets without guessed endpoint links', () => {
  const model = buildArchifyModel(graph, 'L2', mapThreats(graph, threats), true);
  assert.ok(model.diagram.components.every(node => /^[a-z]\d+$/.test(node.id)));
  assert.equal(model.diagram.components.filter(node => node.type === 'security').length, 3);
  assert.deepEqual(model.bindings.find(binding => binding.kind === 'flow').threatIds, ['T-FLOW', 'T-BOTH']);
  const finding = model.bindings.find(binding => binding.kind === 'finding' && binding.targetId === 'T-FLOW');
  assert.equal(model.diagram.connections.filter(edge => edge.from === finding.id).length, 0);
  assert.equal(model.flowArrows.filter(arrow => arrow.threatId === 'T-FLOW').length, 1);
  assert.equal(model.flowArrows[0].to, 'f0');
  assert.ok(!model.bindings.some(binding => binding.targetId === 'T-UNKNOWN' || binding.targetId === 'T-L3'));
  assert.deepEqual(model.diagram.boundaries[0].wraps, ['c0', 'c1']);
  assert.equal(model.bindings.find(binding => binding.id === 'c0').targetId, 'api/<unsafe>');
});

test('Archify uses current level, severity-filtered mappings and hide-threats without changing source graph', () => {
  const original = JSON.stringify(graph), mappings = mapThreats(graph, threats);
  const hidden = buildArchifyModel(graph, 'L2', mappings, false);
  assert.equal(hidden.diagram.components.length, 2);
  assert.equal(hidden.flowArrows.length, 0);
  assert.ok(hidden.bindings.every(binding => !binding.threatIds.length));
  const critical = buildArchifyModel(graph, 'L2', mappings.filter(mapping => mapping.threat.severity === 'Critical'), true);
  assert.equal(critical.diagram.components.filter(node => node.type === 'security').length, 1);
  assert.equal(buildArchifyModel(graph, 'L1', mappings, true).diagram.components.length, 0);
  assert.equal(JSON.stringify(graph), original);
});

test('sandboxed viewer escapes script delimiters and disallows network or host storage access', () => {
  const model = buildArchifyModel(graph, 'L2', mapThreats(graph, [{ ...threats[0], id: '</script><script>bad()</script>' }]), true);
  const html = createArchifyFrame('<html><head></head><body></body></html>', model, false);
  assert.ok(!html.includes('</script><script>bad()'));
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(html.includes("default-src 'none'"));
});
