/** Offline check against the real application's Zod contracts; no DB/network. */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
// Schema checks do not execute side effects; isolate the optional Firebase SDK.
const pushPath = require.resolve('../../../src/lib/server/push-notification');
require.cache[pushPath] = { id: pushPath, filename: pushPath, loaded: true, exports: {
  sendPushToStaff: () => { throw new Error('Unexpected push during offline schema validation'); },
} } as any;
const { resources } = require('../../../src/lib/server/resources') as typeof import('../../../src/lib/server/resources');

const config = JSON.parse(readFileSync('scripts/benchmark/config.example.json', 'utf8'));
function render(value: any): any {
  if (Array.isArray(value)) return value.map(render);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, render(v)]));
  if (typeof value !== 'string') return value;
  return value.replace(/\{\{([^}]+)\}\}/g, (_, key) => ['today', 'tomorrow'].includes(key) ? '2026-12-20T10:00:00.000Z' : 'fixture-123');
}
let count = 0;
for (const [name, def] of Object.entries(resources)) {
  if (def.readOnly) continue;
  const j = config.journeys.admin.find((j: any) => j.feature === 'CRUD ' + name);
  assert(j, 'Missing CRUD ' + name);
  for (const s of j.steps) {
    if (!['POST', 'PATCH', 'PUT'].includes(s.method) || !s.path.startsWith('/api/resources/')) continue;
    const result = (s.method === 'POST' ? def.schema : def.schema.partial()).safeParse(render(s.body));
    assert(result.success, `${name} ${s.method}: ${result.success ? '' : JSON.stringify(result.error.issues)}`);
    count++;
  }
  const deletion = j.steps.find((s: any) => s.method === 'DELETE');
  assert(deletion);
  assert.equal(deletion.expect[0], def.deleteRoles?.length === 0 ? 403 : 200, name + ' delete contract');
}
console.log(`PASS: ${count} CRUD payloads validated against actual application Zod schemas, including delete permissions`);
