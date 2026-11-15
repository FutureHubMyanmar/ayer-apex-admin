// Simulate k6 modules to verify auth, account isolation, response validation and captures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

async function run(role, invalid = false) {
  const observations = [];
  const user = { role, id: 'user-1', phone: '091', code: 'STAFF-1', email: 'test@example.invalid', password: 'test-only' };
  const config = { userCount: 1, baseUrl: 'https://test.invalid', runId: 'unit-test', ramp: 1, hold: 10, drain: 1,
    timeout: 10, thinkMin: 2, thinkMax: 5,
    journeys: { [role]: [{ feature: 'Scenario', weight: 1, steps: [
      { path: '/api/mobile/requests', method: 'POST', body: { description: '{{unique}}' }, expect: [201], required: ['id'], capture: { requestId: 'id' } },
      { path: '/api/resources/maintenance-requests/{{vars.requestId}}', required: ['id'] },
    ] }] } };
  const requests = [];
  const context = vm.createContext({ console, Date, Math, __VU: 1, __ENV: { BENCH_PLAN: 'test', BENCH_ACCOUNTS: 'accounts' }, open: p => JSON.stringify(p === 'accounts' ? [user] : config) });
  class Metric { constructor(name) { this.name = name; } add(value, tags) { observations.push({ metric: this.name, value, tags }); } }
  const http = { request(method, url, body, options) {
    requests.push({ method, url, body, options });
    let data;
    if (url.endsWith('/csrf')) data = { csrfToken: 'csrf-test' };
    else if (url.endsWith('/callback/credentials')) data = { url: config.baseUrl };
    else if (url.endsWith('/session')) data = { user: { id: 'user-1', active: true } };
    else if (url.endsWith('/login') || url.endsWith('/staff-login')) data = { token: 'test-bearer' };
    else data = invalid ? { error: 'malformed successful body' } : { id: 'created-1' };
    return { status: method === 'POST' && url.endsWith('/requests') ? 201 : 200, json: () => data, timings: { duration: 20 } };
  } };
  const exec = { vu: { idInTest: 1 }, scenario: { startTime: Date.now() - 2000 }, test: { abort: m => { throw new Error(m); } } };
  const modules = {
    'k6/http': { default: http }, 'k6': { sleep() {} }, 'k6/execution': { default: exec },
    'k6/metrics': { Trend: Metric, Counter: Metric, Gauge: Metric },
    'k6/data': { SharedArray: class { constructor(_name, fn) { return fn(); } } },
  };
  const source = fs.readFileSync(path.join(__dirname, '../engine.js'), 'utf8');
  const engine = new vm.SourceTextModule(source, { context });
  await engine.link(name => {
    const exports = modules[name];
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
    }, { context });
  });
  await engine.evaluate();
  assert.equal(engine.namespace.options.noCookiesReset, true);
  engine.namespace.default();
  if (!invalid) engine.namespace.default();
  const logins = requests.filter(r => r.url.endsWith('/login') || r.url.endsWith('/staff-login') || r.url.endsWith('/callback/credentials'));
  assert.equal(logins.length, 1, 'one authentication per persistent VU session');
  const business = observations.filter(o => o.metric === 'bench_latency' && o.tags.feature === 'Scenario');
  assert.equal(business[0].tags.success, String(!invalid));
  if (!invalid) {
    assert(requests.some(r => r.url.endsWith('/maintenance-requests/created-1')));
    if (role !== 'admin') assert.equal(requests.at(-1).options.headers.Authorization, 'Bearer test-bearer');
  }
}
(async () => {
  for (const role of ['resident', 'staff', 'admin']) { await run(role); await run(role, true); }
  console.log('PASS: resident/staff/admin authentication, persistent session, capture, payload and malformed-body handling');
})().catch(e => { console.error(e); process.exitCode = 1; });
