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
var codes_exports = {};
__export(codes_exports, {
  PAYMENT_CODE_PREFIX: () => PAYMENT_CODE_PREFIX,
  nextCode: () => nextCode
});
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
function serviceRequestScope(session) {
  if (!canReadServices(session)) return { id: { in: [] } };
  return canManageServices(session) ? {} : { workOrders: { some: { staff: { userId: session.user.id, status: "Active" } } } };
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
var session_exports = {};
__export(session_exports, {
  ADMIN_ROLES: () => ADMIN_ROLES,
  HttpError: () => HttpError,
  MANAGER_ROLES: () => MANAGER_ROLES,
  clientIp: () => clientIp,
  handle: () => handle,
  requireSession: () => requireSession
});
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
var import_client2, num, d, dt;
var init_format = __esm({
  "apps/api/src/shared/format.ts"() {
    "use strict";
    import_client2 = require("@prisma/client");
    init_date_time();
    num = (v) => v == null ? 0 : Number(v);
    d = (v) => v ? appDayjs(v).format("YYYY-MM-DD") : "-";
    dt = (v) => v ? formatAppTime(v, "YYYY-MM-DD hh:mm A") : "-";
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

// apps/api/src/modules/core/routes/health/route.ts
var route_exports3 = {};
__export(route_exports3, {
  GET: () => GET3,
  dynamic: () => dynamic3
});
async function GET3() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return import_server4.NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return import_server4.NextResponse.json({ status: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
var import_server4, dynamic3;
var init_route3 = __esm({
  "apps/api/src/modules/core/routes/health/route.ts"() {
    "use strict";
    import_server4 = require("next/server");
    init_db();
    dynamic3 = "force-dynamic";
  }
});

// apps/api/src/modules/core/routes/register/route.ts
var route_exports4 = {};
__export(route_exports4, {
  POST: () => POST2
});
var import_server5, import_zod, import_bcryptjs2, schema, POST2;
var init_route4 = __esm({
  "apps/api/src/modules/core/routes/register/route.ts"() {
    "use strict";
    import_server5 = require("next/server");
    import_zod = require("zod");
    import_bcryptjs2 = require("bcryptjs");
    init_db();
    init_codes();
    init_session();
    init_access_log();
    schema = import_zod.z.object({
      name: import_zod.z.string().trim().min(2, "Name is too short"),
      email: import_zod.z.string().trim().toLowerCase().email("Invalid email"),
      password: import_zod.z.string().min(6, "Password must be at least 6 characters")
    });
    POST2 = handle(async (req) => {
      const input = schema.parse(await req.json());
      if (await prisma.user.findUnique({ where: { email: input.email } })) {
        throw new HttpError(409, "An account with this email already exists");
      }
      const user = await prisma.$transaction(async (tx) => {
        const isFirst = await tx.user.count() === 0;
        const roleName = isFirst ? "Super Admin" : "Staff";
        const role = await tx.role.findUnique({ where: { name: roleName } }) ?? await tx.role.create({ data: { code: await nextCode(tx, "ROL"), name: roleName } });
        return tx.user.create({
          data: {
            code: await nextCode(tx, "USR"),
            name: input.name,
            email: input.email,
            password: await (0, import_bcryptjs2.hash)(input.password, 10),
            roleId: role.id,
            status: isFirst ? "Active" : "Pending"
          }
        });
      });
      await writeAccessLog(user.name, "Registered", clientIp(req));
      return import_server5.NextResponse.json({ ok: true, active: user.status === "Active" }, { status: 201 });
    });
  }
});

// apps/api/src/modules/core/routes/backup/route.ts
var route_exports5 = {};
__export(route_exports5, {
  GET: () => GET4,
  POST: () => POST3,
  dynamic: () => dynamic4
});
var import_server6, MODELS, db, dynamic4, GET4, POST3;
var init_route5 = __esm({
  "apps/api/src/modules/core/routes/backup/route.ts"() {
    "use strict";
    import_server6 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_access_log();
    MODELS = [
      "counter",
      "setting",
      "storedFile",
      "role",
      "user",
      "accessLog",
      "unitType",
      "residentType",
      "staffType",
      "documentType",
      "paymentMethod",
      "paymentType",
      "utilityBillType",
      "requestType",
      "building",
      "floor",
      "unit",
      "facility",
      "resident",
      "familyMember",
      "moveRequest",
      "invoice",
      "invoiceItem",
      "maintenanceFee",
      "utilityBill",
      "lateFee",
      "payment",
      "refund",
      "expense",
      "financialReport",
      "staff",
      "technician",
      "maintenanceRequest",
      "workOrder",
      "notification",
      "pushDelivery",
      "preventiveTask",
      "complaint",
      "parkingSlot",
      "vehicle",
      "guestParking",
      "parkingFee",
      "visitor",
      "visitorPass",
      "delivery",
      "visitorApproval",
      "amenity",
      "amenityBooking",
      "announcement",
      "notice",
      "broadcast",
      "feedback",
      "attendance",
      "shift",
      "document",
      "panorama"
    ];
    db = prisma;
    dynamic4 = "force-dynamic";
    GET4 = handle(async (req) => {
      const session = await requireSession(ADMIN_ROLES);
      const data = {};
      for (const model of MODELS) {
        const rows = await db[model].findMany();
        data[model] = model === "storedFile" ? rows.map((r) => ({ ...r, data: Buffer.from(r.data).toString("base64") })) : rows;
      }
      await writeAccessLog(session.user.name ?? "Unknown", "Downloaded backup", clientIp(req));
      const body4 = JSON.stringify({ app: "sky-haven", version: 1, exportedAt: appISOString(/* @__PURE__ */ new Date()), data });
      return new Response(body4, {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="sky-haven-backup-${appDayjs().format("YYYYMMDD-HHmm")}.json"`
        }
      });
    });
    POST3 = handle(async (req) => {
      const session = await requireSession(ADMIN_ROLES);
      const backup = await req.json().catch(() => null);
      if (!["sky-haven", "sky-heaven"].includes(backup?.app) || !backup?.data) throw new HttpError(400, "This is not a Sky Haven backup file");
      await prisma.$transaction(
        async (tx) => {
          await tx.workOrder.updateMany({ data: { followUpOfId: null } });
          for (const model of [...MODELS].reverse()) await tx[model].deleteMany();
          for (const model of MODELS) {
            let rows = backup.data[model] ?? [];
            if (model === "storedFile") rows = rows.map((r) => ({ ...r, data: Buffer.from(r.data, "base64") }));
            if (model === "workOrder") {
              const pending = [...rows];
              const restored = /* @__PURE__ */ new Set();
              while (pending.length) {
                const ready = pending.filter((r) => !r.followUpOfId || restored.has(r.followUpOfId));
                if (!ready.length) throw new HttpError(400, "Invalid task follow-up references in backup");
                await tx.workOrder.createMany({ data: ready });
                for (const row of ready) {
                  restored.add(row.id);
                  pending.splice(pending.indexOf(row), 1);
                }
              }
            } else if (rows.length) await tx[model].createMany({ data: rows });
          }
        },
        { timeout: 12e4, maxWait: 1e4 }
      );
      await writeAccessLog(session.user.name ?? "Unknown", "Restored backup", clientIp(req));
      return import_server6.NextResponse.json({ ok: true });
    });
  }
});

// apps/api/src/modules/core/routes/dashboard/route.ts
var route_exports6 = {};
__export(route_exports6, {
  GET: () => GET5,
  dynamic: () => dynamic5
});
function byMonth(rows, months) {
  const totals = Object.fromEntries(months.map((m) => [m, 0]));
  for (const r of rows) {
    const key = appDayjs(r.date).format("YYYY-MM");
    if (key in totals) totals[key] += num(r.amount);
  }
  return totals;
}
var import_server7, dynamic5, pctDiff, GET5;
var init_route6 = __esm({
  "apps/api/src/modules/core/routes/dashboard/route.ts"() {
    "use strict";
    import_server7 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_format();
    init_service_permissions();
    init_crud();
    dynamic5 = "force-dynamic";
    pctDiff = (now, before) => before === 0 ? now > 0 ? 100 : 0 : Math.round((now - before) / before * 100);
    GET5 = handle(async () => {
      const session = await requireSession();
      const serviceScope = serviceRequestScope(session);
      const now = appDayjs();
      const startOfMonth = now.startOf("month").toDate();
      const startOfLastMonth = now.subtract(1, "month").startOf("month").toDate();
      const since12 = now.subtract(11, "month").startOf("month").toDate();
      const months12 = Array.from({ length: 12 }, (_, i) => now.subtract(11 - i, "month").format("YYYY-MM"));
      const months6 = months12.slice(-6);
      const [
        totalUnits,
        occupiedUnits,
        activeResidents,
        newResidentsThisMonth,
        newResidentsLastMonth,
        unpaidInvoices,
        openMaintenance,
        urgentMaintenance,
        maintThisMonth,
        maintLastMonth,
        invoices,
        utilities,
        maintFees,
        parkingFees,
        lateFees,
        payments,
        expenses,
        invoiceStatuses,
        unitStatuses,
        maintRecent,
        ctx
      ] = await Promise.all([
        prisma.unit.count(),
        prisma.unit.count({ where: { status: "Occupied" } }),
        prisma.resident.count({ where: { status: "Active" } }),
        prisma.resident.count({ where: { createdAt: { gte: startOfMonth } } }),
        prisma.resident.count({ where: { createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }),
        prisma.invoice.findMany({ where: { status: "Unpaid" }, select: { dueDate: true } }),
        prisma.maintenanceRequest.count({ where: { ...serviceScope, status: { in: ["Open", "Pending", "In Progress"] } } }),
        prisma.maintenanceRequest.count({ where: { ...serviceScope, status: { in: ["Open", "Pending", "In Progress"] }, priority: { in: ["High", "Urgent"] } } }),
        prisma.maintenanceRequest.count({ where: { ...serviceScope, createdAt: { gte: startOfMonth } } }),
        prisma.maintenanceRequest.count({ where: { ...serviceScope, createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }),
        prisma.invoice.findMany({ where: { issueDate: { gte: since12 }, status: { not: "Cancelled" } }, select: { amount: true, issueDate: true } }),
        prisma.utilityBill.findMany({ where: { dueDate: { gte: since12 } }, select: { amount: true, dueDate: true } }),
        prisma.maintenanceFee.findMany({ where: { dueDate: { gte: since12 } }, select: { amount: true, dueDate: true } }),
        prisma.parkingFee.findMany({ where: { date: { gte: since12 } }, select: { amount: true, date: true } }),
        prisma.lateFee.findMany({ where: { createdAt: { gte: since12 } }, select: { amount: true, createdAt: true } }),
        prisma.payment.findMany({ where: { date: { gte: since12 }, status: "Completed" }, select: { amount: true, date: true } }),
        prisma.expense.findMany({ where: { date: { gte: since12 }, status: { not: "Cancelled" } }, select: { amount: true, date: true, category: true } }),
        prisma.invoice.findMany({ select: { status: true, dueDate: true } }),
        prisma.unit.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.maintenanceRequest.findMany({ where: { ...serviceScope, createdAt: { gte: startOfLastMonth } }, select: { status: true, createdAt: true } }),
        getFormatCtx()
      ]);
      const overdue = unpaidInvoices.filter((i) => appDayjs(i.dueDate).isBefore(now, "day")).length;
      const occupancy2 = totalUnits ? Math.round(occupiedUnits / totalUnits * 100) : 0;
      const inv = byMonth(invoices.map((i) => ({ amount: i.amount, date: i.issueDate })), months12);
      const utl = byMonth(utilities.map((u) => ({ amount: u.amount, date: u.dueDate })), months12);
      const mf = byMonth(maintFees.map((m) => ({ amount: m.amount, date: m.dueDate })), months12);
      const other = byMonth(
        [...parkingFees, ...lateFees.map((l) => ({ amount: l.amount, date: l.createdAt }))],
        months12
      );
      const income = byMonth(payments, months6);
      const expenseGroup = (cats) => byMonth(expenses.filter((e) => cats ? cats.includes(e.category) : !["Maintenance", "Utilities", "Salaries", "Marketing"].includes(e.category)), months12);
      const exp = {
        maintenance: expenseGroup(["Maintenance"]),
        utilities: expenseGroup(["Utilities"]),
        salary: expenseGroup(["Salaries"]),
        marketing: expenseGroup(["Marketing"]),
        other: expenseGroup(null)
      };
      const expense = byMonth(expenses, months6);
      const statusCounts = { Paid: 0, Pending: 0, Overdue: 0, Cancelled: 0 };
      for (const i of invoiceStatuses) {
        if (i.status === "Paid") statusCounts.Paid++;
        else if (i.status === "Cancelled") statusCounts.Cancelled++;
        else if (appDayjs(i.dueDate).isBefore(now, "day")) statusCounts.Overdue++;
        else statusCounts.Pending++;
      }
      const thisMonth = now.format("YYYY-MM");
      const lastMonth = now.subtract(1, "month").format("YYYY-MM");
      const revenueNow = income[thisMonth] ?? 0;
      const revenueBefore = byMonth(payments, [lastMonth])[lastMonth];
      const completionRate = (from, to) => {
        const rows = maintRecent.filter((m) => m.createdAt >= from && (!to || m.createdAt < to) && m.status !== "Cancelled");
        return rows.length ? Math.round(rows.filter((m) => m.status === "Completed").length / rows.length * 1e3) / 10 : null;
      };
      const efficiencyNow = completionRate(startOfMonth);
      const efficiencyBefore = completionRate(startOfLastMonth, startOfMonth);
      return import_server7.NextResponse.json({
        unitStatus: Object.fromEntries(unitStatuses.map((u) => [u.status, u._count._all])),
        reports: {
          occupancy: { rate: totalUnits ? Math.round(occupiedUnits / totalUnits * 1e3) / 10 : 0, occupied: occupiedUnits, total: totalUnits },
          revenue: { value: money(revenueNow, ctx), diff: pctDiff(revenueNow, revenueBefore) },
          efficiency: {
            rate: efficiencyNow,
            diff: efficiencyNow != null && efficiencyBefore != null ? Math.round((efficiencyNow - efficiencyBefore) * 10) / 10 : null
          }
        },
        stats: {
          occupancy_rate: { value: `${occupancy2}%`, diff: 0, description: `${occupiedUnits} of ${totalUnits} units occupied` },
          pending_payments: { value: String(unpaidInvoices.length), diff: 0, description: `${overdue} overdue` },
          maintenance_tickets: {
            value: String(openMaintenance),
            diff: pctDiff(maintThisMonth, maintLastMonth),
            description: `${urgentMaintenance} high priority, ${openMaintenance - urgentMaintenance} normal`
          },
          active_residents: {
            value: String(activeResidents),
            diff: pctDiff(newResidentsThisMonth, newResidentsLastMonth),
            description: `${newResidentsThisMonth} new this month`
          }
        },
        billingData: months12.map((m) => ({
          name: appDayjs(`${m}-01`).format("MMM"),
          bills: inv[m],
          utilities: utl[m],
          maintenance: mf[m],
          other: other[m]
        })),
        financeData: months6.map((m) => ({ name: appDayjs(`${m}-01`).format("MMM"), income: income[m], expense: expense[m] })),
        expenseData: months12.map((m) => ({
          name: appDayjs(`${m}-01`).format("MMM"),
          maintenance: exp.maintenance[m],
          utilities: exp.utilities[m],
          salary: exp.salary[m],
          marketing: exp.marketing[m],
          other: exp.other[m]
        })),
        invoiceStatus: Object.entries(statusCounts).map(([name, value]) => ({ name, value }))
      });
    });
  }
});

// apps/api/src/modules/core/routes/buildings/[id]/layout/route.ts
var route_exports7 = {};
__export(route_exports7, {
  PUT: () => PUT2
});
var import_server8, import_zod2, cell, schema2, PUT2;
var init_route7 = __esm({
  "apps/api/src/modules/core/routes/buildings/[id]/layout/route.ts"() {
    "use strict";
    import_server8 = require("next/server");
    import_zod2 = require("zod");
    init_db();
    init_session();
    init_access_log();
    cell = import_zod2.z.number().min(0).max(200);
    schema2 = import_zod2.z.object({
      layoutCols: import_zod2.z.number().int().min(1).max(60),
      layoutRows: import_zod2.z.number().int().min(1).max(60),
      floorHeight: import_zod2.z.number().min(1).max(20),
      units: import_zod2.z.array(
        import_zod2.z.object({
          id: import_zod2.z.string(),
          // null clears the position so the unit is auto-arranged again
          x: cell.nullable(),
          y: cell.nullable(),
          w: import_zod2.z.number().min(0.5).max(60),
          d: import_zod2.z.number().min(0.5).max(60)
        })
      )
    });
    PUT2 = handle(async (req, { params }) => {
      const session = await requireSession(MANAGER_ROLES);
      const input = schema2.parse(await req.json());
      const building = await prisma.building.findUnique({ where: { id: params.id }, select: { id: true, name: true } });
      if (!building) throw new HttpError(404, "Building not found");
      const ids = input.units.map((u) => u.id);
      const owned = await prisma.unit.count({ where: { id: { in: ids }, buildingId: building.id } });
      if (owned !== ids.length) throw new HttpError(400, "Some units do not belong to this building");
      await prisma.$transaction([
        prisma.building.update({
          where: { id: building.id },
          data: { layoutCols: input.layoutCols, layoutRows: input.layoutRows, floorHeight: input.floorHeight }
        }),
        ...input.units.map(
          (u) => prisma.unit.update({ where: { id: u.id }, data: { layoutX: u.x, layoutY: u.y, layoutW: u.w, layoutD: u.d } })
        )
      ]);
      await writeAccessLog(session.user.name ?? "Unknown", `Updated 3D layout: ${building.name}`, clientIp(req));
      return import_server8.NextResponse.json({ ok: true });
    });
  }
});

// apps/api/src/modules/core/routes/buildings/[id]/scene/route.ts
var route_exports8 = {};
__export(route_exports8, {
  GET: () => GET6,
  dynamic: () => dynamic6
});
var import_server9, dynamic6, OPEN_WORK, OPEN_COMPLAINT, UNPAID, GET6;
var init_route8 = __esm({
  "apps/api/src/modules/core/routes/buildings/[id]/scene/route.ts"() {
    "use strict";
    import_server9 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_crud();
    init_format();
    init_service_permissions();
    dynamic6 = "force-dynamic";
    OPEN_WORK = ["Open", "Pending", "In Progress"];
    OPEN_COMPLAINT = ["Pending", "In Progress"];
    UNPAID = ["Unpaid", "Overdue"];
    GET6 = handle(async (_req, { params }) => {
      const session = await requireSession();
      const ctx = await getFormatCtx();
      const today = appDayjs().startOf("day");
      const building = await prisma.building.findUnique({
        where: { id: params.id },
        include: {
          modelFile: { select: { id: true, name: true } },
          panoramas: { where: { unitId: null }, include: { file: { select: { id: true } } } },
          floors: { orderBy: { level: "asc" } },
          units: {
            orderBy: { unitNumber: "asc" },
            include: {
              unitType: true,
              residents: { where: { status: "Active" }, include: { residentType: true } },
              invoices: { where: { status: { in: UNPAID } }, orderBy: { dueDate: "asc" } },
              maintenanceFees: { where: { status: { in: UNPAID } }, orderBy: { dueDate: "asc" } },
              utilityBills: { where: { status: { in: UNPAID } }, include: { type: true }, orderBy: { dueDate: "asc" } },
              maintenance: { where: { ...serviceRequestScope(session), status: { in: OPEN_WORK } }, include: { technician: true }, orderBy: { date: "desc" } },
              complaints: { where: { ...canManageServices(session) ? {} : { id: { in: [] } }, status: { in: OPEN_COMPLAINT } }, orderBy: { date: "desc" } },
              panoramas: { include: { file: { select: { id: true } } } }
            }
          }
        }
      });
      if (!building) throw new HttpError(404, "Building not found");
      const bill = (kind, b, label) => {
        const overdue = appDayjs(b.dueDate).isBefore(today);
        return {
          kind,
          id: b.id,
          code: b.code,
          label,
          amount: money(b.amount, ctx),
          amountValue: num(b.amount),
          dueDate: d(b.dueDate),
          status: b.status === "Unpaid" && overdue ? "Overdue" : b.status,
          overdue
        };
      };
      const units = building.units.map((u) => {
        const bills = [
          ...u.invoices.map((i) => bill("invoice", i, "Invoice")),
          ...u.maintenanceFees.map((m) => bill("maintenance-fee", m, `Maintenance fee ${m.month}`)),
          ...u.utilityBills.map((b) => bill("utility-bill", b, `${b.type?.name ?? "Utility"} ${b.month}`))
        ];
        const totalDue = bills.reduce((s, b) => s + b.amountValue, 0);
        return {
          id: u.id,
          floorId: u.floorId,
          buildingName: building.name,
          floorName: building.floors.find((floor) => floor.id === u.floorId)?.name ?? "-",
          unitNumber: u.unitNumber,
          status: u.status,
          type: u.unitType?.name ?? "-",
          size: u.size,
          bedrooms: u.bedrooms,
          bathrooms: u.bathrooms,
          monthlyFee: money(u.monthlyFee, ctx),
          isServiceApartment: u.unitType?.isServiceApartment ?? false,
          isOffice: u.unitType?.isOffice ?? false,
          layout: u.layoutX != null && u.layoutY != null ? { x: u.layoutX, y: u.layoutY, w: u.layoutW, d: u.layoutD } : null,
          residents: u.residents.map((r) => ({ id: r.id, name: r.name, phone: r.phone ?? "-", type: r.residentType?.name ?? "-" })),
          bills,
          totalDue: money(totalDue, ctx),
          maintenance: u.maintenance.map((m) => ({
            id: m.id,
            code: m.code,
            category: m.category,
            priority: m.priority,
            status: m.status,
            date: d(m.date),
            technician: m.technician?.name ?? "Unassigned"
          })),
          complaints: u.complaints.map((c) => ({ id: c.id, code: c.code, subject: c.subject, status: c.status, date: d(c.date) })),
          panoramas: u.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.file.id}` })),
          flags: {
            unpaid: bills.length,
            overdue: bills.some((b) => b.overdue),
            maintenance: u.maintenance.length,
            urgent: u.maintenance.some((m) => m.priority === "High" || m.priority === "Urgent"),
            complaints: u.complaints.length
          }
        };
      });
      const count = (status) => units.filter((u) => u.status === status).length;
      return import_server9.NextResponse.json({
        building: {
          id: building.id,
          code: building.code,
          name: building.name,
          layoutCols: building.layoutCols,
          layoutRows: building.layoutRows,
          floorHeight: building.floorHeight,
          modelScale: building.modelScale,
          modelKind: building.modelKind,
          modelOverlay: building.modelOverlay,
          modelUrl: building.modelFile ? `/api/files/${building.modelFile.id}` : null,
          modelFileName: building.modelFile?.name ?? null,
          panoramas: building.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.file.id}` }))
        },
        floors: building.floors.map((f) => ({ id: f.id, name: f.name, level: f.level, type: f.type })),
        units,
        summary: {
          total: units.length,
          Occupied: count("Occupied"),
          Available: count("Available"),
          Maintenance: count("Maintenance"),
          Reserved: count("Reserved"),
          residents: units.reduce((s, u) => s + u.residents.length, 0),
          unpaidUnits: units.filter((u) => u.flags.unpaid > 0).length,
          maintenanceUnits: units.filter((u) => u.flags.maintenance > 0).length
        }
      });
    });
  }
});

// apps/api/src/modules/core/routes/files/route.ts
var route_exports9 = {};
__export(route_exports9, {
  POST: () => POST4
});
var import_server10, MAX_BYTES, POST4;
var init_route9 = __esm({
  "apps/api/src/modules/core/routes/files/route.ts"() {
    "use strict";
    import_server10 = require("next/server");
    init_db();
    init_session();
    MAX_BYTES = 200 * 1024 * 1024;
    POST4 = handle(async (req) => {
      await requireSession();
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new HttpError(400, "No file uploaded");
      if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 200 MB");
      const stored = await prisma.storedFile.create({
        data: {
          name: file.name,
          mimeType: file.type || (file.name.toLowerCase().endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream"),
          size: file.size,
          data: Buffer.from(await file.arrayBuffer())
        },
        select: { id: true, name: true, size: true, mimeType: true }
      });
      return import_server10.NextResponse.json(stored, { status: 201 });
    });
  }
});

// apps/api/src/modules/core/routes/files/[id]/route.ts
var route_exports10 = {};
__export(route_exports10, {
  GET: () => GET7
});
var GET7;
var init_route10 = __esm({
  "apps/api/src/modules/core/routes/files/[id]/route.ts"() {
    "use strict";
    init_db();
    init_session();
    GET7 = handle(async (req, { params }) => {
      await requireSession();
      const file = await prisma.storedFile.findUnique({ where: { id: params.id } });
      if (!file) throw new HttpError(404, "File not found");
      return new Response(new Uint8Array(file.data), {
        headers: {
          "Content-Type": file.mimeType,
          "Content-Length": String(file.size),
          "Content-Disposition": `${new URL(req.url).searchParams.get("download") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
          "Cache-Control": "private, max-age=3600"
        }
      });
    });
  }
});

// apps/api/src/modules/core/routes/settings/[key]/route.ts
var route_exports11 = {};
__export(route_exports11, {
  GET: () => GET8,
  PUT: () => PUT3,
  dynamic: () => dynamic7
});
var import_server11, import_zod3, KEYS, checkKey, dynamic7, GET8, PUT3;
var init_route11 = __esm({
  "apps/api/src/modules/core/routes/settings/[key]/route.ts"() {
    "use strict";
    import_server11 = require("next/server");
    import_zod3 = require("zod");
    init_db();
    init_session();
    init_access_log();
    KEYS = ["company-profile", "condo-info", "currency-tax", "notification-settings", "unit-status-colors"];
    checkKey = (key) => {
      if (!KEYS.includes(key)) throw new HttpError(404, `Unknown setting "${key}"`);
    };
    dynamic7 = "force-dynamic";
    GET8 = handle(async (_req, { params }) => {
      await requireSession();
      checkKey(params.key);
      const setting = await prisma.setting.findUnique({ where: { key: params.key } });
      return import_server11.NextResponse.json(setting?.value ?? {});
    });
    PUT3 = handle(async (req, { params }) => {
      const session = await requireSession(MANAGER_ROLES);
      checkKey(params.key);
      const value = import_zod3.z.record(import_zod3.z.unknown()).parse(await req.json());
      const saved = await prisma.setting.upsert({
        where: { key: params.key },
        create: { key: params.key, value },
        update: { value }
      });
      await writeAccessLog(session.user.name ?? "Unknown", `Updated settings: ${params.key}`, clientIp(req));
      return import_server11.NextResponse.json(saved.value);
    });
  }
});

// apps/api/src/modules/core/routes/server-info/route.ts
var route_exports12 = {};
__export(route_exports12, {
  GET: () => GET9,
  dynamic: () => dynamic8
});
function lanRank(ip) {
  const [a, b] = ip.split(".").map(Number);
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  if (a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254) return -1;
  return 3;
}
var import_node_os, import_server12, dynamic8, VIRTUAL, GET9;
var init_route12 = __esm({
  "apps/api/src/modules/core/routes/server-info/route.ts"() {
    "use strict";
    import_node_os = __toESM(require("node:os"));
    import_server12 = require("next/server");
    init_session();
    dynamic8 = "force-dynamic";
    VIRTUAL = /vEthernet|virtual|vmware|vbox|hyper-?v|wsl|docker|loopback|tap|tun|outline|tailscale|zerotier|hamachi|bluetooth/i;
    GET9 = handle(async (req) => {
      await requireSession();
      const host = req.headers.get("host") ?? "";
      const port = host.includes(":") ? host.split(":").pop() : process.env.PORT || "80";
      const wifi = (name) => /wi-?fi|wlan|wireless/i.test(name) ? 0 : 1;
      const addresses = Object.entries(import_node_os.default.networkInterfaces()).flatMap(([name, list]) => (list ?? []).map((i) => ({ name, ...i }))).filter((i) => i.family === "IPv4" && !i.internal && !VIRTUAL.test(i.name) && lanRank(i.address) >= 0).sort((x, y) => lanRank(x.address) - lanRank(y.address) || wifi(x.name) - wifi(y.name)).map((i) => ({ name: i.name, url: `http://${i.address}${port === "80" ? "" : `:${port}`}` }));
      return import_server12.NextResponse.json({ port, addresses });
    });
  }
});

// apps/api/src/shared/routes/reports/[type]/route.ts
var route_exports13 = {};
__export(route_exports13, {
  GET: () => GET10,
  dynamic: () => dynamic9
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
    const z13 = slots.filter((s) => s.zone === zone);
    const occupied = z13.filter((s) => s.status === "Occupied").length;
    return {
      id: zone,
      code: `PRK-${zone.replace(/\W+/g, "").toUpperCase()}`,
      title: `${zone} Parking Usage`,
      period,
      totalSlots: z13.length,
      occupied,
      status: z13.length && occupied / z13.length >= 0.85 ? "High Demand" : "Normal"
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
var import_server13, dynamic9, lastMonths, inMonth, pct, REPORTS, GET10;
var init_route13 = __esm({
  "apps/api/src/shared/routes/reports/[type]/route.ts"() {
    "use strict";
    import_server13 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_crud();
    init_format();
    init_service_permissions();
    dynamic9 = "force-dynamic";
    lastMonths = (n) => Array.from({ length: n }, (_, i) => appDayjs().subtract(i, "month").startOf("month"));
    inMonth = (m) => ({ gte: m.toDate(), lt: m.add(1, "month").toDate() });
    pct = (a, b) => b ? `${(a / b * 100).toFixed(1)}%` : "0%";
    REPORTS = { occupancy, maintenance, parking, payment, visitor };
    GET10 = handle(async (_req, { params }) => {
      const session = await requireSession();
      if (params.type === "maintenance" && (!canManageServices(session) || !session.user.permissions?.includes("reports"))) throw new HttpError(403, "Maintenance reporting permission required");
      const report = REPORTS[params.type];
      if (!report) throw new HttpError(404, `Unknown report "${params.type}"`);
      return import_server13.NextResponse.json(await report());
    });
  }
});

// apps/api/src/modules/core/services/mobile-auth.ts
function issueToken(residentId, passwordHash) {
  const payload = { sub: residentId, pv: fingerprint(passwordHash), exp: Math.floor(Date.now() / 1e3) + TTL_SECONDS, kind: "resident" };
  const body4 = b64(JSON.stringify(payload));
  return `${body4}.${b64(sign(body4))}`;
}
function issueStaffToken(staffId, passwordHash) {
  const payload = { sub: staffId, pv: fingerprint(passwordHash), iat: Math.floor(Date.now() / 1e3), exp: Math.floor(Date.now() / 1e3) + TTL_SECONDS, kind: "staff" };
  const body4 = b64(JSON.stringify(payload));
  return `${body4}.${b64(sign(body4))}`;
}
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
function staffProfileOf(r) {
  return {
    id: r.staff.id,
    code: r.staff.code,
    name: r.staff.name,
    email: r.staff.email,
    phone: r.staff.phone,
    position: r.staff.position,
    department: r.staff.department,
    status: r.staff.status
  };
}
function profileOf(r) {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    phone: r.phone,
    email: r.email,
    type: r.residentType?.name ?? null,
    unit: r.unit ? { id: r.unit.id, number: r.unit.unitNumber, floor: r.unit.floor?.name ?? null, building: r.unit.building?.name ?? null } : null
  };
}
var import_node_crypto, TTL_SECONDS, secret, b64, sign, fingerprint, normalizePhone, residentInclude;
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
    b64 = (buf) => Buffer.from(buf).toString("base64url");
    sign = (data) => (0, import_node_crypto.createHmac)("sha256", secret()).update(data).digest();
    fingerprint = (passwordHash) => (0, import_node_crypto.createHash)("sha256").update(passwordHash).digest("base64url").slice(0, 16);
    normalizePhone = (v) => {
      const digits = v.replace(/\D/g, "");
      return digits.startsWith("959") ? `0${digits.slice(2)}` : digits;
    };
    residentInclude = { unit: { include: { floor: true, building: true } }, residentType: true };
  }
});

// apps/api/src/modules/core/routes/mobile/login/route.ts
var route_exports14 = {};
__export(route_exports14, {
  POST: () => POST5,
  dynamic: () => dynamic10
});
var import_server14, import_zod4, import_bcryptjs3, dynamic10, body, POST5;
var init_route14 = __esm({
  "apps/api/src/modules/core/routes/mobile/login/route.ts"() {
    "use strict";
    import_server14 = require("next/server");
    import_zod4 = require("zod");
    import_bcryptjs3 = require("bcryptjs");
    init_db();
    init_session();
    init_access_log();
    init_mobile_auth();
    dynamic10 = "force-dynamic";
    body = import_zod4.z.object({ phone: import_zod4.z.string().trim().min(1, "Enter your phone number"), password: import_zod4.z.string().min(1, "Enter your password") });
    POST5 = handle(async (req) => {
      const { phone, password } = body.parse(await req.json());
      const wanted = normalizePhone(phone);
      const candidates = await prisma.resident.findMany({ where: { appPassword: { not: null }, phone: { not: null } }, include: residentInclude });
      const resident = candidates.find((r) => normalizePhone(r.phone) === wanted);
      const ip = clientIp(req);
      if (!resident || resident.status !== "Active" || !await (0, import_bcryptjs3.compare)(password, resident.appPassword)) {
        await writeAccessLog(resident?.name ?? phone, "Failed Mobile Login", ip, "Failed");
        throw new HttpError(401, "Wrong phone number or password");
      }
      await prisma.resident.update({ where: { id: resident.id }, data: { lastAppLogin: /* @__PURE__ */ new Date() } });
      await writeAccessLog(resident.name, "Mobile Login", ip, "Success");
      return import_server14.NextResponse.json({ token: issueToken(resident.id, resident.appPassword), resident: profileOf(resident) });
    });
  }
});

// apps/api/src/modules/core/routes/mobile/me/route.ts
var route_exports15 = {};
__export(route_exports15, {
  GET: () => GET11,
  dynamic: () => dynamic11
});
var import_server15, dynamic11, GET11;
var init_route15 = __esm({
  "apps/api/src/modules/core/routes/mobile/me/route.ts"() {
    "use strict";
    import_server15 = require("next/server");
    init_session();
    init_mobile_auth();
    dynamic11 = "force-dynamic";
    GET11 = handle(async (req) => import_server15.NextResponse.json(profileOf(await requireResident(req))));
  }
});

// apps/api/src/modules/core/routes/mobile/password/route.ts
var route_exports16 = {};
__export(route_exports16, {
  POST: () => POST6,
  dynamic: () => dynamic12
});
var import_server16, import_zod5, import_bcryptjs4, dynamic12, body2, POST6;
var init_route16 = __esm({
  "apps/api/src/modules/core/routes/mobile/password/route.ts"() {
    "use strict";
    import_server16 = require("next/server");
    import_zod5 = require("zod");
    import_bcryptjs4 = require("bcryptjs");
    init_db();
    init_session();
    init_mobile_auth();
    dynamic12 = "force-dynamic";
    body2 = import_zod5.z.object({ current: import_zod5.z.string().min(1, "Enter your current password"), next: import_zod5.z.string().min(6, "New password needs at least 6 characters") });
    POST6 = handle(async (req) => {
      const resident = await requireResident(req);
      const { current, next } = body2.parse(await req.json());
      if (!await (0, import_bcryptjs4.compare)(current, resident.appPassword)) throw new HttpError(400, "Current password is wrong");
      const appPassword = await (0, import_bcryptjs4.hash)(next, 10);
      await prisma.resident.update({ where: { id: resident.id }, data: { appPassword } });
      return import_server16.NextResponse.json({ token: issueToken(resident.id, appPassword) });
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
var OPEN;
var init_mobile_bills = __esm({
  "apps/api/src/modules/finance/services/mobile-bills.ts"() {
    "use strict";
    init_date_time();
    init_db();
    init_crud();
    init_format();
    init_session();
    OPEN = ["Unpaid", "Overdue", "Partial"];
  }
});

// apps/api/src/modules/core/routes/mobile/home/route.ts
var route_exports17 = {};
__export(route_exports17, {
  GET: () => GET12,
  dynamic: () => dynamic13
});
var import_server17, dynamic13, GET12;
var init_route17 = __esm({
  "apps/api/src/modules/core/routes/mobile/home/route.ts"() {
    "use strict";
    import_server17 = require("next/server");
    init_date_time();
    init_db();
    init_session();
    init_mobile_auth();
    init_mobile_bills();
    dynamic13 = "force-dynamic";
    GET12 = handle(async (req) => {
      const resident = await requireResident(req);
      const unitId = resident.unitId;
      const today = appDayjs().startOf("day").toDate();
      const [announcement, bills, invites, bookings, requests] = await Promise.all([
        prisma.announcement.findFirst({ where: { status: "Active" }, orderBy: [{ date: "desc" }] }),
        unitId ? unitBills(unitId) : null,
        unitId ? prisma.visitorPass.count({ where: { hostUnitId: unitId, status: "Active", validTo: { gte: today } } }) : 0,
        prisma.amenityBooking.count({ where: { residentId: resident.id, startAt: { gte: /* @__PURE__ */ new Date() }, status: { notIn: ["Cancelled", "Rejected"] } } }),
        unitId ? prisma.maintenanceRequest.count({ where: { unitId, status: { in: ["Pending", "Open", "In Progress"] } } }) : 0
      ]);
      return import_server17.NextResponse.json({
        resident: profileOf(resident),
        announcement: announcement ? { title: announcement.title, content: announcement.content } : null,
        totalDueText: bills?.totalDueText ?? null,
        unpaidBills: bills?.bills.filter((b) => b.status !== "Paid").length ?? 0,
        upcomingInvites: invites,
        upcomingBookings: bookings,
        openRequests: requests
      });
    });
  }
});

// apps/api/src/modules/core/routes/mobile/staff-login/route.ts
var route_exports18 = {};
__export(route_exports18, {
  POST: () => POST7,
  dynamic: () => dynamic14
});
var import_server18, import_zod6, import_bcryptjs5, dynamic14, body3, POST7;
var init_route18 = __esm({
  "apps/api/src/modules/core/routes/mobile/staff-login/route.ts"() {
    "use strict";
    import_server18 = require("next/server");
    import_zod6 = require("zod");
    import_bcryptjs5 = require("bcryptjs");
    init_db();
    init_session();
    init_access_log();
    init_mobile_auth();
    dynamic14 = "force-dynamic";
    body3 = import_zod6.z.object({
      code: import_zod6.z.string().trim().min(1, "Please Add Code Field"),
      password: import_zod6.z.string().min(1, "Please Add Password Field")
    });
    POST7 = handle(async (req) => {
      const parsed = body3.safeParse(await req.json().catch(() => ({})));
      if (!parsed.success) {
        const fieldErrors = {};
        for (const issue of parsed.error.issues) {
          const field = String(issue.path[0] ?? "body");
          if (!fieldErrors[field]) {
            fieldErrors[field] = field === "code" ? "Please Add Code Field" : field === "password" ? "Please Add Password Field" : issue.message;
          }
        }
        return import_server18.NextResponse.json({ error: "Validation failed", fieldErrors }, { status: 400 });
      }
      const { code, password } = parsed.data;
      const rawInput = code.trim();
      const upperCode = rawInput.toUpperCase();
      const lowerInput = rawInput.toLowerCase();
      const normalized = normalizePhone(rawInput);
      const staff = await prisma.staff.findFirst({
        where: {
          status: "Active",
          OR: [
            { code: upperCode },
            { email: lowerInput },
            { phone: rawInput },
            ...normalized ? [{ phone: { contains: normalized } }] : []
          ]
        }
      });
      const valid = staff && !!staff.mobilePassword && await (0, import_bcryptjs5.compare)(password, staff.mobilePassword);
      if (!staff || !valid || !staff.mobilePassword) {
        await writeAccessLog(staff?.name ?? rawInput, "Failed Staff Mobile Login", clientIp(req), "Failed");
        throw new HttpError(401, "Wrong staff code/phone or password");
      }
      await prisma.staff.update({ where: { id: staff.id }, data: { lastMobileLogin: /* @__PURE__ */ new Date() } });
      await writeAccessLog(staff.name, "Staff Mobile Login", clientIp(req), "Success");
      return import_server18.NextResponse.json({ token: issueStaffToken(staff.id, staff.mobilePassword), staff: staffProfileOf({ staff }) });
    });
  }
});

// apps/api/src/modules/core/routes/mobile/staff-logout/route.ts
var route_exports19 = {};
__export(route_exports19, {
  POST: () => POST8,
  dynamic: () => dynamic15
});
var import_server19, dynamic15, POST8;
var init_route19 = __esm({
  "apps/api/src/modules/core/routes/mobile/staff-logout/route.ts"() {
    "use strict";
    import_server19 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    dynamic15 = "force-dynamic";
    POST8 = handle(async (req) => {
      const { staff } = await requireStaff(req);
      await prisma.staff.update({
        where: { id: staff.id },
        data: { mobileLogoutAt: /* @__PURE__ */ new Date() }
      });
      return import_server19.NextResponse.json({ ok: true, message: "Staff logged out successfully" });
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

// apps/api/src/modules/core.ts
var coreRoutes = [
  ...resourceRoutes,
  route("/api/health", () => Promise.resolve().then(() => (init_route3(), route_exports3))),
  route("/api/register", () => Promise.resolve().then(() => (init_route4(), route_exports4))),
  route("/api/backup", () => Promise.resolve().then(() => (init_route5(), route_exports5))),
  route("/api/dashboard", () => Promise.resolve().then(() => (init_route6(), route_exports6))),
  route("/api/buildings/[id]/layout", () => Promise.resolve().then(() => (init_route7(), route_exports7))),
  route("/api/buildings/[id]/scene", () => Promise.resolve().then(() => (init_route8(), route_exports8))),
  route("/api/files", () => Promise.resolve().then(() => (init_route9(), route_exports9))),
  route("/api/files/[id]", () => Promise.resolve().then(() => (init_route10(), route_exports10))),
  route("/api/settings/[key]", () => Promise.resolve().then(() => (init_route11(), route_exports11))),
  route("/api/server-info", () => Promise.resolve().then(() => (init_route12(), route_exports12))),
  route("/api/reports/[type]", () => Promise.resolve().then(() => (init_route13(), route_exports13))),
  route("/api/mobile/login", () => Promise.resolve().then(() => (init_route14(), route_exports14))),
  route("/api/mobile/me", () => Promise.resolve().then(() => (init_route15(), route_exports15))),
  route("/api/mobile/password", () => Promise.resolve().then(() => (init_route16(), route_exports16))),
  route("/api/mobile/home", () => Promise.resolve().then(() => (init_route17(), route_exports17))),
  route("/api/mobile/staff-login", () => Promise.resolve().then(() => (init_route18(), route_exports18))),
  route("/api/mobile/staff-logout", () => Promise.resolve().then(() => (init_route19(), route_exports19)))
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
      const dynamic16 = /^\[([^\]]+)\]$/.exec(segments[i]);
      if (dynamic16) params[dynamic16[1]] = decodeURIComponent(parts[i]);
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

// apps/api/src/modules/core/resources/property.ts
var import_zod8 = require("zod");
var import_client3 = require("@prisma/client");

// apps/api/src/shared/zod.ts
var import_zod7 = require("zod");
init_date_time();
var empty = import_zod7.z.union([import_zod7.z.literal(""), import_zod7.z.null(), import_zod7.z.undefined()]);
var str = import_zod7.z.string().trim().min(1, "Required");
var optStr = import_zod7.z.string().trim().nullish().transform((v) => v ? v : null);
var ref = optStr;
var date = import_zod7.z.preprocess((v) => {
  if (typeof v === "string" && v.trim()) {
    try {
      return appDayjs(v).toDate();
    } catch {
      return v;
    }
  }
  return v;
}, import_zod7.z.coerce.date());
var optDate = import_zod7.z.union([empty, date]).transform((v) => v instanceof Date ? v : null);
var money2 = import_zod7.z.coerce.number().min(0, "Must be 0 or more");
var optMoney = import_zod7.z.union([empty, import_zod7.z.coerce.number().min(0)]).transform((v) => typeof v === "number" ? v : null);
var int = import_zod7.z.coerce.number().int();
var optInt = import_zod7.z.union([empty, import_zod7.z.coerce.number().int()]).transform((v) => typeof v === "number" ? v : null);
var optNum = import_zod7.z.union([empty, import_zod7.z.coerce.number()]).transform((v) => typeof v === "number" ? v : null);
var bool = import_zod7.z.coerce.boolean();

// apps/api/src/modules/core/resources/property.ts
init_format();

// apps/api/src/modules/core/resources/files.ts
async function deleteFileIfUnused(tx, fileId) {
  if (!fileId) return;
  const [buildings, documents, panoramas] = await Promise.all([
    tx.building.count({ where: { modelFileId: fileId } }),
    tx.document.count({ where: { fileId } }),
    tx.panorama.count({ where: { fileId } })
  ]);
  if (buildings + documents + panoramas === 0) await tx.storedFile.deleteMany({ where: { id: fileId } });
}
var cleanupReplacedFile = (field) => async (tx, record, before) => {
  const old = before?.[field];
  if (old && old !== record?.[field]) await deleteFileIfUnused(tx, old);
};

// apps/api/src/modules/core/resources/property.ts
var activeResident = (u) => u.residents?.find((r) => r.status === "Active");
var propertyResources = {
  buildings: {
    model: "building",
    prefix: "BLD",
    schema: import_zod8.z.object({
      name: str,
      address: optStr,
      manager: optStr,
      constructionYear: optInt,
      status: str.default("Active"),
      color: str.default("blue"),
      layoutCols: int.min(1).max(60).default(6),
      layoutRows: int.min(1).max(60).default(4),
      floorHeight: import_zod8.z.coerce.number().min(1).max(20).default(3),
      modelFileId: ref,
      modelScale: import_zod8.z.coerce.number().positive().default(1),
      modelKind: import_zod8.z.enum(["building", "unit"]).default("building"),
      // Fractions (0–1) of the model's height/footprint; null resets to auto-detection
      modelOverlay: import_zod8.z.object({
        bottom: import_zod8.z.number().min(0).max(1),
        top: import_zod8.z.number().min(0).max(1),
        left: import_zod8.z.number().min(0).max(0.45),
        right: import_zod8.z.number().min(0).max(0.45),
        front: import_zod8.z.number().min(0).max(0.45),
        back: import_zod8.z.number().min(0).max(0.45),
        rotation: import_zod8.z.union([import_zod8.z.literal(0), import_zod8.z.literal(90), import_zod8.z.literal(180), import_zod8.z.literal(270)])
      }).refine((o) => o.top > o.bottom, "Top must be above bottom").nullable().optional()
    }),
    include: {
      _count: { select: { floors: true, units: true } },
      modelFile: { select: { id: true, name: true, size: true } }
    },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      address: r.address ?? "-",
      manager: r.manager ?? "-",
      constructionYear: r.constructionYear ?? "-",
      floors: r._count?.floors ?? 0,
      units: r._count?.units ?? 0,
      status: r.status,
      color: r.color,
      modelFileName: r.modelFile?.name ?? null,
      modelUrl: r.modelFile ? `/api/files/${r.modelFile.id}` : null
    }),
    // Prisma needs DbNull (not null) to clear a nullable Json column
    toData: (input) => input.modelOverlay === null ? { ...input, modelOverlay: import_client3.Prisma.DbNull } : input,
    afterWrite: cleanupReplacedFile("modelFileId")
  },
  floors: {
    model: "floor",
    prefix: "FL",
    schema: import_zod8.z.object({ buildingId: str, name: str, level: int.default(1), type: str.default("Residential") }),
    include: { building: true, units: { select: { status: true } } },
    orderBy: [{ building: { name: "asc" } }, { level: "asc" }],
    label: (r) => `${r.building?.name ?? ""} - ${r.name}`.trim(),
    serialize: (r) => ({
      code: r.code,
      building: r.building?.name ?? "-",
      floor: r.name,
      level: r.level,
      units: r.units?.length ?? 0,
      occupiedUnits: r.units?.filter((u) => u.status === "Occupied").length ?? 0,
      status: r.units?.length ? "Active" : "Empty",
      type: r.type,
      color: r.type === "Premium" ? "violet" : r.type === "Commercial" ? "orange" : "blue"
    })
  },
  units: {
    model: "unit",
    prefix: "UNT",
    schema: import_zod8.z.object({
      unitNumber: str,
      buildingId: ref,
      floorId: ref,
      unitTypeId: ref,
      bedrooms: int.default(1),
      bathrooms: int.default(1),
      size: optNum,
      status: str.default("Available"),
      monthlyFee: money2.default(0)
    }),
    include: {
      building: true,
      floor: true,
      unitType: true,
      residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" } }
    },
    orderBy: { unitNumber: "asc" },
    label: (r) => r.unitNumber,
    toData: async (input, tx) => {
      if (input.floorId && !input.buildingId) {
        const floor = await tx.floor.findUnique({ where: { id: input.floorId } });
        if (floor) input.buildingId = floor.buildingId;
      }
      return input;
    },
    serialize: (r, ctx) => ({
      // Units are identified by their unit number throughout the UI
      code: r.unitNumber,
      unitNumber: r.unitNumber,
      building: r.building?.name ?? "-",
      floor: r.floor?.level ?? "-",
      floorName: r.floor?.name ?? "-",
      type: r.unitType?.name ?? "-",
      bedrooms: r.bedrooms,
      bathrooms: r.bathrooms,
      size: r.size,
      area: r.size != null ? `${r.size} sqft` : "-",
      moveInDate: d(activeResident(r)?.moveInDate),
      status: r.status,
      monthlyFee: money(r.monthlyFee, ctx),
      resident: activeResident(r)?.name ?? "-",
      color: r.status === "Occupied" ? "blue" : r.status === "Available" ? "green" : "orange"
    })
  },
  facilities: {
    model: "facility",
    prefix: "FAC",
    schema: import_zod8.z.object({
      name: str,
      location: optStr,
      status: str.default("Open"),
      openingTime: optStr,
      closeTime: optStr,
      capacity: optInt,
      remark: optStr,
      color: str.default("blue")
    }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      location: r.location ?? "-",
      status: r.status,
      color: r.color,
      openingTime: r.openingTime ?? "-",
      closeTime: r.closeTime ?? "-",
      capacity: r.capacity != null ? `${r.capacity} Persons` : "-",
      schedule: r.openingTime || r.closeTime ? `${r.openingTime ?? "?"} - ${r.closeTime ?? "?"}` : "-",
      remark: r.remark ?? "",
      description: r.remark ?? ""
    })
  },
  "unit-types": {
    model: "unitType",
    prefix: "TYP",
    schema: import_zod8.z.object({
      name: str,
      size: optNum,
      rooms: int.default(1),
      price: money2.default(0),
      color: str.default("blue"),
      isServiceApartment: import_zod8.z.boolean().default(false),
      isOffice: import_zod8.z.boolean().default(false)
    }),
    include: { _count: { select: { units: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r, ctx) => ({
      code: r.code,
      name: r.name,
      size: r.size != null ? `${num(r.size).toLocaleString()} sqft` : "-",
      rooms: `${r.rooms} ${r.rooms === 1 ? "Room" : "Rooms"}`,
      price: money(r.price, ctx),
      units: r._count?.units ?? 0,
      color: r.color,
      isServiceApartment: r.isServiceApartment,
      isOffice: r.isOffice
    })
  }
};

// apps/api/src/modules/core/resources/master.ts
var import_zod10 = require("zod");
init_format();
var simpleLookup = (model, prefix, countRelation) => ({
  model,
  prefix,
  schema: import_zod10.z.object({ name: str, description: optStr, status: str.default("Active") }),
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
    schema: import_zod10.z.object({ name: str, type: str, account: optStr, logo: optStr, status: str.default("Active") }),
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
    schema: import_zod10.z.object({ name: str, description: optStr, unit: optStr, rate: money2.default(0), status: str.default("Active") }),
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
    schema: import_zod10.z.object({ name: str, description: optStr, category: str.default("Maintenance"), status: str.default("Active") }),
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

// apps/api/src/modules/core/resources/residents.ts
var import_zod12 = require("zod");
var import_bcryptjs6 = require("bcryptjs");
init_format();
async function syncUnitOccupancy(tx, unitId) {
  if (!unitId) return;
  const unit = await tx.unit.findUnique({ where: { id: unitId } });
  if (!unit || unit.status === "Maintenance" || unit.status === "Reserved") return;
  const active = await tx.resident.count({ where: { unitId, status: "Active" } });
  const status = active > 0 ? "Occupied" : "Available";
  if (unit.status !== status) await tx.unit.update({ where: { id: unitId }, data: { status } });
}
var residentResources = {
  residents: {
    model: "resident",
    prefix: "RES",
    schema: import_zod12.z.object({
      name: str,
      unitId: ref,
      residentTypeId: ref,
      phone: optStr,
      email: optStr.pipe(import_zod12.z.string().email("Invalid email").nullable()),
      nrc: optStr,
      moveInDate: optDate,
      moveOutDate: optDate,
      status: str.default("Active"),
      /** Mobile-app password; blank keeps the current one */
      appPassword: import_zod12.z.string().min(6, "At least 6 characters").optional().or(import_zod12.z.literal("")),
      /** Turns off mobile-app access */
      revokeApp: import_zod12.z.coerce.boolean().optional()
    }),
    hidden: ["appPassword"],
    include: { unit: { include: { building: true } }, residentType: true, _count: { select: { family: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.unit ? `${r.name} (${r.unit.unitNumber})` : r.name,
    toData: async (input) => {
      const { appPassword, revokeApp, ...rest } = input;
      if (revokeApp) return { ...rest, appPassword: null };
      if (appPassword) return { ...rest, appPassword: await (0, import_bcryptjs6.hash)(appPassword, 10) };
      return rest;
    },
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      unit: r.unit?.unitNumber ?? "-",
      building: r.unit?.building?.name ?? "-",
      phone: r.phone ?? "-",
      email: r.email ?? "-",
      nrc: r.nrc ?? "-",
      type: r.residentType?.name ?? "-",
      residentType: r.residentType?.name ?? "-",
      moveInDate: d(r.moveInDate),
      moveOutDate: d(r.moveOutDate),
      familyCount: r._count?.family ?? 0,
      appAccess: r.appPassword ? "Enabled" : "Not set",
      lastAppLogin: r.lastAppLogin ? d(r.lastAppLogin) : "-",
      status: r.status,
      color: r.residentType?.name === "Owner" ? "blue" : "teal"
    }),
    afterWrite: async (tx, record, before) => {
      await syncUnitOccupancy(tx, record?.unitId);
      if (before?.unitId && before.unitId !== record?.unitId) await syncUnitOccupancy(tx, before.unitId);
    }
  },
  "family-members": {
    model: "familyMember",
    prefix: "FAM",
    schema: import_zod12.z.object({ name: str, relation: str, residentId: str, age: optInt, phone: optStr, status: str.default("Active") }),
    include: { resident: { include: { unit: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      relation: r.relation,
      primaryResident: r.resident?.name ?? "-",
      unit: r.resident?.unit?.unitNumber ?? "-",
      age: r.age ?? "-",
      phone: r.phone ?? "-",
      status: r.status
    })
  },
  "move-requests": {
    model: "moveRequest",
    prefix: "MV",
    schema: import_zod12.z.object({
      type: import_zod12.z.enum(["Move In", "Move Out"]),
      residentName: str,
      phone: optStr,
      unitId: ref,
      date,
      remark: optStr,
      status: str.default("Pending")
    }),
    include: { unit: true },
    orderBy: { date: "desc" },
    label: (r) => `${r.code} ${r.residentName}`,
    serialize: (r) => ({
      code: r.code,
      type: r.type,
      residentName: r.residentName,
      phone: r.phone ?? "-",
      unit: r.unit?.unitNumber ?? "-",
      date: d(r.date),
      remark: r.remark ?? "",
      status: r.status
    }),
    afterWrite: async (tx, record, before) => {
      if (!record || record.status !== "Completed" || before?.status === "Completed" || !record.unitId) return;
      if (record.type === "Move In") {
        const exists = await tx.resident.findFirst({ where: { name: record.residentName, unitId: record.unitId } });
        if (!exists) {
          const { nextCode: nextCode2 } = await Promise.resolve().then(() => (init_codes(), codes_exports));
          await tx.resident.create({
            data: {
              code: await nextCode2(tx, "RES"),
              name: record.residentName,
              phone: record.phone,
              unitId: record.unitId,
              moveInDate: record.date
            }
          });
        } else {
          await tx.resident.update({ where: { id: exists.id }, data: { status: "Active", moveInDate: record.date, moveOutDate: null } });
        }
      } else {
        await tx.resident.updateMany({
          where: { name: record.residentName, unitId: record.unitId, status: "Active" },
          data: { status: "Moved Out", moveOutDate: record.date }
        });
      }
      await syncUnitOccupancy(tx, record.unitId);
    }
  }
};

// apps/api/src/modules/core/resources/staff.ts
var import_zod14 = require("zod");
var import_bcryptjs7 = require("bcryptjs");
init_format();
init_session();
var staffResources = {
  staff: {
    permission: "staff",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    model: "staff",
    prefix: "EMP",
    hidden: ["mobilePassword"],
    schema: import_zod14.z.object({
      name: str,
      email: optStr,
      phone: optStr,
      mobilePassword: import_zod14.z.string().min(6, "At least 6 characters").optional().or(import_zod14.z.literal("")),
      staffTypeId: ref,
      position: optStr,
      department: optStr,
      joinDate: optDate,
      status: str.default("Active")
    }),
    include: { staffType: true },
    toData: async (input, _tx, existing) => {
      const { mobilePassword, ...rest } = input;
      if (mobilePassword) return { ...rest, mobilePassword: await (0, import_bcryptjs7.hash)(mobilePassword, 10) };
      if (!existing) throw new HttpError(400, "Mobile password is required");
      return rest;
    },
    orderBy: { name: "asc" },
    label: (r) => `${r.name}${r.position ? ` (${r.position})` : ""}`,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      mobileAccess: r.mobilePassword ? "Enabled" : "Not set",
      email: r.email ?? "-",
      phone: r.phone ?? "-",
      staffType: r.staffType?.name ?? "-",
      role: r.position ?? "-",
      dept: r.department ?? "-",
      joinDate: d(r.joinDate),
      status: r.status
    })
  },
  attendance: {
    model: "attendance",
    prefix: "AT",
    schema: import_zod14.z.object({
      staffId: str,
      date: date.default(() => /* @__PURE__ */ new Date()),
      checkIn: optStr,
      checkOut: optStr,
      status: str.default("Present")
    }),
    include: { staff: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      name: r.staff?.name ?? "-",
      role: r.staff?.position ?? "-",
      date: d(r.date),
      checkIn: r.checkIn ?? "--:--",
      checkOut: r.checkOut ?? "--:--",
      time: `${r.checkIn ?? "--:--"} - ${r.checkOut ?? "--:--"}`,
      status: r.status
    })
  },
  shifts: {
    model: "shift",
    prefix: "SH",
    schema: import_zod14.z.object({
      staffId: str,
      date,
      startTime: str,
      endTime: str,
      status: str.default("Scheduled")
    }),
    include: { staff: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      name: r.staff?.name ?? "-",
      role: r.staff?.position ?? "-",
      date: d(r.date),
      shiftTime: `${r.startTime} - ${r.endTime}`,
      status: r.status
    })
  },
  documents: {
    model: "document",
    prefix: "DOC",
    schema: import_zod14.z.object({
      name: str,
      documentTypeId: ref,
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Active"),
      remark: optStr,
      fileId: ref
    }),
    include: { documentType: true, file: { select: { id: true, name: true, mimeType: true, size: true } } },
    orderBy: { date: "desc" },
    label: (r) => r.name,
    serialize: (r) => {
      const size = r.file?.size ?? 0;
      return {
        code: r.code,
        name: r.name,
        documentType: r.documentType?.name ?? "-",
        type: r.file?.name?.split(".").pop()?.toUpperCase() ?? "-",
        size: size > 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : size ? `${Math.ceil(size / 1024)} KB` : "-",
        fileName: r.file?.name ?? null,
        fileUrl: r.file ? `/api/files/${r.file.id}` : null,
        date: d(r.date),
        status: r.status,
        remark: r.remark ?? ""
      };
    },
    afterWrite: cleanupReplacedFile("fileId")
  },
  // -------------------------------------------------------------------------
  // User management (admins only)
  // -------------------------------------------------------------------------
  users: {
    model: "user",
    prefix: "USR",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    hidden: ["password"],
    schema: import_zod14.z.object({
      name: str,
      email: import_zod14.z.string().trim().toLowerCase().email("Invalid email"),
      password: import_zod14.z.string().min(6, "At least 6 characters").optional().or(import_zod14.z.literal("")),
      roleId: ref,
      status: str.default("Active")
    }),
    include: { role: true },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    toData: async (input, _tx, existing) => {
      const { password, ...rest } = input;
      if (password) return { ...rest, password: await (0, import_bcryptjs7.hash)(password, 10) };
      if (!existing) throw new (await Promise.resolve().then(() => (init_session(), session_exports))).HttpError(400, "Password is required");
      return rest;
    },
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      email: r.email,
      role: r.role?.name ?? "-",
      lastLogin: dt(r.lastLogin),
      status: r.status
    })
  },
  roles: {
    model: "role",
    prefix: "ROL",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    schema: import_zod14.z.object({
      name: str,
      description: optStr,
      permissions: import_zod14.z.array(import_zod14.z.string()).default([]),
      status: str.default("Active")
    }),
    include: { _count: { select: { users: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      permissions: r.permissions ?? [],
      users: r._count?.users ?? 0,
      status: r.status
    })
  },
  "access-logs": {
    model: "accessLog",
    prefix: "LOG",
    readOnly: true,
    deleteRoles: ADMIN_ROLES,
    schema: import_zod14.z.object({}),
    orderBy: { timestamp: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      user: r.userName,
      action: r.action,
      ipAddress: r.ipAddress ?? "-",
      timestamp: dt(r.timestamp),
      status: r.status
    })
  }
};

// apps/api/src/modules/core/resources/panoramas.ts
var import_zod16 = require("zod");
init_format();
var panoramaResources = {
  panoramas: {
    model: "panorama",
    prefix: "PANO",
    schema: import_zod16.z.object({ title: str, description: optStr, fileId: str, unitId: ref, buildingId: ref }),
    include: { unit: true, building: true, file: { select: { id: true, name: true, size: true } } },
    orderBy: { createdAt: "desc" },
    label: (r) => r.title,
    toData: async (input, tx) => {
      if (input.unitId && !input.buildingId) {
        const unit = await tx.unit.findUnique({ where: { id: input.unitId } });
        if (unit?.buildingId) input.buildingId = unit.buildingId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      description: r.description ?? "",
      unit: r.unit?.unitNumber ?? "-",
      building: r.building?.name ?? "-",
      imageUrl: r.file ? `/api/files/${r.file.id}` : null,
      fileName: r.file?.name ?? null,
      date: d(r.createdAt)
    }),
    afterWrite: cleanupReplacedFile("fileId")
  }
};

// apps/api/src/core.ts
startService("core", coreRoutes, { ...propertyResources, unittypes: propertyResources["unit-types"], ...masterResources, ...residentResources, ...staffResources, ...panoramaResources });
//# sourceMappingURL=core.cjs.map
