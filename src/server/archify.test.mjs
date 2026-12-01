import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderArchify } from './archify.mjs';
import { createCopilotServer } from './copilotServer.mjs';
import { buildArchifyModel } from '../lib/archify.ts';
import { mapThreats } from '../lib/threatMap.ts';

const graph = {
  components: [
    { id: 'api', name: 'API <script>bad()</script>', type: 'Process', c4Type: 'Container', c4Level: 'L2' },
    { id: 'db', name: 'Records', type: 'DataStore', c4Type: 'Database', c4Level: 'L2' },
  ],
  edges: [{ id: 'f1', sourceId: 'api', targetId: 'db', label: 'Query', protocol: 'TLS' }], trustBoundaries: [],
};
const mappings = mapThreats(graph, [{ id: 'T1', title: 'Injection', severity: 'High', affectedComponentIds: ['api'], affectedFlowIds: ['f1'] }]);
const diagram = buildArchifyModel(graph, 'L2', mappings, true).diagram;

test('bundled Archify renders real C4 elements, relationships, boundaries and retained notices offline', async () => {
  const html = await renderArchify(diagram);
  assert.match(html, /data-node-id="c0"/);
  assert.match(html, /data-node-id="t0"/);
  assert.match(html, /data-edge-id="f0"/);
  assert.match(html, /data-edge-id="a0_0"/);
  assert.match(html, /Software System/);
  assert.match(html, /archify-software-notices/);
  assert.match(html, /Apache License/);
  assert.ok(!html.includes('<script>bad()</script>'));
});

test('local renderer rejects file paths, remote brands, repository evidence and invalid targets', async () => {
  for (const invalid of [
    { ...diagram, meta: { ...diagram.meta, output: '../outside.html' } },
    { ...diagram, meta: { ...diagram.meta, repository: { root: 'C:\\private' } } },
    { ...diagram, components: [{ ...diagram.components[0], brand: { url: 'https://example.com' } }] },
    { ...diagram, components: [{ ...diagram.components[0], pos: [Infinity, 0] }] },
    { ...diagram, components: [diagram.components[0], diagram.components[0]] },
    { ...diagram, connections: [{ id: 'bad', from: 'missing', to: 'c0' }] },
  ]) await assert.rejects(renderArchify(invalid), error => error.status === 400);
});

test('Archify endpoint enforces local application access without starting Copilot', async t => {
  let calls = 0, started = 0;
  const server = createCopilotServer({
    client: { start: async () => { started++; }, stop: async () => {} },
    renderDiagram: async value => { calls++; assert.deepEqual(value, diagram); return '<html>local diagram</html>'; },
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/archify/render`;
  const headers = { 'Content-Type': 'application/json', 'X-Seidr-Client': '1' };
  const post = extra => fetch(url, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(diagram) });
  assert.equal((await post({ Origin: 'https://untrusted.example' })).status, 403);
  assert.equal((await post({ 'X-Seidr-Client': '' })).status, 403);
  assert.equal((await post({ 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await fetch(url, { headers })).status, 405);
  const response = await post({});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { html: '<html>local diagram</html>' });
  assert.equal(started, 0);
  assert.equal(calls, 1);
});

test('Archify endpoint bounds parallel renders and returns renderer failures explicitly', async t => {
  const pending = [];
  const server = createCopilotServer({
    client: { stop: async () => {} },
    renderDiagram: () => new Promise((resolve, reject) => pending.push({ resolve, reject })),
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/archify/render`;
  const post = () => fetch(url, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seidr-Client': '1' }, body: JSON.stringify(diagram) });
  const first = post(), second = post();
  for (let attempt = 0; pending.length < 2 && attempt < 100; attempt++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(pending.length, 2);
  assert.equal((await post()).status, 429);
  const { ArchifyError } = await import('./archify.mjs');
  pending[0].reject(new ArchifyError(502, 'Archify failed; retry or switch views.'));
  pending[1].resolve('<html>rendered</html>');
  const failed = await first;
  assert.equal(failed.status, 502);
  assert.match((await failed.json()).error, /retry or switch views/);
  assert.equal((await second).status, 200);
});
