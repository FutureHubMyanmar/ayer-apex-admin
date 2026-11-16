"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// apps/api/src/shared/db.ts
var import_client, globalForPrisma, prisma;
var init_db = __esm({
  "apps/api/src/shared/db.ts"() {
    "use strict";
    import_client = require("@prisma/client");
    globalForPrisma = globalThis;
    prisma = globalForPrisma.prisma ?? new import_client.PrismaClient();
    if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
  }
});

// src/lib/date-time.ts
function appDayjs(value) {
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    return import_dayjs.default.tz(value, APP_TIME_ZONE);
  }
  return (0, import_dayjs.default)(value).tz(APP_TIME_ZONE);
}
function appISOString(value) {
  return appDayjs(value).format("YYYY-MM-DDTHH:mm:ss.SSSZ");
}
var import_dayjs, import_utc, import_timezone, APP_TIME_ZONE;
var init_date_time = __esm({
  "src/lib/date-time.ts"() {
    "use strict";
    import_dayjs = __toESM(require("dayjs"));
    import_utc = __toESM(require("dayjs/plugin/utc"));
    import_timezone = __toESM(require("dayjs/plugin/timezone"));
    import_dayjs.default.extend(import_utc.default);
    import_dayjs.default.extend(import_timezone.default);
    APP_TIME_ZONE = "Asia/Yangon";
  }
});

// apps/api/src/shared/codes.ts
async function nextCode(tx, prefix, pad = 3) {
  const key = prefix.replace("{YEAR}", appDayjs().format("YYYY"));
  const counter = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } }
  });
  return `${key}-${String(counter.value).padStart(pad, "0")}`;
}
var PAYMENT_CODE_PREFIX;
var init_codes = __esm({
  "apps/api/src/shared/codes.ts"() {
    "use strict";
    init_date_time();
    PAYMENT_CODE_PREFIX = "PAY-{YEAR}";
  }
});

// apps/api/src/shared/access-log.ts
async function writeAccessLog(userName, action, ipAddress, status = "Success") {
  try {
    await prisma.$transaction(async (tx) => {
      const code = await nextCode(tx, "LOG");
      await tx.accessLog.create({ data: { code, userName, action, ipAddress, status } });
    });
  } catch (err) {
    console.error("access log failed", err);
  }
}
var init_access_log = __esm({
  "apps/api/src/shared/access-log.ts"() {
    "use strict";
    init_db();
    init_codes();
  }
});

// src/lib/service-permissions.ts
function rolePermissions(value) {
  return Array.isArray(value) ? value.filter((p) => typeof p === "string") : [];
}
function canReadServices(session) {
  return session?.user.active === true && session.user.permissions?.includes("maintenance") === true;
}
function canManageServices(session) {
  return canReadServices(session) && ["Super Admin", "Admin", "Manager"].includes(session?.user.role ?? "");
}
var init_service_permissions = __esm({
  "src/lib/service-permissions.ts"() {
    "use strict";
  }
});

// apps/api/src/modules/core/services/auth-options.ts
var import_credentials, import_bcryptjs, authOptions;
var init_auth_options = __esm({
  "apps/api/src/modules/core/services/auth-options.ts"() {
    "use strict";
    import_credentials = __toESM(require("next-auth/providers/credentials"));
    import_bcryptjs = require("bcryptjs");
    init_db();
    init_access_log();
    init_service_permissions();
    authOptions = {
      providers: [
        (0, import_credentials.default)({
          name: "Credentials",
          credentials: {
            email: { label: "Email", type: "email" },
            password: { label: "Password", type: "password" }
          },
          async authorize(credentials, req) {
            const email = credentials?.email?.trim().toLowerCase();
            const password = credentials?.password;
            if (!email || !password) return null;
            const ip = req?.headers?.["x-forwarded-for"]?.split(",")[0] ?? null;
            const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
            const valid = user && user.status === "Active" && user.role?.status === "Active" && await (0, import_bcryptjs.compare)(password, user.password);
            if (!user || !valid) {
              await writeAccessLog(user?.name ?? email, "Failed Login", ip, "Failed");
              return null;
            }
            await prisma.user.update({ where: { id: user.id }, data: { lastLogin: /* @__PURE__ */ new Date() } });
            await writeAccessLog(user.name, "Logged In", ip, "Success");
            return { id: user.id, email: user.email, name: user.name, role: user.role?.name ?? "Staff" };
          }
        })
      ],
      session: {
        strategy: "jwt"
      },
      pages: {
        signIn: "/login"
      },
      callbacks: {
        async jwt({ token, user }) {
          if (user) {
            token.id = user.id;
            token.role = user.role;
          }
          return token;
        },
        async session({ session, token }) {
          if (session.user) {
            const current = await prisma.user.findUnique({ where: { id: token.id }, include: { role: true } });
            session.user.id = token.id;
            session.user.active = current?.status === "Active" && current.role?.status === "Active";
            session.user.role = session.user.active ? current?.role?.name : void 0;
            session.user.permissions = session.user.active ? rolePermissions(current?.role?.permissions) : [];
          }
          return session;
        }
      }
    };
  }
});

// apps/api/src/shared/api-context.ts
function withApiRequest(request, work, resources) {
  return context.run({ request, resources }, work);
}
var import_node_async_hooks, context, getApiContext;
var init_api_context = __esm({
  "apps/api/src/shared/api-context.ts"() {
    "use strict";
    import_node_async_hooks = require("node:async_hooks");
    context = new import_node_async_hooks.AsyncLocalStorage();
    getApiContext = () => context.getStore();
  }
});

// apps/api/src/shared/request-session.ts
async function sessionFromRequest(request, lookup = (id) => prisma.user.findUnique({ where: { id }, include: { role: true } })) {
  const cookies = /* @__PURE__ */ Object.create(null);
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      return null;
    }
  }
  const token = await (0, import_jwt.getToken)({ req: { headers: request.headers, cookies } });
  if (!token || typeof token.id !== "string") return null;
  const current = await lookup(token.id);
  if (current?.status !== "Active" || current.role?.status !== "Active") return null;
  return {
    user: {
      id: current.id,
      name: current.name,
      email: current.email,
      active: true,
      role: current.role.name,
      permissions: rolePermissions(current.role.permissions)
    },
    expires: appISOString(new Date(Number(token.exp) * 1e3))
  };
}
var import_jwt;
var init_request_session = __esm({
  "apps/api/src/shared/request-session.ts"() {
    "use strict";
    import_jwt = require("next-auth/jwt");
    init_db();
    init_service_permissions();
    init_date_time();
  }
});

// apps/api/src/shared/session.ts
async function requireSession(roles) {
  const context2 = getApiContext();
  const session = context2 ? await (context2.session ??= sessionFromRequest(context2.request)) : await (0, import_next.getServerSession)(authOptions);
  if (!session?.user || !session.user.active) throw new HttpError(401, "Unauthorized");
  if (roles && !roles.includes(session.user.role ?? "")) {
    throw new HttpError(403, "You do not have permission to perform this action");
  }
  return session;
}
function clientIp(req) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
}
function handle(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return import_server.NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
      }
      if (err?.name === "ZodError") {
        return import_server.NextResponse.json({ error: "Validation failed", details: err.flatten() }, { status: 400 });
      }
      if (err?.code === "P2002") {
        const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "value";
        return import_server.NextResponse.json({ error: `A record with this ${target} already exists` }, { status: 409 });
      }
      if (err?.code === "P2025") {
        return import_server.NextResponse.json({ error: "Record not found" }, { status: 404 });
      }
      if (err?.code === "P2003") {
        return import_server.NextResponse.json({ error: "This record is still referenced by other records" }, { status: 409 });
      }
      console.error(err);
      return import_server.NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}
var import_next, import_server, ADMIN_ROLES, MANAGER_ROLES, HttpError;
var init_session = __esm({
  "apps/api/src/shared/session.ts"() {
    "use strict";
    import_next = require("next-auth/next");
    import_server = require("next/server");
    init_auth_options();
    init_api_context();
    init_request_session();
    ADMIN_ROLES = ["Super Admin", "Admin"];
    MANAGER_ROLES = [...ADMIN_ROLES, "Manager"];
    HttpError = class extends Error {
      constructor(status, message, details) {
        super(message);
        this.status = status;
        this.details = details;
      }
    };
  }
});

// apps/api/src/shared/format.ts
function money(v, ctx) {
  const n = num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return ctx.position === "after" ? `${n} ${ctx.symbol}` : `${ctx.symbol}${n}`;
}
function toRaw(record) {
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    if (v instanceof Date) out[k] = appISOString(v);
    else if (v instanceof import_client2.Prisma.Decimal) out[k] = v.toNumber();
    else if (Array.isArray(v)) out[k] = v.map((x) => x && typeof x === "object" ? toRaw(x) : x);
    else if (v && typeof v === "object" && !(v instanceof Uint8Array)) continue;
    else out[k] = v;
  }
  return out;
}
var import_client2, num, d;
var init_format = __esm({
  "apps/api/src/shared/format.ts"() {
    "use strict";
    import_client2 = require("@prisma/client");
    init_date_time();
    num = (v) => v == null ? 0 : Number(v);
    d = (v) => v ? appDayjs(v).format("YYYY-MM-DD") : "-";
  }
});

// apps/api/src/shared/resource-registry.ts
function currentResources() {
  return getApiContext()?.resources ?? legacyResources;
}
var legacyResources;
var init_resource_registry = __esm({
  "apps/api/src/shared/resource-registry.ts"() {
    "use strict";
    init_api_context();
    legacyResources = {};
  }
});

// apps/api/src/shared/crud.ts
function getResource(name) {
  const def = currentResources()[name];
  if (!def) throw new HttpError(404, `Unknown resource "${name}"`);
  return def;
}
function assertCan(def, session, op) {
  const role = session.user.role ?? "";
  if (def.permission && (!session.user.active || !session.user.permissions?.includes(def.permission))) throw new HttpError(403, "You do not have permission to access this resource");
  if (op === "read") {
    if (def.readRoles && !def.readRoles.includes(role)) throw new HttpError(403, "You do not have permission to read this resource");
    return;
  }
  if (op === "write" && def.readOnly) throw new HttpError(405, "This resource is read-only");
  const allowed = op === "delete" ? def.deleteRoles ?? MANAGER_ROLES : def.writeRoles;
  if (allowed && !allowed.includes(role)) throw new HttpError(403, "You do not have permission to perform this action");
}
async function getFormatCtx() {
  const setting = await prisma.setting.findUnique({ where: { key: "currency-tax" } });
  const v = setting?.value ?? {};
  return { symbol: v.currencySymbol || "$", position: v.symbolPosition === "after" ? "after" : "before" };
}
function serializeRow(def, record, ctx) {
  const raw = toRaw(record);
  for (const k of def.hidden ?? []) delete raw[k];
  return { id: record.id, ...def.serialize(record, ctx), _raw: raw };
}
function filterFromParams(def, params) {
  const allowed = /* @__PURE__ */ new Set([...Object.keys(def.schema.shape), "status", "code"]);
  const where = {};
  params.forEach((value, key) => {
    if (allowed.has(key) && value !== "") where[key] = value;
  });
  return where;
}
async function listRecords(def, params, session) {
  if (def.permission) {
    if (!session) throw new HttpError(401, "Unauthorized");
    assertCan(def, session, "read");
  }
  const records = await delegate(prisma, def).findMany({
    where: { ...filterFromParams(def, params), ...def.where, ...session && def.whereForSession?.(session) },
    include: session && def.includeForSession ? def.includeForSession(session) : def.include,
    orderBy: def.orderBy ?? { createdAt: "desc" },
    take: Math.min(Number(params.get("take")) || 5e3, 5e3)
  });
  if (params.get("options")) {
    return records.map((r) => ({ value: r.id, label: def.label(r) }));
  }
  const ctx = await getFormatCtx();
  return records.map((r) => serializeRow(def, r, ctx));
}
async function getRecord(def, id, session) {
  if (def.permission) {
    if (!session) throw new HttpError(401, "Unauthorized");
    assertCan(def, session, "read");
  }
  const record = await delegate(prisma, def).findFirst({ where: { id, ...def.where, ...session && def.whereForSession?.(session) }, include: session && def.includeForSession ? def.includeForSession(session) : def.include });
  if (!record) throw new HttpError(404, "Record not found");
  return serializeRow(def, record, await getFormatCtx());
}
async function createRecord(def, body4, session) {
  assertCan(def, session, "write");
  const input = def.schema.parse(body4);
  if (def.stampUser) input[def.stampUser] = session.user.name ?? "System";
  const id = await prisma.$transaction(async (tx) => {
    const data = { ...def.toData ? await def.toData(input, tx) : input, ...def.defaults };
    if (!def.manualCode) data.code = await nextCode(tx, def.prefix);
    const created = await delegate(tx, def).create({ data });
    await def.afterWrite?.(tx, created, null);
    return created.id;
  });
  return getRecord(def, id, session);
}
async function updateRecord(def, id, body4, session) {
  assertCan(def, session, "write");
  const input = def.schema.partial().parse(body4);
  await prisma.$transaction(async (tx) => {
    const before = await delegate(tx, def).findFirst({ where: { id, ...def.where, ...def.whereForSession?.(session) } });
    if (!before) throw new HttpError(404, "Record not found");
    const data = def.toData ? await def.toData(input, tx, before) : input;
    const updated = await delegate(tx, def).update({ where: { id }, data });
    await def.afterWrite?.(tx, updated, before);
  });
  return getRecord(def, id, session);
}
async function deleteRecord(def, id, session) {
  assertCan(def, session, "delete");
  return prisma.$transaction(async (tx) => {
    const before = await delegate(tx, def).findFirst({ where: { id, ...def.where, ...def.whereForSession?.(session) } });
    if (!before) throw new HttpError(404, "Record not found");
    await delegate(tx, def).delete({ where: { id } });
    await def.afterWrite?.(tx, null, before);
    return before;
  });
}
var delegate;
var init_crud = __esm({
  "apps/api/src/shared/crud.ts"() {
    "use strict";
    init_db();
    init_codes();
    init_format();
    init_session();
    init_resource_registry();
    delegate = (client, def) => client[def.model];
  }
});

// apps/api/src/shared/routes/resources/[resource]/route.ts
var route_exports = {};
__export(route_exports, {
  GET: () => GET,
  POST: () => POST,
  dynamic: () => dynamic
});
var import_server2, dynamic, GET, POST;
var init_route = __esm({
  "apps/api/src/shared/routes/resources/[resource]/route.ts"() {
    "use strict";
    import_server2 = require("next/server");
    init_session();
    init_crud();
    init_access_log();
    dynamic = "force-dynamic";
    GET = handle(async (req, { params }) => {
      const session = await requireSession();
      const def = getResource(params.resource);
      return import_server2.NextResponse.json(await listRecords(def, new URL(req.url).searchParams, session));
    });
    POST = handle(async (req, { params }) => {
      const session = await requireSession();
      const def = getResource(params.resource);
      const row = await createRecord(def, await req.json(), session);
      await writeAccessLog(session.user.name ?? "Unknown", `Created ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
      return import_server2.NextResponse.json(row, { status: 201 });
    });
  }
});

// apps/api/src/shared/routes/resources/[resource]/[id]/route.ts
var route_exports2 = {};
__export(route_exports2, {
  DELETE: () => DELETE,
  GET: () => GET2,
  PATCH: () => PATCH,
  PUT: () => PUT,
  dynamic: () => dynamic2
});
var import_server3, dynamic2, GET2, PATCH, PUT, DELETE;
var init_route2 = __esm({
  "apps/api/src/shared/routes/resources/[resource]/[id]/route.ts"() {
    "use strict";
    import_server3 = require("next/server");
    init_session();
    init_crud();
    init_access_log();
    dynamic2 = "force-dynamic";
    GET2 = handle(async (_req, { params }) => {
      const session = await requireSession();
      return import_server3.NextResponse.json(await getRecord(getResource(params.resource), params.id, session));
    });
    PATCH = handle(async (req, { params }) => {
      const session = await requireSession();
      const row = await updateRecord(getResource(params.resource), params.id, await req.json(), session);
      await writeAccessLog(session.user.name ?? "Unknown", `Updated ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
      return import_server3.NextResponse.json(row);
    });
    PUT = PATCH;
    DELETE = handle(async (req, { params }) => {
      const session = await requireSession();
      const removed = await deleteRecord(getResource(params.resource), params.id, session);
      await writeAccessLog(session.user.name ?? "Unknown", `Deleted ${params.resource} ${removed.code ?? ""}`.trim(), clientIp(req));
      return import_server3.NextResponse.json({ ok: true });
    });
  }
});

// apps/api/src/modules/finance/routes/billing/generate-invoices/route.ts
var route_exports3 = {};
__export(route_exports3, {
  POST: () => POST2,
  dynamic: () => dynamic3
});
var import_server4, import_zod, dynamic3, body, POST2;
var init_route3 = __esm({
  "apps/api/src/modules/finance/routes/billing/generate-invoices/route.ts"() {
    "use strict";
    import_server4 = require("next/server");
    init_date_time();
    import_zod = require("zod");
    init_db();
    init_codes();
    init_format();
    init_session();
    init_access_log();
    dynamic3 = "force-dynamic";
    body = import_zod.z.object({ month: import_zod.z.string().regex(/^\d{4}-\d{2}$/).optional() });
    POST2 = handle(async (req) => {
      const session = await requireSession(MANAGER_ROLES);
      const { month } = body.parse(await req.json().catch(() => ({})));
      const start = month ? appDayjs(`${month}-01`) : appDayjs().startOf("month");
      const label = start.format("MMMM YYYY");
      const note = `Monthly fee ${label}`;
      const units = await prisma.unit.findMany({
        where: { status: "Occupied", monthlyFee: { gt: 0 } },
        include: { residents: { where: { status: "Active" }, orderBy: { moveInDate: "asc" }, take: 1 } },
        orderBy: { unitNumber: "asc" }
      });
      const existing = new Set(
        (await prisma.invoice.findMany({ where: { note, status: { not: "Cancelled" } }, select: { unitId: true } })).map((i) => i.unitId)
      );
      const created = [];
      for (const unit of units) {
        if (existing.has(unit.id)) continue;
        const invoice = await prisma.$transaction(
          async (tx) => tx.invoice.create({
            data: {
              code: await nextCode(tx, "INV-{YEAR}"),
              unitId: unit.id,
              residentId: unit.residents[0]?.id ?? null,
              issueDate: /* @__PURE__ */ new Date(),
              dueDate: start.date(15).toDate(),
              amount: num(unit.monthlyFee),
              status: "Unpaid",
              note,
              items: { create: [{ description: `Monthly Maintenance Fee - ${unit.unitNumber} (${label})`, quantity: 1, unitPrice: num(unit.monthlyFee) }] }
            }
          })
        );
        created.push(invoice.code);
      }
      await writeAccessLog(session.user.name ?? "Unknown", `Generated ${created.length} invoices for ${label}`, clientIp(req));
      return import_server4.NextResponse.json({ month: label, created: created.length, skipped: units.length - created.length, codes: created });
    });
  }
});

// apps/api/src/modules/core/services/mobile-auth.ts
function readToken(token) {
  const [body4, mac] = token.split(".");
  if (!body4 || !mac) return null;
  const expected = sign(body4);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !(0, import_node_crypto.timingSafeEqual)(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body4, "base64url").toString());
    return payload.exp > Date.now() / 1e3 ? payload : null;
  } catch {
    return null;
  }
}
async function requireResident(req) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const payload = token ? readToken(token) : null;
  if (!payload || payload.kind && payload.kind !== "resident") throw new HttpError(401, "Please sign in again");
  const resident = await prisma.resident.findUnique({ where: { id: payload.sub }, include: residentInclude });
  if (!resident?.appPassword || resident.status !== "Active" || fingerprint(resident.appPassword) !== payload.pv) {
    throw new HttpError(401, "Please sign in again");
  }
  return resident;
}
function requireUnit(resident) {
  if (!resident.unitId) throw new HttpError(400, "Your account is not linked to a unit yet. Please contact the management office.");
  return resident.unitId;
}
var import_node_crypto, TTL_SECONDS, secret, sign, fingerprint, normalizePhone, residentInclude;
var init_mobile_auth = __esm({
  "apps/api/src/modules/core/services/mobile-auth.ts"() {
    "use strict";
    import_node_crypto = require("node:crypto");
    init_db();
    init_session();
    init_service_permissions();
    TTL_SECONDS = 60 * 60 * 24 * 30;
    secret = () => {
      const s = process.env.NEXTAUTH_SECRET;
      if (!s) throw new Error("NEXTAUTH_SECRET is not set");
      return s;
    };
    sign = (data) => (0, import_node_crypto.createHmac)("sha256", secret()).update(data).digest();
    fingerprint = (passwordHash) => (0, import_node_crypto.createHash)("sha256").update(passwordHash).digest("base64url").slice(0, 16);
    normalizePhone = (v) => {
      const digits = v.replace(/\D/g, "");
      return digits.startsWith("959") ? `0${digits.slice(2)}` : digits;
    };
    residentInclude = { unit: { include: { floor: true, building: true } }, residentType: true };
  }
});

// apps/api/src/shared/zod.ts
var import_zod2, empty, str, optStr, ref, date, optDate, money2, optMoney, int, optInt, optNum, bool;
var init_zod = __esm({
  "apps/api/src/shared/zod.ts"() {
    "use strict";
    import_zod2 = require("zod");
    init_date_time();
    empty = import_zod2.z.union([import_zod2.z.literal(""), import_zod2.z.null(), import_zod2.z.undefined()]);
    str = import_zod2.z.string().trim().min(1, "Required");
    optStr = import_zod2.z.string().trim().nullish().transform((v) => v ? v : null);
    ref = optStr;
    date = import_zod2.z.preprocess((v) => {
      if (typeof v === "string" && v.trim()) {
        try {
          return appDayjs(v).toDate();
        } catch {
          return v;
        }
      }
      return v;
    }, import_zod2.z.coerce.date());
    optDate = import_zod2.z.union([empty, date]).transform((v) => v instanceof Date ? v : null);
    money2 = import_zod2.z.coerce.number().min(0, "Must be 0 or more");
    optMoney = import_zod2.z.union([empty, import_zod2.z.coerce.number().min(0)]).transform((v) => typeof v === "number" ? v : null);
    int = import_zod2.z.coerce.number().int();
    optInt = import_zod2.z.union([empty, import_zod2.z.coerce.number().int()]).transform((v) => typeof v === "number" ? v : null);
    optNum = import_zod2.z.union([empty, import_zod2.z.coerce.number()]).transform((v) => typeof v === "number" ? v : null);
    bool = import_zod2.z.coerce.boolean();
  }
});

// apps/api/src/modules/finance/resources/billing.ts
async function syncInvoiceStatus(tx, invoiceId) {
  if (!invoiceId) return;
  const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice || invoice.status === "Cancelled") return;
  const paid = await tx.payment.aggregate({ where: { invoiceId, status: "Completed" }, _sum: { amount: true } });
  const status = num(paid._sum.amount) >= num(invoice.amount) && num(invoice.amount) > 0 ? "Paid" : "Unpaid";
  if (status !== invoice.status) await tx.invoice.update({ where: { id: invoiceId }, data: { status } });
}
async function syncBillStatus(tx, model, id) {
  if (!id) return;
  const bill = await tx[model].findUnique({ where: { id } });
  if (!bill || bill.status === "Cancelled") return;
  const paid = await tx.payment.aggregate({ where: { [`${model}Id`]: id, status: "Completed" }, _sum: { amount: true } });
  const status = num(paid._sum.amount) >= num(bill.amount) && num(bill.amount) > 0 ? "Paid" : "Unpaid";
  if (status !== bill.status) await tx[model].update({ where: { id }, data: { status } });
}
var import_zod3, invoiceItem, effectiveStatus, billingResources;
var init_billing = __esm({
  "apps/api/src/modules/finance/resources/billing.ts"() {
    "use strict";
    import_zod3 = require("zod");
    init_date_time();
    init_zod();
    init_format();
    init_codes();
    invoiceItem = import_zod3.z.object({
      description: str,
      quantity: int.min(1).default(1),
      unitPrice: money2
    });
    effectiveStatus = (status, dueDate) => status === "Unpaid" && dueDate && appDayjs(dueDate).isBefore(appDayjs(), "day") ? "Overdue" : status;
    billingResources = {
      invoices: {
        model: "invoice",
        prefix: "INV-{YEAR}",
        schema: import_zod3.z.object({
          unitId: ref,
          residentId: ref,
          issueDate: date.default(() => /* @__PURE__ */ new Date()),
          dueDate: date,
          status: str.default("Unpaid"),
          note: optStr,
          items: import_zod3.z.array(invoiceItem).min(1, "Add at least one line item")
        }),
        include: {
          unit: { include: { residents: { where: { status: "Active" }, take: 1 } } },
          resident: true,
          items: true,
          payments: { where: { status: "Completed" } }
        },
        orderBy: { issueDate: "desc" },
        label: (r) => `${r.code}${r.unit ? ` (${r.unit.unitNumber})` : ""}`,
        toData: async (input, tx, existing) => {
          const { items, ...rest } = input;
          if (!items) return rest;
          if (rest.unitId && !rest.residentId) {
            const resident = await tx.resident.findFirst({ where: { unitId: rest.unitId, status: "Active" } });
            if (resident) rest.residentId = resident.id;
          }
          const amount = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
          return { ...rest, amount, items: existing ? { deleteMany: {}, create: items } : { create: items } };
        },
        serialize: (r, ctx) => {
          const paid = (r.payments ?? []).reduce((s, p) => s + num(p.amount), 0);
          return {
            code: r.code,
            unit: r.unit?.unitNumber ?? "-",
            resident: r.resident?.name ?? r.unit?.residents?.[0]?.name ?? "-",
            amount: money(r.amount, ctx),
            paid: money(paid, ctx),
            balance: money(Math.max(num(r.amount) - paid, 0), ctx),
            date: d(r.issueDate),
            dueDate: d(r.dueDate),
            note: r.note ?? "",
            status: effectiveStatus(r.status, r.dueDate),
            items: (r.items ?? []).map((i) => ({
              desc: i.description,
              qty: i.quantity,
              price: money(i.unitPrice, ctx),
              total: money(num(i.unitPrice) * i.quantity, ctx)
            }))
          };
        }
      },
      "maintenance-fees": {
        model: "maintenanceFee",
        prefix: "MF-{YEAR}",
        schema: import_zod3.z.object({ unitId: ref, amount: money2, month: str, dueDate: date, status: str.default("Unpaid") }),
        include: { unit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
        orderBy: { dueDate: "desc" },
        label: (r) => r.code,
        serialize: (r, ctx) => ({
          code: r.code,
          unit: r.unit?.unitNumber ?? "-",
          resident: r.unit?.residents?.[0]?.name ?? "-",
          amount: money(r.amount, ctx),
          month: r.month,
          date: d(r.createdAt),
          dueDate: d(r.dueDate),
          status: effectiveStatus(r.status, r.dueDate),
          items: [{ desc: `Maintenance fee - ${r.month}`, qty: 1, price: money(r.amount, ctx), total: money(r.amount, ctx) }]
        })
      },
      "utility-bills": {
        model: "utilityBill",
        prefix: "UTL",
        schema: import_zod3.z.object({
          typeId: ref,
          unitId: ref,
          reading: optNum,
          amount: money2,
          month: str,
          dueDate: date,
          status: str.default("Unpaid")
        }),
        include: { type: true, unit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
        orderBy: { dueDate: "desc" },
        label: (r) => r.code,
        toData: async (input, tx) => {
          if (input.typeId && input.reading != null && !input.amount) {
            const type = await tx.utilityBillType.findUnique({ where: { id: input.typeId } });
            if (type) input.amount = num(type.rate) * input.reading;
          }
          return input;
        },
        serialize: (r, ctx) => ({
          code: r.code,
          type: r.type?.name ?? "-",
          unit: r.unit?.unitNumber ?? "-",
          resident: r.unit?.residents?.[0]?.name ?? "-",
          reading: r.reading != null ? `${r.reading} ${r.type?.unit ?? ""}`.trim() : "-",
          amount: money(r.amount, ctx),
          month: r.month,
          dueDate: d(r.dueDate),
          status: effectiveStatus(r.status, r.dueDate)
        })
      },
      "late-fees": {
        model: "lateFee",
        prefix: "LF",
        schema: import_zod3.z.object({ invoiceId: ref, amount: money2, daysLate: int.min(0).optional(), status: str.default("Unpaid") }),
        include: { invoice: { include: { unit: true, resident: true } } },
        orderBy: { createdAt: "desc" },
        label: (r) => r.code,
        toData: async (input, tx) => {
          if (input.invoiceId && input.daysLate == null) {
            const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
            if (invoice) input.daysLate = Math.max(appDayjs().diff(invoice.dueDate, "day"), 0);
          }
          return input;
        },
        serialize: (r, ctx) => ({
          code: r.code,
          unit: r.invoice?.unit?.unitNumber ?? "-",
          resident: r.invoice?.resident?.name ?? "-",
          amount: money(r.amount, ctx),
          originalInvoice: r.invoice?.code ?? "-",
          daysLate: r.daysLate,
          date: d(r.createdAt),
          status: r.status
        })
      },
      payments: {
        model: "payment",
        prefix: PAYMENT_CODE_PREFIX,
        schema: import_zod3.z.object({
          invoiceId: ref,
          maintenanceFeeId: ref,
          utilityBillId: ref,
          residentId: ref,
          paymentMethodId: ref,
          amount: money2,
          date: date.default(() => /* @__PURE__ */ new Date()),
          reference: optStr,
          note: optStr,
          status: str.default("Completed")
        }),
        include: {
          invoice: { include: { unit: true, resident: true } },
          maintenanceFee: { include: { unit: true } },
          utilityBill: { include: { unit: true, type: true } },
          resident: { include: { unit: true } },
          paymentMethod: true,
          receipt: { select: { id: true, name: true } }
        },
        orderBy: { date: "desc" },
        label: (r) => r.code,
        toData: async (input, tx) => {
          if (input.invoiceId && !input.residentId) {
            const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
            if (invoice?.residentId) input.residentId = invoice.residentId;
          }
          return input;
        },
        serialize: (r, ctx) => ({
          code: r.code,
          invoiceId: r.invoice?.code ?? r.maintenanceFee?.code ?? r.utilityBill?.code ?? "-",
          billType: r.invoice ? "Invoice" : r.maintenanceFee ? `Maintenance fee ${r.maintenanceFee.month}` : r.utilityBill ? `${r.utilityBill.type?.name ?? "Utility"} ${r.utilityBill.month}` : "-",
          resident: r.resident?.name ?? r.invoice?.resident?.name ?? "-",
          unit: r.invoice?.unit?.unitNumber ?? r.maintenanceFee?.unit?.unitNumber ?? r.utilityBill?.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
          note: r.note ?? "",
          receiptUrl: r.receipt ? `/api/files/${r.receipt.id}` : null,
          fromApp: (r.note ?? "").includes("mobile app"),
          amount: money(r.amount, ctx),
          method: r.paymentMethod?.name ?? "-",
          reference: r.reference ?? "-",
          date: d(r.date),
          status: r.status
        }),
        afterWrite: async (tx, record, before) => {
          await syncInvoiceStatus(tx, record?.invoiceId);
          if (before?.invoiceId && before.invoiceId !== record?.invoiceId) await syncInvoiceStatus(tx, before.invoiceId);
          await syncBillStatus(tx, "maintenanceFee", record?.maintenanceFeeId);
          if (before?.maintenanceFeeId && before.maintenanceFeeId !== record?.maintenanceFeeId) await syncBillStatus(tx, "maintenanceFee", before.maintenanceFeeId);
          await syncBillStatus(tx, "utilityBill", record?.utilityBillId);
          if (before?.utilityBillId && before.utilityBillId !== record?.utilityBillId) await syncBillStatus(tx, "utilityBill", before.utilityBillId);
        }
      },
      refunds: {
        model: "refund",
        prefix: "REF",
        schema: import_zod3.z.object({ unitId: ref, residentId: ref, amount: money2, reason: str, date: date.default(() => /* @__PURE__ */ new Date()), status: str.default("Pending") }),
        include: { unit: true, resident: true },
        orderBy: { date: "desc" },
        label: (r) => r.code,
        serialize: (r, ctx) => ({
          code: r.code,
          unit: r.unit?.unitNumber ?? "-",
          resident: r.resident?.name ?? "-",
          amount: money(r.amount, ctx),
          reason: r.reason,
          date: d(r.date),
          status: r.status
        })
      },
      expenses: {
        model: "expense",
        prefix: "EXP",
        schema: import_zod3.z.object({
          category: str,
          description: str,
          vendor: optStr,
          amount: money2,
          date: date.default(() => /* @__PURE__ */ new Date()),
          status: str.default("Pending")
        }),
        orderBy: { date: "desc" },
        label: (r) => r.code,
        serialize: (r, ctx) => ({
          code: r.code,
          category: r.category,
          description: r.description,
          vendor: r.vendor ?? "-",
          amount: money(r.amount, ctx),
          date: d(r.date),
          status: r.status
        })
      },
      "financial-reports": {
        model: "financialReport",
        prefix: "REP",
        schema: import_zod3.z.object({
          name: str,
          type: str,
          periodStart: optDate,
          periodEnd: optDate,
          status: str.default("Draft")
        }),
        stampUser: "generatedBy",
        orderBy: { date: "desc" },
        label: (r) => r.name,
        toData: async (input, tx) => {
          if (input.periodStart || input.periodEnd) {
            const range = {
              gte: input.periodStart ?? /* @__PURE__ */ new Date(0),
              lte: input.periodEnd ?? /* @__PURE__ */ new Date()
            };
            const [invoiced, collected, expenses, refunds] = await Promise.all([
              tx.invoice.aggregate({ where: { issueDate: range, status: { not: "Cancelled" } }, _sum: { amount: true } }),
              tx.payment.aggregate({ where: { date: range, status: "Completed" }, _sum: { amount: true } }),
              tx.expense.aggregate({ where: { date: range, status: { not: "Cancelled" } }, _sum: { amount: true } }),
              tx.refund.aggregate({ where: { date: range, status: "Completed" }, _sum: { amount: true } })
            ]);
            input.summary = {
              invoiced: num(invoiced._sum.amount),
              collected: num(collected._sum.amount),
              expenses: num(expenses._sum.amount),
              refunds: num(refunds._sum.amount),
              net: num(collected._sum.amount) - num(expenses._sum.amount) - num(refunds._sum.amount)
            };
          }
          return input;
        },
        serialize: (r, ctx) => ({
          code: r.code,
          name: r.name,
          type: r.type,
          generatedBy: r.generatedBy,
          period: r.periodStart || r.periodEnd ? `${d(r.periodStart)} \u2192 ${d(r.periodEnd)}` : "-",
          date: d(r.date),
          status: r.status,
          summary: r.summary ? Object.fromEntries(Object.entries(r.summary).map(([k, v]) => [k, money(v, ctx)])) : null
        })
      }
    };
  }
});

// apps/api/src/modules/finance/services/demo-payments.ts
function requireDemoPayments() {
  if (!demoPaymentsEnabled()) throw new HttpError(404, "FuturePay demo portal is disabled");
}
async function billOf(tx, unitId, kind, id) {
  const where = { id, unitId };
  const bill = kind === "invoice" ? await tx.invoice.findFirst({ where }) : kind === "maintenance-fee" ? await tx.maintenanceFee.findFirst({ where }) : await tx.utilityBill.findFirst({ where });
  if (!bill) throw new HttpError(404, "Bill not found");
  return bill;
}
async function outstanding(tx, session) {
  const bill = await billOf(tx, session.unitId, session.kind, session.billId);
  if (["Paid", "Cancelled"].includes(bill.status)) throw new HttpError(409, "This bill is already settled");
  const link = linkOf(session.kind, bill.id);
  if (await tx.payment.findFirst({ where: { ...link, status: "Pending" } })) {
    throw new HttpError(409, "A transfer for this bill is waiting for review");
  }
  const paid = await tx.payment.aggregate({ where: { ...link, status: "Completed" }, _sum: { amount: true } });
  const amount = new import_client3.Prisma.Decimal(bill.amount).minus(paid._sum.amount ?? 0);
  if (amount.lte(0)) throw new HttpError(409, "This bill has no outstanding balance");
  return { bill, amount };
}
async function createDemoCheckout(resident, kind, billId) {
  requireDemoPayments();
  const unitId = requireUnit(resident);
  const { amount } = await prisma.$transaction((tx) => outstanding(tx, { unitId, kind, billId }));
  const token = (0, import_node_crypto2.randomBytes)(32).toString("hex");
  const session = await prisma.demoPaymentSession.create({
    data: { residentId: resident.id, unitId, kind, billId, amount, tokenHash: hash(token), expiresAt: new Date(Date.now() + 15 * 6e4) }
  });
  return { sessionId: session.id, checkoutPath: `/payment/demo#token=${token}`, expiresAt: session.expiresAt };
}
async function demoSessionResult(session) {
  const payment2 = session.paymentId ? await prisma.payment.findUnique({ where: { id: session.paymentId } }) : null;
  const bill = await prisma.$transaction((tx) => billOf(tx, session.unitId, session.kind, session.billId));
  return {
    sessionId: session.id,
    status: session.status,
    billStatus: bill.status,
    billCode: bill.code,
    amount: num(session.amount),
    amountText: money(session.amount, await getFormatCtx()),
    transactionId: payment2?.reference ?? null,
    paymentId: payment2?.id ?? null,
    paymentStatus: payment2?.status ?? null,
    expiresAt: session.expiresAt,
    demo: true
  };
}
async function actOnDemoSession(token, action, input = {}) {
  requireDemoPayments();
  const result = await prisma.$transaction(async (tx) => {
    const tokenHash = hash(token);
    await tx.$queryRaw`SELECT id FROM "DemoPaymentSession" WHERE "tokenHash" = ${tokenHash} FOR UPDATE`;
    const session = await tx.demoPaymentSession.findUnique({ where: { tokenHash } });
    if (!session) throw new HttpError(404, "Checkout not found");
    const resident = await tx.resident.findUnique({ where: { id: session.residentId } });
    if (!resident?.appPassword || resident.status !== "Active" || resident.unitId !== session.unitId) {
      throw new HttpError(403, "This checkout is no longer available");
    }
    if (session.status === "Completed") return { session };
    if (session.status === "Cancelled") throw new HttpError(409, "Checkout was cancelled");
    if (session.expiresAt.getTime() <= Date.now()) throw new HttpError(410, "Checkout expired. Please start again from the bill.");
    if (action === "cancel") {
      return { session: await tx.demoPaymentSession.update({ where: { id: session.id }, data: { status: "Cancelled", otpHash: null } }) };
    }
    if (action === "view") return { session };
    if (session.attempts >= 5) throw new HttpError(429, "Too many incorrect codes. Please start a new checkout.");
    if (action === "otp") {
      const phone = normalizePhone(input.phone ?? "");
      if (!/^09\d{7,9}$/.test(phone)) throw new HttpError(400, "Enter a valid Myanmar mobile number (09 or +959)");
      if (session.otpRequestedAt && Date.now() - session.otpRequestedAt.getTime() < 15e3) {
        throw new HttpError(429, "Please wait 15 seconds before requesting another code");
      }
      const otp = String((0, import_node_crypto2.randomInt)(1e5, 1e6));
      const updated2 = await tx.demoPaymentSession.update({ where: { id: session.id }, data: {
        phone,
        status: "OtpSent",
        otpHash: hash(`${token}:${otp}`),
        otpExpiresAt: new Date(Date.now() + 3 * 6e4),
        otpRequestedAt: /* @__PURE__ */ new Date()
      } });
      return { session: updated2, demoOtp: otp };
    }
    if (!session.otpHash || !session.otpExpiresAt || session.otpExpiresAt.getTime() <= Date.now()) {
      throw new HttpError(400, "Request a new code; your code has expired or was not requested");
    }
    if (hash(`${token}:${input.otp ?? ""}`) !== session.otpHash) {
      await tx.demoPaymentSession.update({ where: { id: session.id }, data: { attempts: { increment: 1 } } });
      return { session, error: "Incorrect code. Please try again." };
    }
    const table = session.kind === "invoice" ? import_client3.Prisma.sql`"Invoice"` : session.kind === "maintenance-fee" ? import_client3.Prisma.sql`"MaintenanceFee"` : import_client3.Prisma.sql`"UtilityBill"`;
    await tx.$queryRaw(import_client3.Prisma.sql`SELECT id FROM ${table} WHERE id = ${session.billId} FOR UPDATE`);
    const { amount } = await outstanding(tx, session);
    if (!amount.equals(session.amount)) throw new HttpError(409, "The bill amount changed. Please start a new checkout.");
    const method = await tx.paymentMethod.upsert({
      where: { code: "DEMO-PORTAL" },
      create: { code: "DEMO-PORTAL", name: "FuturePay (Demo)", type: "Demo", status: "Active" },
      update: { name: "FuturePay (Demo)" }
    });
    const payment2 = await tx.payment.create({ data: {
      code: await nextCode(tx, PAYMENT_CODE_PREFIX),
      ...linkOf(session.kind, session.billId),
      residentId: session.residentId,
      paymentMethodId: method.id,
      amount,
      reference: `DEMO-${(0, import_node_crypto2.randomUUID)().toUpperCase()}`,
      status: "Completed",
      note: "DEMO: simulated payment from mobile app. No money moved."
    } });
    await billingResources.payments.afterWrite(tx, payment2);
    const updated = await tx.demoPaymentSession.update({ where: { id: session.id }, data: {
      status: "Completed",
      paymentId: payment2.id,
      otpHash: null
    } });
    return { session: updated };
  }, { timeout: 15e3 });
  if ("error" in result) throw new HttpError(400, result.error);
  return { ...await demoSessionResult(result.session), ..."demoOtp" in result ? {
    demoOtp: result.demoOtp,
    otpExpiresAt: result.session.otpExpiresAt ? appISOString(result.session.otpExpiresAt) : void 0
  } : {} };
}
var import_node_crypto2, import_client3, demoPaymentsEnabled, hash, linkOf;
var init_demo_payments = __esm({
  "apps/api/src/modules/finance/services/demo-payments.ts"() {
    "use strict";
    import_node_crypto2 = require("node:crypto");
    init_date_time();
    import_client3 = require("@prisma/client");
    init_db();
    init_codes();
    init_crud();
    init_format();
    init_mobile_auth();
    init_session();
    init_billing();
    demoPaymentsEnabled = () => process.env.DEMO_PAYMENT_PORTAL_ENABLED === "true" || process.env.NODE_ENV !== "production" && process.env.DEMO_PAYMENT_PORTAL_ENABLED !== "false";
    hash = (value) => (0, import_node_crypto2.createHash)("sha256").update(value).digest("hex");
    linkOf = (kind, id) => kind === "invoice" ? { invoiceId: id } : kind === "maintenance-fee" ? { maintenanceFeeId: id } : { utilityBillId: id };
  }
});

// apps/api/src/modules/finance/routes/payment/demo/route.ts
var route_exports4 = {};
__export(route_exports4, {
  POST: () => POST3,
  dynamic: () => dynamic4
});
var import_server5, import_zod5, dynamic4, body2, POST3;
var init_route4 = __esm({
  "apps/api/src/modules/finance/routes/payment/demo/route.ts"() {
    "use strict";
    import_server5 = require("next/server");
    import_zod5 = require("zod");
    init_session();
    init_demo_payments();
    dynamic4 = "force-dynamic";
    body2 = import_zod5.z.object({
      token: import_zod5.z.string().regex(/^[a-f0-9]{64}$/),
      action: import_zod5.z.enum(["view", "otp", "confirm", "cancel"]),
      phone: import_zod5.z.string().max(30).optional(),
      otp: import_zod5.z.string().max(6).optional()
    });
    POST3 = handle(async (req) => {
      const { token, action, ...input } = body2.parse(await req.json());
      return import_server5.NextResponse.json(await actOnDemoSession(token, action, input), { headers: { "Cache-Control": "no-store" } });
    });
  }
});

// apps/api/src/shared/routes/reports/[type]/route.ts
var route_exports5 = {};
__export(route_exports5, {
  GET: () => GET3,
  dynamic: () => dynamic5
});
async function occupancy() {
  const buildings = await prisma.building.findMany({ include: { units: { select: { status: true } } }, orderBy: { name: "asc" } });
  return buildings.map((b) => {
    const total = b.units.length;
    const occupied = b.units.filter((u) => u.status === "Occupied").length;
    const rate = total ? occupied / total : 0;
    return {
      id: b.id,
      code: `OCC-${b.code}`,
      title: `${b.name} Occupancy Status`,
      totalUnits: total,
      occupied,
      rate: pct(occupied, total),
      status: rate >= 0.9 ? "High" : rate >= 0.7 ? "Normal" : "Low"
    };
  });
}
async function maintenance() {
  const ctx = await getFormatCtx();
  const rows = [];
  for (const m of lastMonths(6)) {
    const [requests, orders] = await Promise.all([
      prisma.maintenanceRequest.findMany({ where: { date: inMonth(m) }, select: { status: true, cost: true } }),
      prisma.workOrder.findMany({ where: { date: inMonth(m) }, select: { status: true, cost: true } })
    ]);
    const all = [...requests, ...orders];
    const open = all.filter((r) => !["Completed", "Cancelled"].includes(r.status)).length;
    rows.push({
      id: m.format("YYYY-MM"),
      code: `MNT-${m.format("YYYYMM")}`,
      title: `Maintenance Summary \xB7 ${requests.length} requests, ${orders.length} work orders`,
      period: m.format("MMM YYYY"),
      cost: money(all.reduce((s, r) => s + num(r.cost), 0), ctx),
      status: all.length === 0 ? "No Activity" : open ? "Pending" : "Completed"
    });
  }
  return rows;
}
async function parking() {
  const slots = await prisma.parkingSlot.findMany({ select: { zone: true, type: true, status: true } });
  const zones = Array.from(new Set(slots.map((s) => s.zone))).sort();
  const period = appDayjs().format("MMM YYYY");
  const rows = zones.map((zone) => {
    const z8 = slots.filter((s) => s.zone === zone);
    const occupied = z8.filter((s) => s.status === "Occupied").length;
    return {
      id: zone,
      code: `PRK-${zone.replace(/\W+/g, "").toUpperCase()}`,
      title: `${zone} Parking Usage`,
      period,
      totalSlots: z8.length,
      occupied,
      status: z8.length && occupied / z8.length >= 0.85 ? "High Demand" : "Normal"
    };
  });
  const guestSlots = slots.filter((s) => s.type === "Guest").length;
  const activeGuests = await prisma.guestParking.count({ where: { status: "Active" } });
  rows.push({
    id: "guest",
    code: "PRK-GUEST",
    title: "Guest Parking Activity",
    period,
    totalSlots: guestSlots,
    occupied: activeGuests,
    status: guestSlots && activeGuests / guestSlots >= 0.85 ? "High Demand" : "Normal"
  });
  return rows;
}
async function payment() {
  const ctx = await getFormatCtx();
  const rows = [];
  const sum = (xs) => xs.reduce((s, x) => s + num(x.amount), 0);
  for (const m of lastMonths(3)) {
    const range = inMonth(m);
    const closed = m.add(1, "month").isBefore(appDayjs());
    const groups = [
      ["Invoice Collection", await prisma.invoice.findMany({ where: { issueDate: range, status: { not: "Cancelled" } }, select: { amount: true, status: true } })],
      ["Maintenance Fee Collection", await prisma.maintenanceFee.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Utility Bills Payment", await prisma.utilityBill.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Late Fees Report", await prisma.lateFee.findMany({ where: { createdAt: range }, select: { amount: true, status: true } })],
      ["Parking Fees", await prisma.parkingFee.findMany({ where: { date: range }, select: { amount: true, status: true } })]
    ];
    for (const [title, items] of groups) {
      rows.push({
        id: `${title}-${m.format("YYYY-MM")}`,
        code: `PAY-${m.format("YYYYMM")}-${title.split(" ")[0].toUpperCase()}`,
        title,
        period: m.format("MMM YYYY"),
        totalAmount: money(sum(items), ctx),
        collected: money(sum(items.filter((i) => i.status === "Paid")), ctx),
        status: closed ? "Closed" : "Ongoing"
      });
    }
  }
  return rows;
}
async function visitor() {
  const rows = [];
  for (const m of lastMonths(6)) {
    const [visitors, deliveries] = await Promise.all([
      prisma.visitor.findMany({ where: { checkIn: inMonth(m) }, select: { unit: { select: { unitNumber: true } } } }),
      prisma.delivery.count({ where: { arrival: inMonth(m) } })
    ]);
    const counts = /* @__PURE__ */ new Map();
    for (const v of visitors) {
      const key = v.unit?.unitNumber ?? "-";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    rows.push({
      id: `visitors-${m.format("YYYY-MM")}`,
      code: `VIS-${m.format("YYYYMM")}`,
      title: "Monthly Visitor Log",
      period: m.format("MMMM YYYY"),
      totalVisitors: visitors.length,
      mostVisited: top ? top[0] : "-",
      status: m.isSame(appDayjs(), "month") ? "Ongoing" : "Generated"
    });
    rows.push({
      id: `deliveries-${m.format("YYYY-MM")}`,
      code: `DLV-${m.format("YYYYMM")}`,
      title: "Delivery Traffic",
      period: m.format("MMMM YYYY"),
      totalVisitors: deliveries,
      mostVisited: "Lobby",
      status: m.isSame(appDayjs(), "month") ? "Ongoing" : "Generated"
    });
  }
  return rows;
}
var import_server6, dynamic5, lastMonths, inMonth, pct, REPORTS, GET3;
var init_route5 = __esm({
  "apps/api/src/shared/routes/reports/[type]/route.ts"() {
    "use strict";
    import_server6 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_crud();
    init_format();
    init_service_permissions();
    dynamic5 = "force-dynamic";
    lastMonths = (n) => Array.from({ length: n }, (_, i) => appDayjs().subtract(i, "month").startOf("month"));
    inMonth = (m) => ({ gte: m.toDate(), lt: m.add(1, "month").toDate() });
    pct = (a, b) => b ? `${(a / b * 100).toFixed(1)}%` : "0%";
    REPORTS = { occupancy, maintenance, parking, payment, visitor };
    GET3 = handle(async (_req, { params }) => {
      const session = await requireSession();
      if (params.type === "maintenance" && (!canManageServices(session) || !session.user.permissions?.includes("reports"))) throw new HttpError(403, "Maintenance reporting permission required");
      const report = REPORTS[params.type];
      if (!report) throw new HttpError(404, `Unknown report "${params.type}"`);
      return import_server6.NextResponse.json(await report());
    });
  }
});

// apps/api/src/modules/finance/services/mobile-bills.ts
async function unitBills(unitId) {
  const since = appDayjs().subtract(12, "month").toDate();
  const recentOrOpen = (dateField) => ({ unitId, OR: [{ status: { in: OPEN } }, { [dateField]: { gte: since } }], NOT: { status: "Cancelled" } });
  const pending = { where: { status: "Pending" }, select: { id: true } };
  const [invoices, fees, utilities, ctx] = await Promise.all([
    prisma.invoice.findMany({
      where: recentOrOpen("issueDate"),
      include: { items: true, payments: { where: { status: { in: ["Completed", "Pending"] } }, select: { amount: true, status: true } } },
      orderBy: { dueDate: "desc" }
    }),
    prisma.maintenanceFee.findMany({ where: recentOrOpen("dueDate"), include: { payments: pending }, orderBy: { dueDate: "desc" } }),
    prisma.utilityBill.findMany({ where: recentOrOpen("dueDate"), include: { type: true, payments: pending }, orderBy: { dueDate: "desc" } }),
    getFormatCtx()
  ]);
  const today = appDayjs().startOf("day");
  const status = (s, dueDate, pendingReview) => s === "Paid" ? "Paid" : pendingReview ? "Pending Review" : appDayjs(dueDate).isBefore(today) ? "Overdue" : s;
  const bills = [
    ...invoices.map((i) => {
      const paid = i.payments.filter((p) => p.status === "Completed").reduce((s, p) => s + num(p.amount), 0);
      const due = Math.max(num(i.amount) - paid, 0);
      return {
        kind: "invoice",
        id: i.id,
        code: i.code,
        title: i.note || "Invoice",
        period: appDayjs(i.issueDate).format("MMM YYYY"),
        dueDate: d(i.dueDate),
        amount: num(i.amount),
        balance: i.status === "Paid" ? 0 : due,
        status: status(i.status, i.dueDate, i.payments.some((p) => p.status === "Pending")),
        items: i.items.map((it) => ({ description: it.description, quantity: it.quantity, amount: money(num(it.unitPrice) * it.quantity, ctx) }))
      };
    }),
    ...fees.map((f) => ({
      kind: "maintenance-fee",
      id: f.id,
      code: f.code,
      title: "Maintenance fee",
      period: f.month,
      dueDate: d(f.dueDate),
      amount: num(f.amount),
      balance: f.status === "Paid" ? 0 : num(f.amount),
      status: status(f.status, f.dueDate, f.payments.length > 0),
      items: []
    })),
    ...utilities.map((u) => ({
      kind: "utility-bill",
      id: u.id,
      code: u.code,
      title: u.type?.name ?? "Utility bill",
      period: u.month,
      dueDate: d(u.dueDate),
      amount: num(u.amount),
      balance: u.status === "Paid" ? 0 : num(u.amount),
      status: status(u.status, u.dueDate, u.payments.length > 0),
      items: u.reading != null ? [{ description: `Meter reading: ${u.reading}`, quantity: 1, amount: money(u.amount, ctx) }] : []
    }))
  ].map((b) => ({ ...b, amountText: money(b.amount, ctx), balanceText: money(b.balance, ctx) })).sort((a, b) => (a.status === "Paid" ? 1 : 0) - (b.status === "Paid" ? 1 : 0) || b.dueDate.localeCompare(a.dueDate));
  const totalDue = bills.filter((b) => b.status !== "Paid").reduce((s, b) => s + b.balance, 0);
  return { currency: ctx, totalDue, totalDueText: money(totalDue, ctx), bills };
}
async function findUnitBill(unitId, kind, id) {
  const where = { id, unitId };
  const bill = kind === "invoice" ? await prisma.invoice.findFirst({ where }) : kind === "maintenance-fee" ? await prisma.maintenanceFee.findFirst({ where }) : await prisma.utilityBill.findFirst({ where });
  if (!bill) throw new HttpError(404, "Bill not found");
  if (bill.status === "Paid" || bill.status === "Cancelled") throw new HttpError(400, "This bill is already settled");
  return bill;
}
var BILL_KINDS, OPEN;
var init_mobile_bills = __esm({
  "apps/api/src/modules/finance/services/mobile-bills.ts"() {
    "use strict";
    init_date_time();
    init_db();
    init_crud();
    init_format();
    init_session();
    BILL_KINDS = ["invoice", "maintenance-fee", "utility-bill"];
    OPEN = ["Unpaid", "Overdue", "Partial"];
  }
});

// apps/api/src/modules/finance/routes/mobile/bills/route.ts
var route_exports6 = {};
__export(route_exports6, {
  GET: () => GET4,
  dynamic: () => dynamic6
});
var import_server7, dynamic6, GET4;
var init_route6 = __esm({
  "apps/api/src/modules/finance/routes/mobile/bills/route.ts"() {
    "use strict";
    import_server7 = require("next/server");
    init_session();
    init_mobile_auth();
    init_mobile_bills();
    dynamic6 = "force-dynamic";
    GET4 = handle(async (req) => {
      const resident = await requireResident(req);
      return import_server7.NextResponse.json(await unitBills(requireUnit(resident)));
    });
  }
});

// apps/api/src/modules/finance/routes/mobile/payments/route.ts
var route_exports7 = {};
__export(route_exports7, {
  POST: () => POST4,
  dynamic: () => dynamic7
});
var import_server8, import_zod6, dynamic7, MAX_RECEIPT, fields, POST4;
var init_route7 = __esm({
  "apps/api/src/modules/finance/routes/mobile/payments/route.ts"() {
    "use strict";
    import_server8 = require("next/server");
    import_zod6 = require("zod");
    init_db();
    init_codes();
    init_session();
    init_format();
    init_mobile_auth();
    init_mobile_bills();
    dynamic7 = "force-dynamic";
    MAX_RECEIPT = 10 * 1024 * 1024;
    fields = import_zod6.z.object({
      kind: import_zod6.z.enum(BILL_KINDS),
      billId: import_zod6.z.string().min(1),
      paymentMethodId: import_zod6.z.string().min(1, "Choose a payment method"),
      reference: import_zod6.z.string().trim().max(100).optional().transform((v) => v || null),
      note: import_zod6.z.string().trim().max(500).optional().transform((v) => v || null)
    });
    POST4 = handle(async (req) => {
      const resident = await requireResident(req);
      const unitId = requireUnit(resident);
      const form = await req.formData();
      const input = fields.parse(Object.fromEntries(Array.from(form.entries()).filter(([, v]) => typeof v === "string")));
      const receipt = form.get("receipt");
      if (!input.reference && !(receipt instanceof File)) throw new HttpError(400, "Enter the transaction number or attach the payment screenshot");
      if (receipt instanceof File && receipt.size > MAX_RECEIPT) throw new HttpError(413, "Screenshot is larger than 10 MB");
      const bill = await findUnitBill(unitId, input.kind, input.billId);
      const link = input.kind === "invoice" ? { invoiceId: bill.id } : input.kind === "maintenance-fee" ? { maintenanceFeeId: bill.id } : { utilityBillId: bill.id };
      if (await prisma.payment.findFirst({ where: { ...link, status: "Pending" } })) {
        throw new HttpError(409, "A payment for this bill is already waiting for confirmation");
      }
      const method = await prisma.paymentMethod.findFirst({ where: { id: input.paymentMethodId, status: "Active", code: { not: "DEMO-PORTAL" } } });
      if (!method) throw new HttpError(400, "Choose a payment method");
      let amount = num(bill.amount);
      if (input.kind === "invoice") {
        const paid = await prisma.payment.aggregate({ where: { invoiceId: bill.id, status: "Completed" }, _sum: { amount: true } });
        amount = Math.max(amount - num(paid._sum.amount), 0);
      }
      const payment2 = await prisma.$transaction(async (tx) => {
        const file = receipt instanceof File ? await tx.storedFile.create({
          data: { name: receipt.name || "receipt.jpg", mimeType: receipt.type || "image/jpeg", size: receipt.size, data: Buffer.from(await receipt.arrayBuffer()) },
          select: { id: true }
        }) : null;
        return tx.payment.create({
          data: {
            code: await nextCode(tx, PAYMENT_CODE_PREFIX),
            ...link,
            residentId: resident.id,
            paymentMethodId: method.id,
            amount,
            reference: input.reference,
            note: input.note ? `${input.note} (submitted from mobile app)` : "Submitted from mobile app",
            receiptId: file?.id ?? null,
            status: "Pending"
          }
        });
      });
      return import_server8.NextResponse.json({ id: payment2.id, code: payment2.code, status: payment2.status }, { status: 201 });
    });
  }
});

// apps/api/src/modules/finance/routes/mobile/payment-methods/route.ts
var route_exports8 = {};
__export(route_exports8, {
  GET: () => GET5,
  dynamic: () => dynamic8
});
var import_server9, dynamic8, GET5;
var init_route8 = __esm({
  "apps/api/src/modules/finance/routes/mobile/payment-methods/route.ts"() {
    "use strict";
    import_server9 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    dynamic8 = "force-dynamic";
    GET5 = handle(async (req) => {
      await requireResident(req);
      const methods = await prisma.paymentMethod.findMany({ where: { status: "Active", code: { not: "DEMO-PORTAL" } }, orderBy: { name: "asc" } });
      return import_server9.NextResponse.json(methods.map((m) => ({ id: m.id, name: m.name, type: m.type, account: m.account })));
    });
  }
});

// apps/api/src/modules/finance/routes/mobile/payment-portal/route.ts
var route_exports9 = {};
__export(route_exports9, {
  GET: () => GET6,
  POST: () => POST5,
  dynamic: () => dynamic9
});
var import_server10, import_zod7, dynamic9, body3, GET6, POST5;
var init_route9 = __esm({
  "apps/api/src/modules/finance/routes/mobile/payment-portal/route.ts"() {
    "use strict";
    import_server10 = require("next/server");
    import_zod7 = require("zod");
    init_session();
    init_mobile_auth();
    init_demo_payments();
    dynamic9 = "force-dynamic";
    body3 = import_zod7.z.object({ kind: import_zod7.z.enum(["invoice", "maintenance-fee", "utility-bill"]), billId: import_zod7.z.string().min(1) });
    GET6 = handle(async (req) => {
      await requireResident(req);
      return import_server10.NextResponse.json({ enabled: demoPaymentsEnabled(), demo: true });
    });
    POST5 = handle(async (req) => {
      const resident = await requireResident(req);
      const input = body3.parse(await req.json());
      return import_server10.NextResponse.json(await createDemoCheckout(resident, input.kind, input.billId), { status: 201, headers: { "Cache-Control": "no-store" } });
    });
  }
});

// apps/api/src/modules/finance/routes/mobile/payment-portal/[id]/route.ts
var route_exports10 = {};
__export(route_exports10, {
  GET: () => GET7,
  dynamic: () => dynamic10
});
var import_server11, dynamic10, GET7;
var init_route10 = __esm({
  "apps/api/src/modules/finance/routes/mobile/payment-portal/[id]/route.ts"() {
    "use strict";
    import_server11 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    init_demo_payments();
    dynamic10 = "force-dynamic";
    GET7 = handle(async (req, { params }) => {
      requireDemoPayments();
      const resident = await requireResident(req);
      const session = await prisma.demoPaymentSession.findFirst({ where: { id: params.id, residentId: resident.id, unitId: requireUnit(resident) } });
      if (!session) throw new HttpError(404, "Checkout not found");
      return import_server11.NextResponse.json(await demoSessionResult(session), { headers: { "Cache-Control": "no-store" } });
    });
  }
});

// apps/api/src/bootstrap.ts
var import_env = require("@next/env");
var import_node_fs = require("node:fs");
process.env.TZ = "Asia/Yangon";
if (process.env.API_ENV_FILE) {
  (0, import_env.processEnv)([{ path: process.env.API_ENV_FILE, contents: (0, import_node_fs.readFileSync)(process.env.API_ENV_FILE, "utf8") }], process.cwd());
} else {
  (0, import_env.loadEnvConfig)(process.cwd(), process.env.NODE_ENV !== "production");
}

// apps/api/src/contracts.ts
var SERVICES = ["core", "operations", "finance", "integration", "notifications"];
var route = (path, load) => ({ path, load });
var RESOURCE_OWNERS = {
  core: ["buildings", "floors", "units", "facilities", "unit-types", "unittypes", "resident-types", "staff-types", "document-types", "request-types", "residents", "family-members", "move-requests", "staff", "attendance", "shifts", "documents", "users", "roles", "access-logs", "panoramas"],
  operations: ["technicians", "maintenance-requests", "work-orders", "preventive-tasks", "complaints", "parking-slots", "vehicles", "guest-parking", "parking-fees", "visitors", "visitor-passes", "deliveries", "visitor-approvals", "amenities", "gym-bookings", "pool-bookings", "meeting-bookings", "event-bookings"],
  finance: ["invoices", "maintenance-fees", "utility-bills", "late-fees", "payments", "refunds", "expenses", "financial-reports", "payment-types", "payment-methods", "utility-bill-types"],
  integration: [],
  notifications: ["announcements", "notices", "broadcasts", "feedback"]
};
function serviceForPath(path) {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] === "auth") return null;
  if (parts[1] === "resources") {
    let name;
    try {
      name = decodeURIComponent(parts[2] ?? "");
    } catch {
      return null;
    }
    return SERVICES.find((service) => RESOURCE_OWNERS[service].includes(name)) ?? null;
  }
  if (parts[1] === "controllers" || path === "/api/mobile/controls") return "integration";
  if (parts[1] === "notifications" || ["/api/mobile/notifications", "/api/mobile/staff/notifications", "/api/mobile/staff/fcm-token", "/api/mobile/staff/test-push"].includes(path)) return "notifications";
  if (["billing", "payment"].includes(parts[1]) || /^\/api\/mobile\/(bills|payments|payment-methods|payment-portal)(\/|$)/.test(path) || path === "/api/reports/payment") return "finance";
  if (["service-tasks", "staff"].includes(parts[1]) || /^\/api\/mobile\/(amenities|bookings|invites|requests)(\/|$)/.test(path) || /^\/api\/mobile\/staff\/(requests|inventory|visitors)(\/|$)/.test(path) || /^\/api\/reports\/(maintenance|visitor|parking)$/.test(path)) return "operations";
  if (["backup", "buildings", "dashboard", "files", "health", "register", "reports", "server-info", "settings"].includes(parts[1]) || /^\/api\/mobile\/(login|me|password|home|staff-login|staff-logout)$/.test(path)) return "core";
  return null;
}

// apps/api/src/modules/resources.ts
var resourceRoutes = [
  route("/api/resources/[resource]", () => Promise.resolve().then(() => (init_route(), route_exports))),
  route("/api/resources/[resource]/[id]", () => Promise.resolve().then(() => (init_route2(), route_exports2)))
];

// apps/api/src/modules/finance.ts
var financeRoutes = [
  ...resourceRoutes,
  route("/api/billing/generate-invoices", () => Promise.resolve().then(() => (init_route3(), route_exports3))),
  route("/api/payment/demo", () => Promise.resolve().then(() => (init_route4(), route_exports4))),
  route("/api/reports/[type]", () => Promise.resolve().then(() => (init_route5(), route_exports5))),
  route("/api/mobile/bills", () => Promise.resolve().then(() => (init_route6(), route_exports6))),
  route("/api/mobile/payments", () => Promise.resolve().then(() => (init_route7(), route_exports7))),
  route("/api/mobile/payment-methods", () => Promise.resolve().then(() => (init_route8(), route_exports8))),
  route("/api/mobile/payment-portal", () => Promise.resolve().then(() => (init_route9(), route_exports9))),
  route("/api/mobile/payment-portal/[id]", () => Promise.resolve().then(() => (init_route10(), route_exports10)))
];

// apps/api/src/start.ts
init_db();

// apps/api/src/http.ts
var import_node_http = require("node:http");
var import_node_stream = require("node:stream");
var import_promises = require("node:stream/promises");
var import_node_crypto3 = require("node:crypto");
init_api_context();
var METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"];
var HOP_HEADERS = /* @__PURE__ */ new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]);
var json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
function matchRoute(routes, pathname) {
  const parts = pathname.split("/").filter(Boolean);
  const sorted = [...routes].sort((a, b) => a.path.split("[").length - b.path.split("[").length);
  for (const route2 of sorted) {
    const segments = route2.path.split("/").filter(Boolean);
    if (segments.length !== parts.length) continue;
    const params = {};
    let matches = true;
    for (let i = 0; i < segments.length; i++) {
      const dynamic11 = /^\[([^\]]+)\]$/.exec(segments[i]);
      if (dynamic11) params[dynamic11[1]] = decodeURIComponent(parts[i]);
      else if (segments[i] !== parts[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return { route: route2, params };
  }
  return null;
}
function allowedOrigins() {
  const origins = (process.env.API_ALLOWED_ORIGINS ?? process.env.NEXTAUTH_URL ?? "").split(",").filter(Boolean);
  return new Set(origins.map((value) => new URL(value.trim()).origin));
}
function copyHeaders(source) {
  const blocked = /* @__PURE__ */ new Set([...HOP_HEADERS, ...(source.connection ?? "").split(",").map((v) => v.trim().toLowerCase())]);
  const headers = new Headers();
  for (const [key, value] of Object.entries(source)) {
    if (value === void 0 || blocked.has(key)) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(key, item);
  }
  return headers;
}
async function writeResponse(response, res, head) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (!HOP_HEADERS.has(key) && key !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  if (!res.hasHeader("cache-control")) res.setHeader("cache-control", "no-store");
  res.setHeader("x-content-type-options", "nosniff");
  if (head || !response.body) {
    await response.body?.cancel();
    res.end();
    return;
  }
  await (0, import_promises.pipeline)(import_node_stream.Readable.fromWeb(response.body), res);
}
function createApiServer(options) {
  const origins = options.origins ?? allowedOrigins();
  const maxBodyBytes = options.maxBodyBytes ?? 210 * 1024 * 1024;
  return (0, import_node_http.createServer)(async (req, res) => {
    const requestId = (0, import_node_crypto3.randomUUID)();
    res.setHeader("x-request-id", requestId);
    const abort = new AbortController();
    req.on("aborted", () => abort.abort());
    let tooLarge = false;
    try {
      if (!req.url?.startsWith("/") || req.url.startsWith("//")) return await writeResponse(json({ error: "Invalid URL" }, 400), res, false);
      const url = new URL(req.url, process.env.API_PUBLIC_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:4000");
      if (url.pathname === "/health/live") return await writeResponse(json({ status: "ok", service: options.service }), res, req.method === "HEAD");
      if (url.pathname === "/health/ready") {
        let timer;
        try {
          await Promise.race([options.readiness(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("Readiness timeout")), 3e3);
          })]);
          return await writeResponse(json({ status: "ok", service: options.service }), res, req.method === "HEAD");
        } catch {
          return await writeResponse(json({ status: "unavailable", service: options.service }, 503), res, req.method === "HEAD");
        } finally {
          clearTimeout(timer);
        }
      }
      const origin = req.headers.origin;
      if (origin && !origins.has(origin)) return await writeResponse(json({ error: "Origin not allowed" }, 403), res, false);
      if (origin) {
        res.setHeader("access-control-allow-origin", origin);
        res.setHeader("access-control-allow-credentials", "true");
        res.setHeader("vary", "Origin");
      }
      if (serviceForPath(url.pathname) !== options.service) return await writeResponse(json({ error: "Route not owned by this service" }, 404), res, false);
      const match = matchRoute(options.routes, url.pathname);
      if (!match) return await writeResponse(json({ error: "Not found" }, 404), res, false);
      const module2 = await match.route.load();
      const allow = METHODS.filter((method) => typeof module2[method] === "function");
      if (allow.includes("GET") && !allow.includes("HEAD")) allow.push("HEAD");
      allow.push("OPTIONS");
      res.setHeader("allow", allow.join(", "));
      if (req.method === "OPTIONS") {
        res.setHeader("access-control-allow-methods", allow.join(", "));
        res.setHeader("access-control-allow-headers", "Authorization, Content-Type");
        res.writeHead(204);
        res.end();
        return;
      }
      const handler = module2[req.method === "HEAD" && !module2.HEAD ? "GET" : req.method ?? "GET"];
      if (typeof handler !== "function") return await writeResponse(json({ error: "Method not allowed" }, 405), res, false);
      if (Number(req.headers["content-length"] ?? 0) > maxBodyBytes) return await writeResponse(json({ error: "Request body too large" }, 413), res, false);
      const headers = copyHeaders(req.headers);
      headers.set("host", url.host);
      const init = { method: req.method, headers, signal: abort.signal };
      if (req.method !== "GET" && req.method !== "HEAD") {
        let bytes = 0;
        const limit = new import_node_stream.Transform({ transform(chunk, _encoding, callback) {
          bytes += chunk.length;
          if (bytes > maxBodyBytes) {
            tooLarge = true;
            callback(new Error("Request body too large"));
          } else callback(null, chunk);
        } });
        req.on("error", (err) => limit.destroy(err));
        req.pipe(limit);
        init.body = import_node_stream.Readable.toWeb(limit);
        init.duplex = "half";
      }
      const request = new Request(url, init);
      const response = await withApiRequest(request, () => handler(request, { params: match.params }), options.resources);
      await writeResponse(tooLarge ? json({ error: "Request body too large" }, 413) : response, res, req.method === "HEAD");
    } catch (error) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (!tooLarge && !(error instanceof URIError)) console.error(JSON.stringify({ service: options.service, requestId, error: "request_failed" }));
      await writeResponse(json({ error: tooLarge ? "Request body too large" : error instanceof URIError ? "Invalid URL" : "Internal server error" }, tooLarge ? 413 : error instanceof URIError ? 400 : 500), res, false);
    }
  });
}

// apps/api/src/lifecycle.ts
function listen(server, name, defaultPort, onClose) {
  const port = Number(process.env.PORT ?? process.env[`API_${name.toUpperCase()}_PORT`] ?? defaultPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid API port");
  const host = process.env.API_HOST ?? "127.0.0.1";
  server.requestTimeout = 12e4;
  server.headersTimeout = 15e3;
  server.listen(port, host, () => console.log(JSON.stringify({ service: name, host, port, status: "listening" })));
  server.on("error", () => {
    console.error(`${name}: listener failed`);
    process.exitCode = 1;
  });
  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      process.exit(1);
    }, 1e4);
    deadline.unref();
    server.close(() => {
      void (onClose?.() ?? Promise.resolve()).finally(() => {
        clearTimeout(deadline);
        process.exit(0);
      });
    });
    server.closeIdleConnections();
  });
}

// apps/api/src/start.ts
function startService(name, routes, definitions, onClose) {
  process.env.API_SERVICE = name;
  if (name === "operations") process.env.PUSH_DELIVERY_MODE = "outbox";
  const resources = Object.fromEntries(RESOURCE_OWNERS[name].map((key) => {
    if (!definitions[key]) throw new Error("Missing " + name + " resource: " + key);
    return [key, definitions[key]];
  }));
  const server = createApiServer({ service: name, routes, resources, readiness: async () => {
    await prisma.$queryRaw`SELECT 1`;
    if (name === "operations" || name === "notifications") await prisma.pushDelivery.findFirst({ select: { id: true } });
  } });
  listen(server, name, 4001 + SERVICES.indexOf(name), async () => {
    await onClose?.();
    await prisma.$disconnect();
  });
}

// apps/api/src/finance.ts
init_billing();

// apps/api/src/modules/core/resources/master.ts
var import_zod8 = require("zod");
init_zod();
init_format();
var simpleLookup = (model, prefix, countRelation) => ({
  model,
  prefix,
  schema: import_zod8.z.object({ name: str, description: optStr, status: str.default("Active") }),
  include: countRelation ? { _count: { select: { [countRelation]: true } } } : void 0,
  orderBy: { name: "asc" },
  label: (r) => r.name,
  serialize: (r) => ({
    code: r.code,
    name: r.name,
    description: r.description ?? "",
    status: r.status,
    count: countRelation ? r._count?.[countRelation] ?? 0 : void 0
  })
});
var masterResources = {
  "resident-types": simpleLookup("residentType", "RT", "residents"),
  "staff-types": simpleLookup("staffType", "ST", "staff"),
  "document-types": simpleLookup("documentType", "DTYP", "documents"),
  "payment-types": simpleLookup("paymentType", "PT"),
  "payment-methods": {
    model: "paymentMethod",
    prefix: "PM",
    schema: import_zod8.z.object({ name: str, type: str, account: optStr, logo: optStr, status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      type: r.type,
      account: r.account ?? "-",
      status: r.status,
      logo: r.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(r.name)}&background=014F86&color=fff`
    })
  },
  "utility-bill-types": {
    model: "utilityBillType",
    prefix: "UBT",
    schema: import_zod8.z.object({ name: str, description: optStr, unit: optStr, rate: money2.default(0), status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r, ctx) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      unit: r.unit ?? "-",
      rate: money(r.rate, ctx),
      status: r.status
    })
  },
  "request-types": {
    model: "requestType",
    prefix: "RQT",
    schema: import_zod8.z.object({ name: str, description: optStr, category: str.default("Maintenance"), status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      category: r.category,
      status: r.status
    })
  }
};

// apps/api/src/finance.ts
startService("finance", financeRoutes, { ...billingResources, ...masterResources });
//# sourceMappingURL=finance.cjs.map
