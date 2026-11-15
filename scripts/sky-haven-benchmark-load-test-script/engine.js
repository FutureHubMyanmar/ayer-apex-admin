import http from 'k6/http';
import { sleep } from 'k6';
import exec from 'k6/execution';
import { Trend, Counter, Gauge } from 'k6/metrics';
import { SharedArray } from 'k6/data';

const cfg = JSON.parse(open(__ENV.BENCH_PLAN));
const users = new SharedArray('benchmark-identities', () => JSON.parse(open(__ENV.BENCH_ACCOUNTS)));
const staffIDs = new SharedArray('benchmark-staff-ids', () =>
  JSON.parse(open(__ENV.BENCH_ACCOUNTS)).filter(u => u.role === 'staff' && u.id).map(u => u.id));
const latency = new Trend('bench_latency', true);
const skipped = new Counter('bench_skipped');
const sessions = new Counter('bench_sessions');
const journeys = new Trend('bench_journey', true);
const scriptErrors = new Counter('bench_script_errors');
const clock = new Gauge('bench_start');
let signedIn = false;
let token = '';
let cycle = 0;
let maintenancePhase = false;
let webSignedIn = false;
const onceDone = new Set();
const visited = new Set();

export const options = {
  teardownTimeout: '240s',
  noCookiesReset: true,
  scenarios: { users: { executor: 'ramping-vus', startVUs: 0,
    stages: [{ duration: `${cfg.ramp}s`, target: cfg.userCount },
      { duration: `${cfg.hold}s`, target: cfg.userCount },
      { duration: `${cfg.drain}s`, target: 0 }],
    gracefulRampDown: '30s', gracefulStop: '30s' } },
};

function phase() {
  if (maintenancePhase) return 'maintenance';
  const seconds = (Date.now() - exec.scenario.startTime) / 1000;
  return seconds < cfg.ramp ? 'ramp' : seconds < cfg.ramp + cfg.hold ? 'steady' : 'drain';
}
function get(value, path) {
  if (path === '$') return value;
  return path.split('.').reduce((v, k) => v == null ? undefined : v[k], value);
}
function render(value, context) {
  if (Array.isArray(value)) return value.map(v => render(v, context));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, render(v, context)]));
  if (typeof value !== 'string') return value;
  const whole = value.match(/^\{\{([^}]+)\}\}$/);
  if (whole) {
    const v = get(context, whole[1]);
    if (v === undefined || v === null || v === '') throw new Error(`Missing fixture: ${whole[1]}`);
    return v;
  }
  return value.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const v = get(context, key);
    if (v === undefined || v === null || v === '') throw new Error(`Missing fixture: ${key}`);
    return String(v);
  });
}
function json(res) { try { return res.json(); } catch (_) { return undefined; } }
function endpoint(path) {
  return path.split('?')[0].replace(/\{\{[^}]+\}\}/g, '[id]');
}
function call(step, user, feature, context) {
  const path = render(step.path, context);
  if (!path.startsWith('/api/') || path.startsWith('//')) throw new Error('Only target /api/ paths allowed');
  const method = step.method || 'GET';
  let headers = token ? { Authorization: `Bearer ${token}` } : {};
  let body = null;
  if (step.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(render(step.body, context));
  }
  if (step.form !== undefined) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = render(step.form, context);
  }
  if (step.multipart !== undefined) {
    body = render(step.multipart, context); // k6 serializes an object as form-urlencoded
    const boundary = `----bench${__VU}${cycle}`;
    headers['Content-Type'] = `multipart/form-data; boundary=${boundary}`;
    body = Object.entries(body).map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('');
    if (step.file) {
      const f = render(step.file, context);
      body += `--${boundary}\r\nContent-Disposition: form-data; name="${f.field}"; filename="${f.name}"\r\nContent-Type: ${f.mime}\r\n\r\n${f.content}\r\n`;
    }
    body += `--${boundary}--\r\n`;
  }
  const tags = { role: user.role, feature, endpoint: endpoint(step.path), method, phase: phase() };
  const res = http.request(method, cfg.baseUrl + path, body, {
    headers, redirects: 0, timeout: `${step.timeout || cfg.timeout}s`, tags: { name: `${method} ${tags.endpoint}` },
    ...(http.expectedStatuses ? { responseCallback: http.expectedStatuses(...(step.expect || [200])) } : {}),
  });
  const data = json(res);
  let ok = (step.expect || [200]).includes(res.status);
  if (step.shape === 'array') ok = ok && Array.isArray(data);
  if (step.shape === 'object') ok = ok && !!data && typeof data === 'object' && !Array.isArray(data);
  for (const key of step.required || []) ok = ok && get(data, key) !== undefined && get(data, key) !== null;
  for (const [key, expected] of Object.entries(step.equals || {})) ok = ok && get(data, key) === expected;
  if (step.contentEquals !== undefined) ok = ok && res.body === render(step.contentEquals, context);
  latency.add(res.timings.duration, { ...tags, success: ok ? 'true' : 'false', status: String(res.status),
    error: res.error_code ? String(res.error_code) : ok ? '' : 'status_or_body', kind: step.contractOnly ? 'contract' : 'business' });
  if (ok) for (const [name, path] of Object.entries(step.capture || {})) context.vars[name] = get(data, path);
  if (ok && step.tokenFrom) token = get(data, step.tokenFrom);
  if (ok && context.vars.checkoutPath) context.vars.checkoutToken = context.vars.checkoutPath.split('#token=')[1];
  if (step.pauseAfter) sleep(step.pauseAfter);
  return { ok, data };
}
function doAuth(user, context, web = false) {
  let result;
  if (user.role === 'admin' || web) {
    result = call({ method: 'GET', path: '/api/auth/csrf', required: ['csrfToken'], capture: { csrf: 'csrfToken' } }, user, 'Authentication', context);
    if (!result.ok) return false;
    result = call({ method: 'POST', path: '/api/auth/callback/credentials', expect: [200, 302],
      form: { csrfToken: '{{vars.csrf}}', email: user.email, password: user.password, json: 'true', callbackUrl: cfg.baseUrl } }, user, 'Authentication', context);
    if (!result.ok) return false;
    result = call({ method: 'GET', path: '/api/auth/session', required: ['user.id'], equals: { 'user.active': true } }, user, 'Authentication', context);
  } else {
    result = call({ method: 'POST', path: user.role === 'resident' ? '/api/mobile/login' : '/api/mobile/staff-login',
      body: user.role === 'resident' ? { phone: user.phone, password: user.password } : { code: user.code, password: user.password },
      required: ['token'] }, user, 'Authentication', context);
    if (result.ok) token = result.data.token;
  }
  if (result.ok && !web && !maintenancePhase) sessions.add(1, { role: user.role, phase: phase() });
  return result.ok;
}

function authenticate(user, context, web = false) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (doAuth(user, context, web)) return true;
    sleep(1 + Math.random());
  }
  return false;
}

export default function () {
  const user = users[exec.vu.idInTest - 1];
  if (!user) exec.test.abort('VU identity missing; use a single load-generator process');
  const context = { account: user, vars: {}, runId: cfg.runId,
    staffId: staffIDs.length ? staffIDs[(exec.vu.idInTest + cycle) % staffIDs.length] : undefined,
    unique: `${cfg.runId}-${__VU}-${cycle++}`, today: new Date().toISOString(),
    tomorrow: new Date(Date.now() + 86400000).toISOString() };
  if (!signedIn) {
    clock.add(exec.scenario.startTime / 1000);
    if (!authenticate(user, context)) {
      sleep(cfg.thinkMin || 2);
      return;
    }
    signedIn = true;
  }
  const choices = cfg.journeys[user.role].filter(j => (!j.once || !onceDone.has(j.feature)) &&
    (!j.leaderOnly || exec.vu.idInTest - 1 === users.findIndex(u => u.role === user.role)));
  if (!choices.length) { sleep(1); return; }
  // Cover role-appropriate journeys before switching to the weighted traffic mix.
  const unvisited = choices.filter(j => !visited.has(j.feature));
  let chosen;
  if (unvisited.length) {
    chosen = unvisited[(exec.vu.idInTest - 1) % unvisited.length];
  } else {
    let pick = Math.random() * choices.reduce((s, j) => s + j.weight, 0);
    chosen = choices.find(j => (pick -= j.weight) <= 0) || choices[choices.length - 1];
  }
  visited.add(chosen.feature);
  const start = Date.now();
  if (chosen.once) onceDone.add(chosen.feature);
  let ok = true;
  try {
    if (chosen.webAuth && !webSignedIn) {
      if (!authenticate(user, context, true)) throw new Error('Web staff authentication failed');
      webSignedIn = true;
    }
    for (const step of chosen.steps) {
      if (step.when && !get(context, step.when)) {
        skipped.add(1, { role: user.role, feature: chosen.feature, endpoint: endpoint(step.path), method: step.method || 'GET' });
        continue;
      }
      if (!call(step, user, chosen.feature, context).ok) { ok = false; break; }
      sleep(cfg.thinkMin + Math.random() * (cfg.thinkMax - cfg.thinkMin));
    }
  } catch (_) {
    ok = false;
    scriptErrors.add(1, { role: user.role, feature: chosen.feature, phase: phase() });
  }
  if (!ok) sleep(Math.max(.1, cfg.thinkMin) + Math.random() * (cfg.thinkMax - cfg.thinkMin));
  journeys.add(Date.now() - start, { role: user.role, feature: chosen.feature, success: String(ok), phase: phase() });
}

// Runs after all concurrent VUs stop. Never mixes database restore with load.
export function teardown() {
  if (!(cfg.maintenance || []).length) return;
  maintenancePhase = true;
  token = '';
  const user = users.find(u => u.role === 'admin');
  if (!user) return;
  const context = { account: user, vars: {}, runId: cfg.runId, unique: `${cfg.runId}-maintenance` };
  if (!authenticate(user, context)) { scriptErrors.add(1, { role: 'admin', feature: 'Maintenance Authentication', phase: phase() }); return; }
  for (const j of cfg.maintenance) {
    context.vars = {};
    try {
      for (const s of j.steps) if (!call(s, user, j.feature, context).ok) break;
    } catch (_) { scriptErrors.add(1, { role: 'admin', feature: j.feature, phase: phase() }); }
  }
}
