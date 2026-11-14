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
function formatAppTime(value, format) {
  return appDayjs(value).format(format);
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
var init_codes = __esm({
  "apps/api/src/shared/codes.ts"() {
    "use strict";
    init_date_time();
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
var import_client2, d, dt, tm;
var init_format = __esm({
  "apps/api/src/shared/format.ts"() {
    "use strict";
    import_client2 = require("@prisma/client");
    init_date_time();
    d = (v) => v ? appDayjs(v).format("YYYY-MM-DD") : "-";
    dt = (v) => v ? formatAppTime(v, "YYYY-MM-DD hh:mm A") : "-";
    tm = (v) => v ? formatAppTime(v, "hh:mm A") : "-";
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
async function createRecord(def, body, session) {
  assertCan(def, session, "write");
  const input = def.schema.parse(body);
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
async function updateRecord(def, id, body, session) {
  assertCan(def, session, "write");
  const input = def.schema.partial().parse(body);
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

// apps/api/src/modules/notifications/routes/notifications/route.ts
var route_exports3 = {};
__export(route_exports3, {
  GET: () => GET3,
  PATCH: () => PATCH2,
  dynamic: () => dynamic3
});
async function sessionUser() {
  const session = await requireSession();
  if (!canReadServices(session)) throw new HttpError(403, "Service permission required");
  return session.user.id;
}
async function GET3() {
  try {
    const userId = await sessionUser();
    const rows = await prisma.notification.findMany({
      where: { userId },
      include: { request: { select: { code: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return import_server4.NextResponse.json(rows.map((row) => ({
      ...row,
      createdAt: appISOString(row.createdAt),
      readAt: row.readAt ? appISOString(row.readAt) : null
    })));
  } catch (error) {
    return import_server4.NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
async function PATCH2(req) {
  try {
    const userId = await sessionUser();
    const body = await req.json().catch(() => ({}));
    const where = body.id ? { id: body.id, userId } : { userId, readAt: null };
    await prisma.notification.updateMany({ where, data: { readAt: /* @__PURE__ */ new Date() } });
    return import_server4.NextResponse.json({ ok: true });
  } catch (error) {
    return import_server4.NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
var import_server4, dynamic3;
var init_route3 = __esm({
  "apps/api/src/modules/notifications/routes/notifications/route.ts"() {
    "use strict";
    import_server4 = require("next/server");
    init_db();
    init_session();
    init_service_permissions();
    init_date_time();
    dynamic3 = "force-dynamic";
  }
});

// apps/api/src/modules/core/services/mobile-auth.ts
function readToken(token) {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = sign(body);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !(0, import_node_crypto.timingSafeEqual)(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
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
async function requireStaff(req) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const payload = token ? readToken(token) : null;
  if (!payload || payload.kind !== "staff") throw new HttpError(401, "Please sign in again");
  const staff = await prisma.staff.findUnique({ where: { id: payload.sub } });
  if (!staff || staff.status !== "Active" || !staff.mobilePassword || fingerprint(staff.mobilePassword) !== payload.pv || staff.mobileLogoutAt && (!payload.iat || payload.iat <= Math.floor(staff.mobileLogoutAt.getTime() / 1e3))) {
    throw new HttpError(401, "Please sign in again");
  }
  return { staff };
}
async function requireServiceStaff(req) {
  const context2 = await requireStaff(req);
  if (context2.staff.userId) {
    const user = await prisma.user.findUnique({ where: { id: context2.staff.userId }, include: { role: true } });
    if (user?.status !== "Active" || user.role?.status !== "Active" || !rolePermissions(user.role.permissions).includes("maintenance")) throw new HttpError(403, "Service permission required");
  }
  return context2;
}
var import_node_crypto, TTL_SECONDS, secret, sign, fingerprint, residentInclude;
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
    residentInclude = { unit: { include: { floor: true, building: true } }, residentType: true };
  }
});

// apps/api/src/modules/operations/services/mobile-bookings.ts
function serializeBooking(b) {
  return {
    id: b.id,
    code: b.code,
    facility: b.room ?? { GYM: "Gym", POOL: "Swimming Pool", MEETING: "Meeting Room", EVENT: "Event Hall" }[b.kind] ?? b.kind,
    date: d(b.startAt),
    start: tm(b.startAt),
    end: b.endAt ? tm(b.endAt) : null,
    startAt: appISOString(b.startAt),
    guests: b.guests,
    note: b.note,
    status: b.status,
    upcoming: b.startAt > /* @__PURE__ */ new Date() && !["Cancelled", "Rejected"].includes(b.status)
  };
}
var init_mobile_bookings = __esm({
  "apps/api/src/modules/operations/services/mobile-bookings.ts"() {
    "use strict";
    init_format();
    init_date_time();
  }
});

// apps/api/src/modules/notifications/services/mobile-notifications.ts
function noticeMatches(audience, r) {
  if (audience === "All Residents") return true;
  if (audience === "Owners") return r.residentType?.name === "Owner";
  if (audience === "Tenants") return r.residentType?.name === "Tenant";
  if (audience.startsWith("Building")) return !!r.unit?.building && [r.unit.building.name, r.unit.building.code].some((n) => n && audience.endsWith(n.replace(/^Building\s*/i, "")));
  return false;
}
async function notificationsFor(r) {
  const since = appDayjs().subtract(30, "day").toDate();
  const now = /* @__PURE__ */ new Date();
  const [announcements, notices, payments, bookings, requests] = await Promise.all([
    prisma.announcement.findMany({ where: { status: "Active" }, orderBy: { date: "desc" }, take: 30 }),
    prisma.notice.findMany({ where: { status: "Active", OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] }, orderBy: { date: "desc" }, take: 30 }),
    prisma.payment.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { in: ["Completed", "Failed"] }, note: { contains: "mobile app" } }, take: 20 }),
    prisma.amenityBooking.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { notIn: ["Pending"] } }, take: 20 }),
    r.unitId ? prisma.maintenanceRequest.findMany({ where: { unitId: r.unitId, updatedAt: { gte: since }, approvedAt: { not: null }, status: { in: ["Pending", "In Progress", "Completed"] } }, take: 20 }) : Promise.resolve([])
  ]);
  const items = [
    ...announcements.map((a) => ({
      id: `ann-${a.id}`,
      type: a.priority === "High" ? "emergency" : "announcement",
      title: a.title,
      message: a.content,
      date: appISOString(a.date)
    })),
    ...notices.filter((n) => noticeMatches(n.audience, r)).map((n) => ({ id: `ntc-${n.id}`, type: "notice", title: n.title, message: n.content ?? "", date: appISOString(n.date) })),
    ...payments.map((p) => ({
      id: `pay-${p.id}-${p.status}`,
      type: "payment",
      title: p.status === "Completed" ? "Payment confirmed" : "Payment not accepted",
      message: p.status === "Completed" ? `Your payment ${p.code} has been confirmed. Thank you!` : `Your payment ${p.code} could not be confirmed. Please contact the office.`,
      date: appISOString(p.updatedAt)
    })),
    ...bookings.map((b) => ({
      id: `bk-${b.id}-${b.status}`,
      type: "booking",
      title: `Booking ${b.status.toLowerCase()}`,
      message: `${serializeBooking(b).facility} on ${appDayjs(b.startAt).format("D MMM, h:mm A")} is ${b.status.toLowerCase()}.`,
      date: appISOString(b.updatedAt)
    })),
    ...requests.map((m) => ({
      id: `req-${m.id}-${m.status}`,
      type: "request",
      title: `${m.category} request ${m.status === "Completed" ? "completed" : m.status === "In Progress" ? "in progress" : "approved"}`,
      message: `Request ${m.code} is now ${m.status}.`,
      date: appISOString(m.updatedAt)
    }))
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
}
var init_mobile_notifications = __esm({
  "apps/api/src/modules/notifications/services/mobile-notifications.ts"() {
    "use strict";
    init_date_time();
    init_db();
    init_mobile_bookings();
  }
});

// apps/api/src/modules/notifications/routes/mobile/notifications/route.ts
var route_exports4 = {};
__export(route_exports4, {
  GET: () => GET4,
  dynamic: () => dynamic4
});
var import_server5, dynamic4, GET4;
var init_route4 = __esm({
  "apps/api/src/modules/notifications/routes/mobile/notifications/route.ts"() {
    "use strict";
    import_server5 = require("next/server");
    init_session();
    init_mobile_auth();
    init_mobile_notifications();
    dynamic4 = "force-dynamic";
    GET4 = handle(async (req) => import_server5.NextResponse.json(await notificationsFor(await requireResident(req))));
  }
});

// apps/api/src/modules/notifications/routes/mobile/staff/notifications/route.ts
var route_exports5 = {};
__export(route_exports5, {
  GET: () => GET5,
  PATCH: () => PATCH3,
  dynamic: () => dynamic5
});
var import_server6, dynamic5, GET5, PATCH3;
var init_route5 = __esm({
  "apps/api/src/modules/notifications/routes/mobile/staff/notifications/route.ts"() {
    "use strict";
    import_server6 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    init_date_time();
    dynamic5 = "force-dynamic";
    GET5 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const rows = await prisma.notification.findMany({
        where: { staffId: staff.id },
        include: { request: { select: { code: true, status: true } } },
        orderBy: { createdAt: "desc" },
        take: 50
      });
      const notifications = rows.map((row) => ({
        id: row.id,
        code: row.code,
        title: row.title,
        message: row.message,
        type: row.type,
        readAt: row.readAt ? appISOString(row.readAt) : null,
        createdAt: appISOString(row.createdAt),
        requestCode: row.request?.code ?? null,
        requestStatus: row.request?.status ?? null
      }));
      return import_server6.NextResponse.json({
        notifications,
        latest: notifications[0] ?? null,
        unreadCount: notifications.filter((row) => !row.readAt).length,
        message: notifications.length ? null : "No notifications yet"
      });
    });
    PATCH3 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const body = await req.json().catch(() => ({}));
      await prisma.notification.updateMany({
        where: body.id ? { id: body.id, staffId: staff.id } : { staffId: staff.id, readAt: null },
        data: { readAt: /* @__PURE__ */ new Date() }
      });
      return import_server6.NextResponse.json({ ok: true });
    });
  }
});

// apps/api/src/modules/notifications/routes/mobile/staff/fcm-token/route.ts
var route_exports6 = {};
__export(route_exports6, {
  POST: () => POST2,
  dynamic: () => dynamic6
});
var import_server7, dynamic6, POST2;
var init_route6 = __esm({
  "apps/api/src/modules/notifications/routes/mobile/staff/fcm-token/route.ts"() {
    "use strict";
    import_server7 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    dynamic6 = "force-dynamic";
    POST2 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const body = await req.json().catch(() => ({}));
      const fcmToken = typeof body?.fcmToken === "string" ? body.fcmToken.trim() : "";
      if (!fcmToken) {
        return import_server7.NextResponse.json({ error: "fcmToken required" }, { status: 400 });
      }
      const key = `staff_fcm_${staff.id}`;
      await prisma.setting.upsert({
        where: { key },
        create: {
          key,
          value: {
            staffId: staff.id,
            staffCode: staff.code,
            staffName: staff.name,
            token: fcmToken,
            platform: body.platform || "android",
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        },
        update: {
          value: {
            staffId: staff.id,
            staffCode: staff.code,
            staffName: staff.name,
            token: fcmToken,
            platform: body.platform || "android",
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        }
      });
      return import_server7.NextResponse.json({ ok: true, message: "FCM token registered" });
    });
  }
});

// apps/api/src/modules/notifications/services/push-notification.ts
function initFirebaseAdmin() {
  if (app) return true;
  const apps = (0, import_app.getApps)();
  if (apps.length > 0) {
    app = apps[0];
    return true;
  }
  try {
    const envJson = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
    if (envJson) {
      const parsed = JSON.parse(envJson);
      app = (0, import_app.initializeApp)({
        credential: (0, import_app.cert)(parsed)
      });
      console.log("[PushNotification] Firebase Admin initialized from FIREBASE_SERVICE_ACCOUNT env");
      return true;
    }
    const keyPath = import_path.default.resolve(process.cwd(), "serviceAccountKey.json");
    if (import_fs.default.existsSync(keyPath)) {
      const raw = import_fs.default.readFileSync(keyPath, "utf-8");
      const parsed = JSON.parse(raw);
      app = (0, import_app.initializeApp)({
        credential: (0, import_app.cert)(parsed)
      });
      console.log("[PushNotification] Firebase Admin initialized from serviceAccountKey.json");
      return true;
    }
    try {
      const files = import_fs.default.readdirSync(process.cwd());
      const candidate = files.find((f) => f.startsWith("sky-heven-service") && f.endsWith(".json"));
      if (candidate) {
        const raw = import_fs.default.readFileSync(import_path.default.resolve(process.cwd(), candidate), "utf-8");
        const parsed = JSON.parse(raw);
        app = (0, import_app.initializeApp)({
          credential: (0, import_app.cert)(parsed)
        });
        console.log(`[PushNotification] Firebase Admin initialized from ${candidate}`);
        return true;
      }
    } catch (_) {
    }
    console.warn(
      "[PushNotification] No Firebase service account credentials found. Place 'serviceAccountKey.json' in sky-haven-admin or set FIREBASE_SERVICE_ACCOUNT."
    );
    return false;
  } catch (err) {
    console.error("[PushNotification] Failed to initialize Firebase Admin:", err);
    return false;
  }
}
async function getStaffFcmToken(staffId, client) {
  try {
    const db = client ?? prisma;
    const row = await db.setting.findUnique({
      where: { key: `staff_fcm_${staffId}` }
    });
    if (!row || typeof row.value !== "object" || !row.value) return null;
    const val = row.value;
    return typeof val.token === "string" && val.token ? val.token : null;
  } catch (e) {
    console.error("[PushNotification] Error fetching FCM token for staff", staffId, e);
    return null;
  }
}
async function sendPushToStaff(opts) {
  const token = await getStaffFcmToken(opts.staffId, opts.client);
  if (!token) {
    console.log(`[PushNotification] Staff ${opts.staffId} has no registered FCM device token`);
    return false;
  }
  const ready = initFirebaseAdmin();
  if (!ready || !app) {
    console.warn("[PushNotification] Push skipped - Firebase Admin credentials not loaded");
    return false;
  }
  try {
    const messaging = (0, import_messaging.getMessaging)(app);
    const response = await messaging.send({
      token,
      notification: {
        title: opts.title,
        body: opts.body
      },
      data: opts.data || {},
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "service_tasks",
          priority: "max",
          defaultSound: true,
          defaultVibrateTimings: true,
          visibility: "public",
          notificationCount: 1
        }
      }
    });
    console.log(`[PushNotification] Sent push to staff ${opts.staffId} (${response})`);
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[PushNotification] Error sending to staff ${opts.staffId}:`, msg);
    if (msg.includes("registration-token-not-registered") || msg.includes("invalid-registration-token")) {
      await prisma.setting.delete({ where: { key: `staff_fcm_${opts.staffId}` } }).catch(() => {
      });
    }
    return false;
  }
}
var import_fs, import_path, import_app, import_messaging, app;
var init_push_notification = __esm({
  "apps/api/src/modules/notifications/services/push-notification.ts"() {
    "use strict";
    import_fs = __toESM(require("fs"));
    import_path = __toESM(require("path"));
    import_app = require("firebase-admin/app");
    import_messaging = require("firebase-admin/messaging");
    init_db();
    app = null;
  }
});

// apps/api/src/modules/notifications/routes/mobile/staff/test-push/route.ts
var route_exports7 = {};
__export(route_exports7, {
  POST: () => POST3,
  dynamic: () => dynamic7
});
var import_server8, dynamic7, POST3;
var init_route7 = __esm({
  "apps/api/src/modules/notifications/routes/mobile/staff/test-push/route.ts"() {
    "use strict";
    import_server8 = require("next/server");
    init_session();
    init_mobile_auth();
    init_push_notification();
    dynamic7 = "force-dynamic";
    POST3 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const token = await getStaffFcmToken(staff.id);
      if (!token) {
        return import_server8.NextResponse.json({
          ok: false,
          error: "NO_FCM_TOKEN",
          message: "No device token registered on server for this staff member. Please open the mobile app and log in again to register token.",
          staffId: staff.id
        }, { status: 400 });
      }
      const initialized = initFirebaseAdmin();
      if (!initialized) {
        return import_server8.NextResponse.json({
          ok: false,
          error: "NO_FIREBASE_CREDENTIALS",
          message: "Server is missing 'serviceAccountKey.json' or FIREBASE_SERVICE_ACCOUNT environment variable. Please ensure serviceAccountKey.json is placed on the server.",
          token: token.substring(0, 15) + "..."
        }, { status: 500 });
      }
      try {
        const success = await sendPushToStaff({
          staffId: staff.id,
          title: "\u{1F514} Sky Haven Task Alert (Test)",
          body: `Hello ${staff.name}, push notifications, sound, and vibration are working!`,
          data: {
            type: "TEST_ALERT",
            sentAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        });
        if (success) {
          return import_server8.NextResponse.json({
            ok: true,
            message: "Push notification successfully dispatched to your device!",
            token: token.substring(0, 15) + "..."
          });
        } else {
          return import_server8.NextResponse.json({
            ok: false,
            error: "DISPATCH_FAILED",
            message: "Failed to send notification via Firebase Messaging. The token may be expired."
          }, { status: 500 });
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        return import_server8.NextResponse.json({
          ok: false,
          error: "PUSH_ERROR",
          message: `Firebase error: ${errorMsg}`
        }, { status: 500 });
      }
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
var route = (path2, load) => ({ path: path2, load });
var RESOURCE_OWNERS = {
  core: ["buildings", "floors", "units", "facilities", "unit-types", "unittypes", "resident-types", "staff-types", "document-types", "request-types", "residents", "family-members", "move-requests", "staff", "attendance", "shifts", "documents", "users", "roles", "access-logs", "panoramas"],
  operations: ["technicians", "maintenance-requests", "work-orders", "preventive-tasks", "complaints", "parking-slots", "vehicles", "guest-parking", "parking-fees", "visitors", "visitor-passes", "deliveries", "visitor-approvals", "amenities", "gym-bookings", "pool-bookings", "meeting-bookings", "event-bookings"],
  finance: ["invoices", "maintenance-fees", "utility-bills", "late-fees", "payments", "refunds", "expenses", "financial-reports", "payment-types", "payment-methods", "utility-bill-types"],
  integration: [],
  notifications: ["announcements", "notices", "broadcasts", "feedback"]
};
function serviceForPath(path2) {
  const parts = path2.split("/").filter(Boolean);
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
  if (parts[1] === "controllers" || path2 === "/api/mobile/controls") return "integration";
  if (parts[1] === "notifications" || ["/api/mobile/notifications", "/api/mobile/staff/notifications", "/api/mobile/staff/fcm-token", "/api/mobile/staff/test-push"].includes(path2)) return "notifications";
  if (["billing", "payment"].includes(parts[1]) || /^\/api\/mobile\/(bills|payments|payment-methods|payment-portal)(\/|$)/.test(path2) || path2 === "/api/reports/payment") return "finance";
  if (["service-tasks", "staff"].includes(parts[1]) || /^\/api\/mobile\/(amenities|bookings|invites|requests)(\/|$)/.test(path2) || /^\/api\/mobile\/staff\/(requests|inventory|visitors)(\/|$)/.test(path2) || /^\/api\/reports\/(maintenance|visitor|parking)$/.test(path2)) return "operations";
  if (["backup", "buildings", "dashboard", "files", "health", "register", "reports", "server-info", "settings"].includes(parts[1]) || /^\/api\/mobile\/(login|me|password|home|staff-login|staff-logout)$/.test(path2)) return "core";
  return null;
}

// apps/api/src/modules/resources.ts
var resourceRoutes = [
  route("/api/resources/[resource]", () => Promise.resolve().then(() => (init_route(), route_exports))),
  route("/api/resources/[resource]/[id]", () => Promise.resolve().then(() => (init_route2(), route_exports2)))
];

// apps/api/src/modules/notifications.ts
var notificationRoutes = [
  ...resourceRoutes,
  route("/api/notifications", () => Promise.resolve().then(() => (init_route3(), route_exports3))),
  route("/api/mobile/notifications", () => Promise.resolve().then(() => (init_route4(), route_exports4))),
  route("/api/mobile/staff/notifications", () => Promise.resolve().then(() => (init_route5(), route_exports5))),
  route("/api/mobile/staff/fcm-token", () => Promise.resolve().then(() => (init_route6(), route_exports6))),
  route("/api/mobile/staff/test-push", () => Promise.resolve().then(() => (init_route7(), route_exports7)))
];

// apps/api/src/start.ts
init_db();

// apps/api/src/http.ts
var import_node_http = require("node:http");
var import_node_stream = require("node:stream");
var import_promises = require("node:stream/promises");
var import_node_crypto2 = require("node:crypto");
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
      const dynamic8 = /^\[([^\]]+)\]$/.exec(segments[i]);
      if (dynamic8) params[dynamic8[1]] = decodeURIComponent(parts[i]);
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
    const requestId = (0, import_node_crypto2.randomUUID)();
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

// apps/api/src/modules/notifications/resources/communication.ts
var import_zod2 = require("zod");

// apps/api/src/shared/zod.ts
var import_zod = require("zod");
init_date_time();
var empty = import_zod.z.union([import_zod.z.literal(""), import_zod.z.null(), import_zod.z.undefined()]);
var str = import_zod.z.string().trim().min(1, "Required");
var optStr = import_zod.z.string().trim().nullish().transform((v) => v ? v : null);
var date = import_zod.z.preprocess((v) => {
  if (typeof v === "string" && v.trim()) {
    try {
      return appDayjs(v).toDate();
    } catch {
      return v;
    }
  }
  return v;
}, import_zod.z.coerce.date());
var optDate = import_zod.z.union([empty, date]).transform((v) => v instanceof Date ? v : null);
var money = import_zod.z.coerce.number().min(0, "Must be 0 or more");
var optMoney = import_zod.z.union([empty, import_zod.z.coerce.number().min(0)]).transform((v) => typeof v === "number" ? v : null);
var int = import_zod.z.coerce.number().int();
var optInt = import_zod.z.union([empty, import_zod.z.coerce.number().int()]).transform((v) => typeof v === "number" ? v : null);
var optNum = import_zod.z.union([empty, import_zod.z.coerce.number()]).transform((v) => typeof v === "number" ? v : null);
var bool = import_zod.z.coerce.boolean();

// apps/api/src/modules/notifications/resources/communication.ts
init_format();
var communicationResources = {
  announcements: {
    model: "announcement",
    prefix: "ANN",
    schema: import_zod2.z.object({
      title: str,
      content: str,
      priority: str.default("Medium"),
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Active")
    }),
    orderBy: { date: "desc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      content: r.content,
      priority: r.priority,
      date: d(r.date),
      status: r.status
    })
  },
  notices: {
    model: "notice",
    prefix: "NT",
    schema: import_zod2.z.object({
      title: str,
      content: optStr,
      audience: str.default("All Residents"),
      date: date.default(() => /* @__PURE__ */ new Date()),
      expiresAt: optDate,
      status: str.default("Active")
    }),
    orderBy: { date: "desc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      content: r.content ?? "",
      audience: r.audience,
      date: d(r.date),
      expiresAt: d(r.expiresAt),
      status: r.status === "Active" && r.expiresAt && r.expiresAt < /* @__PURE__ */ new Date() ? "Expired" : r.status
    })
  },
  broadcasts: {
    model: "broadcast",
    prefix: "BC",
    schema: import_zod2.z.object({
      title: str,
      message: optStr,
      channel: str.default("SMS"),
      audience: str.default("All Residents"),
      sentAt: optDate,
      status: str.default("Draft")
    }),
    orderBy: { createdAt: "desc" },
    label: (r) => r.title,
    toData: (input) => {
      if (input.status === "Sent" && !input.sentAt) input.sentAt = /* @__PURE__ */ new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      message: r.message ?? "",
      channel: r.channel,
      audience: r.audience,
      sentAt: dt(r.sentAt),
      status: r.status
    })
  },
  feedback: {
    model: "feedback",
    prefix: "FB",
    schema: import_zod2.z.object({
      residentId: ref,
      unitId: ref,
      subject: str,
      message: optStr,
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Pending")
    }),
    include: { resident: { include: { unit: true } }, unit: true },
    orderBy: { date: "desc" },
    label: (r) => r.subject,
    toData: async (input, tx) => {
      if (input.residentId && !input.unitId) {
        const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
        if (resident?.unitId) input.unitId = resident.unitId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      resident: r.resident?.name ?? "-",
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      subject: r.subject,
      message: r.message ?? "",
      date: dt(r.date),
      status: r.status
    })
  }
};

// apps/api/src/modules/push-worker.ts
var import_node_crypto3 = require("node:crypto");
var MAX_ATTEMPTS = 5;
var retryDelayMs = (attempt) => Math.min(1e3 * 2 ** attempt, 6e4);
async function deliverNextPush(db, send) {
  const lease = (0, import_node_crypto3.randomUUID)();
  const jobs = await db.$queryRaw`
    WITH candidate AS (
      SELECT "id" FROM "PushDelivery"
      WHERE (("status" IN ('PENDING', 'RETRY') AND "nextAttemptAt" <= CURRENT_TIMESTAMP)
        OR ("status" = 'PROCESSING' AND "lockedAt" < CURRENT_TIMESTAMP - INTERVAL '2 minutes'))
      ORDER BY "createdAt" FOR UPDATE SKIP LOCKED LIMIT 1
    )
    UPDATE "PushDelivery" AS job SET "status" = 'PROCESSING', "lockedAt" = CURRENT_TIMESTAMP,
      "leaseToken" = ${lease}, "attempts" = "attempts" + 1
    FROM candidate WHERE job."id" = candidate."id" RETURNING job.*
  `;
  const job = jobs[0];
  if (!job) return false;
  let delivered = false;
  if (job.attempts <= MAX_ATTEMPTS) {
    try {
      delivered = await send({ staffId: job.staffId, title: job.title, body: job.body, data: { ...job.data, deliveryId: job.id } });
    } catch {
    }
  }
  await db.pushDelivery.updateMany({
    where: { id: job.id, leaseToken: lease, status: "PROCESSING" },
    data: delivered ? { status: "SENT", sentAt: /* @__PURE__ */ new Date(), lockedAt: null, leaseToken: null, lastError: null } : { status: job.attempts >= MAX_ATTEMPTS ? "FAILED" : "RETRY", nextAttemptAt: new Date(Date.now() + retryDelayMs(job.attempts)), lockedAt: null, leaseToken: null, lastError: "PUSH_NOT_DELIVERED" }
  });
  return true;
}
function startPushWorker(db, send, intervalMs = 2e3) {
  let stopped = false;
  let pending;
  const timer = setInterval(() => {
    if (pending || stopped) return;
    pending = (async () => {
      for (let i = 0; i < 10 && !stopped; i++) if (!await deliverNextPush(db, send)) break;
    })().catch(() => console.error(JSON.stringify({ service: "notifications", error: "push_queue_unavailable" }))).finally(() => {
      pending = void 0;
    });
  }, intervalMs);
  timer.unref();
  return async () => {
    stopped = true;
    clearInterval(timer);
    await pending;
  };
}

// apps/api/src/notifications.ts
init_db();
init_push_notification();
var stopWorker = process.env.PUSH_WORKER_ENABLED !== "false" ? startPushWorker(prisma, sendPushToStaff) : void 0;
startService("notifications", notificationRoutes, communicationResources, stopWorker);
//# sourceMappingURL=notifications.cjs.map
