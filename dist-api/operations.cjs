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
var import_client2, num, d, dt, tm;
var init_format = __esm({
  "apps/api/src/shared/format.ts"() {
    "use strict";
    import_client2 = require("@prisma/client");
    init_date_time();
    num = (v) => v == null ? 0 : Number(v);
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

// apps/api/src/modules/operations/routes/service-tasks/options/route.ts
var route_exports3 = {};
__export(route_exports3, {
  GET: () => GET3,
  dynamic: () => dynamic3
});
var import_server4, dynamic3, GET3;
var init_route3 = __esm({
  "apps/api/src/modules/operations/routes/service-tasks/options/route.ts"() {
    "use strict";
    import_server4 = require("next/server");
    init_db();
    init_session();
    init_service_permissions();
    dynamic3 = "force-dynamic";
    GET3 = handle(async () => {
      if (!canManageServices(await requireSession())) throw new HttpError(403, "Service management permission required");
      const [staff, technicians] = await Promise.all([
        prisma.staff.findMany({ where: { status: "Active" }, select: { id: true, name: true, position: true, department: true }, orderBy: { name: "asc" } }),
        prisma.technician.findMany({ where: { status: { not: "Off Duty" } }, select: { id: true, name: true, specialty: true }, orderBy: { name: "asc" } })
      ]);
      return import_server4.NextResponse.json({ staff, technicians });
    });
  }
});

// apps/api/src/modules/notifications/services/push-notification.ts
var push_notification_exports = {};
__export(push_notification_exports, {
  getStaffFcmToken: () => getStaffFcmToken,
  initFirebaseAdmin: () => initFirebaseAdmin,
  sendPushToStaff: () => sendPushToStaff
});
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

// apps/api/src/shared/push-outbox.ts
async function enqueueStaffPush(tx, message) {
  return tx.pushDelivery.create({ data: {
    staffId: message.staffId,
    title: message.title,
    body: message.body,
    data: message.data ?? {}
  } });
}
async function dispatchStaffPush(tx, message) {
  if (process.env.PUSH_DELIVERY_MODE === "outbox") {
    await enqueueStaffPush(tx, message);
  } else {
    const { sendPushToStaff: sendPushToStaff2 } = await Promise.resolve().then(() => (init_push_notification(), push_notification_exports));
    void sendPushToStaff2({ ...message, client: tx }).catch(() => {
    });
  }
}
var init_push_outbox = __esm({
  "apps/api/src/shared/push-outbox.ts"() {
    "use strict";
  }
});

// apps/api/src/modules/operations/services/service-workflow.ts
async function lockRequest(tx, id) {
  await tx.$queryRaw`SELECT "id" FROM "MaintenanceRequest" WHERE "id" = ${id} FOR UPDATE`;
  const request = await tx.maintenanceRequest.findUnique({ where: { id } });
  if (!request) throw new HttpError(404, "Request not found");
  return request;
}
async function prepareRequest(input, tx, existing) {
  const { approve, ...data } = input;
  const before = existing ? await lockRequest(tx, existing.id) : null;
  if (before?.approvedAt && (data.category !== void 0 || data.categories !== void 0)) {
    const categories = data.categories?.length ? data.categories : [data.category ?? before.category];
    if (JSON.stringify(categories) !== JSON.stringify(before.categories)) {
      throw new HttpError(400, "Service types are fixed after approval. Add another task for additional work.");
    }
  }
  if (data.categories !== void 0) {
    data.categories = [...new Set(data.categories.length ? data.categories : [data.category ?? before?.category])];
    data.category = data.categories[0];
  }
  if (approve) {
    if (!before || before.status === "Cancelled") throw new HttpError(400, "Only an existing active request can be approved");
    if (!before.approvedAt) {
      data.approvedAt = /* @__PURE__ */ new Date();
      data.status = "Pending";
    }
  }
  if (data.status && data.status !== (before?.status ?? "Pending") && !data.approvedAt) {
    if (data.status !== "Cancelled" || before?.approvedAt) {
      throw new HttpError(400, "Request status follows its tasks. Update tasks in Assign Tasks.");
    }
  }
  return data;
}
async function afterRequestWrite(tx, record, before) {
  if (!record?.approvedAt || before?.approvedAt) return;
  if (await tx.workOrder.count({ where: { requestId: record.id } })) return;
  const categories = record.categories.length ? record.categories : [record.category];
  for (const category of categories) {
    await tx.workOrder.create({ data: {
      code: await nextCode(tx, "WO"),
      requestId: record.id,
      category,
      task: `${category}: ${record.description}`,
      location: (await tx.unit.findUnique({ where: { id: record.unitId ?? "" } }))?.unitNumber ?? "Common area",
      priority: record.priority,
      status: "Pending"
    } });
  }
}
async function prepareTask(input, tx, existing) {
  const requestId = existing?.requestId ?? input.requestId;
  const request = requestId ? await lockRequest(tx, requestId) : null;
  const before = existing ? await tx.workOrder.findUnique({ where: { id: existing.id } }) : null;
  if (existing && !before) throw new HttpError(404, "Task not found");
  if (before && input.requestId !== void 0 && input.requestId !== before.requestId) throw new HttpError(400, "A task cannot be moved to another request");
  if (request && (!request.approvedAt || request.status === "Cancelled")) throw new HttpError(400, "Approve the request before assigning tasks");
  const merged = { ...before, ...input };
  if (before) {
    if (["Completed", "Cancelled"].includes(before.status)) throw new HttpError(400, "This task is closed. Create a follow-up to retain its history.");
    for (const field of ["staffId", "technicianId", "department", "category", "followUpOfId", "complaintReason"]) {
      const fillsAssignee = (field === "staffId" || field === "technicianId") && !before[field];
      if (input[field] !== void 0 && input[field] !== before[field] && !fillsAssignee && (before.staffId || before.technicianId || before.department || field === "followUpOfId" || field === "complaintReason")) {
        throw new HttpError(400, "Create a follow-up task to change the assignment and preserve history");
      }
    }
  }
  if (merged.staffId) {
    const staff = await tx.staff.findUnique({ where: { id: merged.staffId } });
    if (!staff || staff.status !== "Active") throw new HttpError(400, "Choose an active employee or manager");
  }
  if (merged.technicianId) {
    const tech = await tx.technician.findUnique({ where: { id: merged.technicianId } });
    if (!tech || tech.status === "Off Duty") throw new HttpError(400, "Choose an available technician");
  }
  if (["In Progress", "Completed"].includes(merged.status) && !merged.staffId && !merged.technicianId && !merged.department) throw new HttpError(400, "Assign a person or department before starting work");
  if (!before && merged.status !== "Pending") throw new HttpError(400, "New tasks start as Pending");
  if (!before && merged.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: merged.followUpOfId } });
    if (!source || !requestId || source.requestId !== requestId) throw new HttpError(400, "Follow-up must reference a task from the same request");
    if (!merged.complaintReason) throw new HttpError(400, "Enter the complaint or reassignment reason");
  }
  if (!before && request?.status === "Completed" && !merged.followUpOfId) throw new HttpError(400, "Use a follow-up task to reopen completed work");
  return input;
}
async function syncRequestStatus(tx, requestId) {
  const tasks = await tx.workOrder.findMany({ where: { requestId } });
  const active = tasks.filter((t) => t.status !== "Cancelled");
  const status = active.length && active.every((t) => t.status === "Completed") ? "Completed" : active.some((t) => t.status === "In Progress" || t.status === "Completed") ? "In Progress" : "Pending";
  await tx.maintenanceRequest.update({ where: { id: requestId }, data: { status } });
}
async function afterTaskWrite(tx, record, before) {
  if (!record) return;
  let supersededTechnician = null;
  if (!before && record.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: record.followUpOfId } });
    if (source && !["Completed", "Cancelled"].includes(source.status)) {
      await tx.workOrder.update({ where: { id: source.id }, data: { status: "Cancelled" } });
      supersededTechnician = source.technicianId;
    }
  }
  if (record.requestId) await syncRequestStatus(tx, record.requestId);
  if (record.staffId && record.staffId !== before?.staffId) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"),
      staffId: record.staffId,
      requestId: record.requestId,
      title: "New service task assigned",
      message: `${record.code}: ${record.task}`,
      type: "REQUEST_ASSIGNED"
    } });
    await dispatchStaffPush(tx, {
      staffId: record.staffId,
      title: "New Service Task Assigned",
      body: `${record.code}: ${record.task}`,
      data: {
        type: "REQUEST_ASSIGNED",
        taskId: record.id,
        taskCode: record.code,
        status: record.status
      }
    });
  } else if (record.staffId && before && record.status !== before.status) {
    if (record.status === "Pending" || record.status === "In Progress") {
      const isPending = record.status === "Pending";
      const title = isPending ? "Service Task Pending" : "Service Task Active (In Progress)";
      await tx.notification.create({ data: {
        code: await nextCode(tx, "NOT"),
        staffId: record.staffId,
        requestId: record.requestId,
        title,
        message: `${record.code}: ${record.task} (${record.status})`,
        type: isPending ? "TASK_PENDING" : "TASK_ACTIVE"
      } });
      await dispatchStaffPush(tx, {
        staffId: record.staffId,
        title,
        body: `${record.code}: ${record.task} (${record.status})`,
        data: {
          type: isPending ? "TASK_PENDING" : "TASK_ACTIVE",
          taskId: record.id,
          taskCode: record.code,
          status: record.status
        }
      });
    }
  }
  for (const technicianId of new Set([record.technicianId, before?.technicianId, supersededTechnician].filter(Boolean))) {
    const open = await tx.workOrder.count({ where: { technicianId, status: { in: ["Pending", "In Progress"] } } });
    await tx.technician.updateMany({ where: { id: technicianId, status: { not: "Off Duty" } }, data: { status: open ? "On Job" : "Available" } });
  }
}
function serializeTask(r) {
  const assignees = [r.staff?.name, r.technician?.name].filter(Boolean);
  return {
    id: r.id,
    code: r.code,
    requestId: r.requestId,
    requestCode: r.request?.code,
    task: r.task,
    category: r.category,
    location: r.location,
    priority: r.priority,
    status: r.status,
    staffId: r.staffId,
    technicianId: r.technicianId,
    department: r.department,
    assignedStaff: r.staff?.name ?? "Unassigned",
    assignedTo: assignees.join(" / ") || r.department || "Unassigned",
    technician: r.technician?.name ?? "Unassigned",
    followUpOfId: r.followUpOfId,
    followUpCode: r.followUpOf?.code,
    complaintReason: r.complaintReason,
    date: d(r.date),
    createdAt: dt(r.createdAt)
  };
}
async function updateStaffTask(tx, staffId, id, status) {
  const task = await tx.workOrder.findFirst({ where: { id, staffId } });
  if (!task) throw new HttpError(404, "Assigned task not found");
  const data = await prepareTask({ status }, tx, task);
  const updated = await tx.workOrder.update({ where: { id }, data });
  await afterTaskWrite(tx, updated, task);
  return updated;
}
var init_service_workflow = __esm({
  "apps/api/src/modules/operations/services/service-workflow.ts"() {
    "use strict";
    init_session();
    init_codes();
    init_format();
    init_push_outbox();
  }
});

// apps/api/src/modules/operations/routes/staff/requests/route.ts
var route_exports4 = {};
__export(route_exports4, {
  GET: () => GET4,
  PATCH: () => PATCH2,
  dynamic: () => dynamic4
});
async function staffContext() {
  const session = await requireSession();
  if (!canReadServices(session) || canManageServices(session)) throw new HttpError(403, "Assigned staff access required");
  const staff = await prisma.staff.findUnique({ where: { userId: session.user.id } });
  if (!staff || staff.status !== "Active") throw new HttpError(403, "Your account is not linked to a Staff profile");
  return staff;
}
async function GET4() {
  try {
    const staff = await staffContext();
    const def = getResource("work-orders");
    const rows = await prisma.workOrder.findMany({
      where: { staffId: staff.id },
      include: def.include,
      orderBy: { date: "desc" },
      take: 200
    });
    const ctx = await getFormatCtx();
    return import_server5.NextResponse.json(rows.map((row) => serializeRow(def, row, ctx)));
  } catch (error) {
    return import_server5.NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
async function PATCH2(req) {
  try {
    const staff = await staffContext();
    const body4 = await req.json();
    if (!body4.id || !["In Progress", "Completed"].includes(body4.status)) {
      throw new HttpError(400, "A request id and a valid status are required");
    }
    const updated = await prisma.$transaction((tx) => updateStaffTask(tx, staff.id, body4.id, body4.status));
    return import_server5.NextResponse.json(updated);
  } catch (error) {
    return import_server5.NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
var import_server5, dynamic4;
var init_route4 = __esm({
  "apps/api/src/modules/operations/routes/staff/requests/route.ts"() {
    "use strict";
    import_server5 = require("next/server");
    init_db();
    init_crud();
    init_service_workflow();
    init_service_permissions();
    init_session();
    dynamic4 = "force-dynamic";
  }
});

// apps/api/src/shared/routes/reports/[type]/route.ts
var route_exports5 = {};
__export(route_exports5, {
  GET: () => GET5,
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
    const z11 = slots.filter((s) => s.zone === zone);
    const occupied = z11.filter((s) => s.status === "Occupied").length;
    return {
      id: zone,
      code: `PRK-${zone.replace(/\W+/g, "").toUpperCase()}`,
      title: `${zone} Parking Usage`,
      period,
      totalSlots: z11.length,
      occupied,
      status: z11.length && occupied / z11.length >= 0.85 ? "High Demand" : "Normal"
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
    const groups2 = [
      ["Invoice Collection", await prisma.invoice.findMany({ where: { issueDate: range, status: { not: "Cancelled" } }, select: { amount: true, status: true } })],
      ["Maintenance Fee Collection", await prisma.maintenanceFee.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Utility Bills Payment", await prisma.utilityBill.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Late Fees Report", await prisma.lateFee.findMany({ where: { createdAt: range }, select: { amount: true, status: true } })],
      ["Parking Fees", await prisma.parkingFee.findMany({ where: { date: range }, select: { amount: true, status: true } })]
    ];
    for (const [title, items] of groups2) {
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
var import_server6, dynamic5, lastMonths, inMonth, pct, REPORTS, GET5;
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
    GET5 = handle(async (_req, { params }) => {
      const session = await requireSession();
      if (params.type === "maintenance" && (!canManageServices(session) || !session.user.permissions?.includes("reports"))) throw new HttpError(403, "Maintenance reporting permission required");
      const report = REPORTS[params.type];
      if (!report) throw new HttpError(404, `Unknown report "${params.type}"`);
      return import_server6.NextResponse.json(await report());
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
function requireUnit(resident) {
  if (!resident.unitId) throw new HttpError(400, "Your account is not linked to a unit yet. Please contact the management office.");
  return resident.unitId;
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

// apps/api/src/modules/operations/routes/mobile/amenities/route.ts
var route_exports6 = {};
__export(route_exports6, {
  GET: () => GET6,
  dynamic: () => dynamic6
});
var import_server7, dynamic6, GET6;
var init_route6 = __esm({
  "apps/api/src/modules/operations/routes/mobile/amenities/route.ts"() {
    "use strict";
    import_server7 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    dynamic6 = "force-dynamic";
    GET6 = handle(async (req) => {
      await requireResident(req);
      const amenities = await prisma.amenity.findMany({ where: { status: { not: "Closed" } }, orderBy: { title: "asc" } });
      return import_server7.NextResponse.json(
        amenities.map((a) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          image: a.image && /^https?:\/\//.test(a.image) ? a.image : null,
          location: a.location,
          rules: a.rules,
          status: a.status,
          capacity: a.capacity,
          schedule: a.schedule,
          icon: a.icon
        }))
      );
    });
  }
});

// apps/api/src/modules/operations/services/mobile-bookings.ts
function bookingKind(amenityTitle) {
  const t = amenityTitle.toLowerCase();
  if (t.includes("gym") || t.includes("fitness")) return "GYM";
  if (t.includes("pool") || t.includes("swim")) return "POOL";
  if (t.includes("meeting") || t.includes("function") || t.includes("conference")) return "MEETING";
  return "EVENT";
}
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

// apps/api/src/modules/operations/routes/mobile/bookings/route.ts
var route_exports7 = {};
__export(route_exports7, {
  GET: () => GET7,
  POST: () => POST2,
  dynamic: () => dynamic7
});
var import_server8, import_zod, dynamic7, GET7, hhmm, body, POST2;
var init_route7 = __esm({
  "apps/api/src/modules/operations/routes/mobile/bookings/route.ts"() {
    "use strict";
    import_server8 = require("next/server");
    import_zod = require("zod");
    init_date_time();
    init_db();
    init_codes();
    init_session();
    init_mobile_auth();
    init_mobile_bookings();
    dynamic7 = "force-dynamic";
    GET7 = handle(async (req) => {
      const resident = await requireResident(req);
      const bookings = await prisma.amenityBooking.findMany({ where: { residentId: resident.id }, orderBy: { startAt: "desc" }, take: 200 });
      return import_server8.NextResponse.json(bookings.map(serializeBooking));
    });
    hhmm = import_zod.z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm");
    body = import_zod.z.object({
      amenityId: import_zod.z.string().min(1),
      date: import_zod.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
      start: hhmm,
      end: hhmm,
      guests: import_zod.z.coerce.number().int().min(0).max(100).default(0),
      note: import_zod.z.string().trim().max(300).optional()
    });
    POST2 = handle(async (req) => {
      const resident = await requireResident(req);
      const input = body.parse(await req.json());
      const amenity = await prisma.amenity.findUnique({ where: { id: input.amenityId } });
      if (!amenity || amenity.status === "Closed") throw new HttpError(404, "This facility is not available");
      const startAt = appDayjs(`${input.date}T${input.start}`);
      const endAt = appDayjs(`${input.date}T${input.end}`);
      if (!startAt.isValid() || !endAt.isAfter(startAt)) throw new HttpError(400, "End time must be after start time");
      if (startAt.isBefore(appDayjs())) throw new HttpError(400, "Choose a time in the future");
      const clash = await prisma.amenityBooking.findFirst({
        where: {
          room: amenity.title,
          status: { notIn: ["Cancelled", "Rejected"] },
          startAt: { lt: endAt.toDate() },
          endAt: { gt: startAt.toDate() }
        }
      });
      if (clash) throw new HttpError(409, "This time slot is already booked. Please choose another time.");
      const kind = bookingKind(amenity.title);
      const prefix = { GYM: "GB", POOL: "PB", MEETING: "MR", EVENT: "EH" }[kind];
      const booking2 = await prisma.$transaction(
        async (tx) => tx.amenityBooking.create({
          data: {
            code: await nextCode(tx, prefix),
            kind,
            residentId: resident.id,
            unitId: resident.unitId,
            room: amenity.title,
            startAt: startAt.toDate(),
            endAt: endAt.toDate(),
            guests: input.guests,
            note: input.note || null,
            status: "Pending"
          }
        })
      );
      return import_server8.NextResponse.json(serializeBooking(booking2), { status: 201 });
    });
  }
});

// apps/api/src/modules/operations/routes/mobile/bookings/[id]/route.ts
var route_exports8 = {};
__export(route_exports8, {
  DELETE: () => DELETE2,
  dynamic: () => dynamic8
});
var import_server9, dynamic8, DELETE2;
var init_route8 = __esm({
  "apps/api/src/modules/operations/routes/mobile/bookings/[id]/route.ts"() {
    "use strict";
    import_server9 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    init_mobile_bookings();
    dynamic8 = "force-dynamic";
    DELETE2 = handle(async (req, { params }) => {
      const resident = await requireResident(req);
      const booking2 = await prisma.amenityBooking.findFirst({ where: { id: params.id, residentId: resident.id } });
      if (!booking2) throw new HttpError(404, "Booking not found");
      if (booking2.startAt < /* @__PURE__ */ new Date()) throw new HttpError(400, "Past bookings can't be cancelled");
      const updated = await prisma.amenityBooking.update({ where: { id: booking2.id }, data: { status: "Cancelled" } });
      return import_server9.NextResponse.json(serializeBooking(updated));
    });
  }
});

// apps/api/src/modules/operations/services/mobile-invites.ts
function serializePass(p) {
  const [head, ...rest] = (p.purpose ?? "").split(": ");
  const visitType = VISIT_TYPES.find((t) => head.startsWith(t)) ?? "Guest";
  const expired = p.status === "Active" && appDayjs(p.validTo).isBefore(appDayjs().startOf("day"));
  return {
    id: p.id,
    code: p.code,
    name: p.visitorName,
    phone: p.phone,
    vehicleNo: p.vehicleNo,
    visitType,
    detail: head.slice(visitType.length).replace(/^\s*\(|\)\s*$/g, "") || null,
    notes: rest.join(": ") || null,
    date: d(p.validFrom),
    validTo: d(p.validTo),
    status: expired ? "Expired" : p.status === "Revoked" ? "Cancelled" : appDayjs(p.validFrom).isAfter(appDayjs().endOf("day")) ? "Upcoming" : p.status,
    createdAt: appISOString(p.createdAt)
  };
}
var VISIT_TYPES;
var init_mobile_invites = __esm({
  "apps/api/src/modules/operations/services/mobile-invites.ts"() {
    "use strict";
    init_date_time();
    init_format();
    VISIT_TYPES = ["Guest", "Contractor", "Delivery", "Self Invite"];
  }
});

// apps/api/src/modules/operations/routes/mobile/invites/route.ts
var route_exports9 = {};
__export(route_exports9, {
  GET: () => GET8,
  POST: () => POST3,
  dynamic: () => dynamic9
});
var import_server10, import_zod2, dynamic9, GET8, body2, POST3;
var init_route9 = __esm({
  "apps/api/src/modules/operations/routes/mobile/invites/route.ts"() {
    "use strict";
    import_server10 = require("next/server");
    import_zod2 = require("zod");
    init_date_time();
    init_db();
    init_codes();
    init_session();
    init_mobile_auth();
    init_mobile_invites();
    dynamic9 = "force-dynamic";
    GET8 = handle(async (req) => {
      const resident = await requireResident(req);
      const passes = await prisma.visitorPass.findMany({ where: { hostUnitId: requireUnit(resident) }, orderBy: { validFrom: "desc" }, take: 200 });
      return import_server10.NextResponse.json(passes.map(serializePass));
    });
    body2 = import_zod2.z.object({
      visitType: import_zod2.z.enum(VISIT_TYPES),
      /** e.g. contractor trade: "Electrical" */
      detail: import_zod2.z.string().trim().max(60).optional(),
      name: import_zod2.z.string().trim().min(1, "Enter the visitor's name").max(100),
      phone: import_zod2.z.string().trim().max(30).optional(),
      vehicleNo: import_zod2.z.string().trim().max(30).optional(),
      notes: import_zod2.z.string().trim().max(300).optional(),
      date: import_zod2.z.coerce.date()
    });
    POST3 = handle(async (req) => {
      const resident = await requireResident(req);
      const hostUnitId = requireUnit(resident);
      const input = body2.parse(await req.json());
      const purpose = `${input.visitType}${input.detail ? ` (${input.detail})` : ""}${input.notes ? `: ${input.notes}` : ""}`;
      const day = appDayjs(input.date).startOf("day");
      const pass = await prisma.$transaction(
        async (tx) => tx.visitorPass.create({
          data: {
            code: await nextCode(tx, "VP"),
            visitorName: input.name,
            phone: input.phone || null,
            vehicleNo: input.vehicleNo || null,
            purpose,
            hostUnitId,
            validFrom: day.toDate(),
            validTo: day.endOf("day").toDate(),
            type: "Single Entry",
            status: "Active"
          }
        })
      );
      return import_server10.NextResponse.json(serializePass(pass), { status: 201 });
    });
  }
});

// apps/api/src/modules/operations/routes/mobile/invites/[id]/route.ts
var route_exports10 = {};
__export(route_exports10, {
  DELETE: () => DELETE3,
  dynamic: () => dynamic10
});
var import_server11, dynamic10, DELETE3;
var init_route10 = __esm({
  "apps/api/src/modules/operations/routes/mobile/invites/[id]/route.ts"() {
    "use strict";
    import_server11 = require("next/server");
    init_db();
    init_session();
    init_mobile_auth();
    init_mobile_invites();
    dynamic10 = "force-dynamic";
    DELETE3 = handle(async (req, { params }) => {
      const resident = await requireResident(req);
      const pass = await prisma.visitorPass.findFirst({ where: { id: params.id, hostUnitId: requireUnit(resident) } });
      if (!pass) throw new HttpError(404, "Invite not found");
      const updated = await prisma.visitorPass.update({ where: { id: pass.id }, data: { status: "Revoked" } });
      return import_server11.NextResponse.json(serializePass(updated));
    });
  }
});

// apps/api/src/modules/operations/routes/mobile/requests/route.ts
var route_exports11 = {};
__export(route_exports11, {
  GET: () => GET9,
  POST: () => POST4,
  dynamic: () => dynamic11
});
var import_server12, import_zod3, dynamic11, GROUP_CATEGORY, MAINTENANCE_TYPES, groups, SERVICE_PREFIX, categoryFilter, GET9, body3, POST4;
var init_route11 = __esm({
  "apps/api/src/modules/operations/routes/mobile/requests/route.ts"() {
    "use strict";
    import_server12 = require("next/server");
    import_zod3 = require("zod");
    init_db();
    init_codes();
    init_format();
    init_session();
    init_mobile_auth();
    dynamic11 = "force-dynamic";
    GROUP_CATEGORY = { laundry: "Laundry", cleaning: "Cleaning" };
    MAINTENANCE_TYPES = ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Other"];
    groups = import_zod3.z.enum(["maintenance", "laundry", "cleaning"]);
    SERVICE_PREFIX = /^\[([^\]]+)\]\s*/;
    categoryFilter = (group) => group === "maintenance" ? { OR: [{ category: { notIn: Object.values(GROUP_CATEGORY) } }, { categories: { hasSome: MAINTENANCE_TYPES } }] } : { OR: [{ category: GROUP_CATEGORY[group] }, { categories: { has: GROUP_CATEGORY[group] } }] };
    GET9 = handle(async (req) => {
      const resident = await requireResident(req);
      const unitId = requireUnit(resident);
      const group = groups.parse(new URL(req.url).searchParams.get("group") ?? "maintenance");
      const rows = await prisma.maintenanceRequest.findMany({
        where: { unitId, ...categoryFilter(group) },
        include: { workOrders: { include: { staff: { select: { name: true } }, technician: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
        orderBy: { date: "desc" },
        take: 100
      });
      return import_server12.NextResponse.json(
        rows.map((r) => {
          const service = group === "maintenance" ? null : r.description.match(SERVICE_PREFIX)?.[1] ?? null;
          return {
            id: r.id,
            code: r.code,
            type: r.categories.length > 1 ? r.categories.join(", ") : service ?? r.category,
            description: r.description.replace(SERVICE_PREFIX, "").replace(/\n?Requested by .+ via mobile app$/, ""),
            status: r.status,
            priority: r.priority,
            approvedAt: r.approvedAt ? dt(r.approvedAt) : null,
            categories: r.categories,
            technician: [...new Set(r.workOrders.filter((t) => t.status !== "Cancelled").map((t) => t.staff?.name ?? t.technician?.name ?? t.department).filter(Boolean))].join(", ") || null,
            tasks: r.workOrders.map((t) => ({ id: t.id, code: t.code, category: t.category, status: t.status, assignedTo: t.staff?.name ?? t.technician?.name ?? t.department ?? null })),
            requestedAt: dt(r.date),
            doneAt: r.status === "Completed" ? dt(r.updatedAt) : null
          };
        })
      );
    });
    body3 = import_zod3.z.object({
      group: groups,
      type: import_zod3.z.string().trim().min(1, "Choose a type").max(60),
      categories: import_zod3.z.array(import_zod3.z.enum(["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Other", "Laundry", "Cleaning"])).max(9).optional(),
      description: import_zod3.z.string().trim().min(3, "Describe what you need").max(1e3),
      preferredTime: import_zod3.z.string().trim().max(100).optional()
    });
    POST4 = handle(async (req) => {
      const resident = await requireResident(req);
      const unitId = requireUnit(resident);
      const input = body3.parse(await req.json());
      const category = input.group === "maintenance" ? MAINTENANCE_TYPES.includes(input.type) ? input.type : "Other" : GROUP_CATEGORY[input.group];
      const description = [
        input.group === "maintenance" ? input.description : `[${input.type}] ${input.description}`,
        input.preferredTime ? `Preferred time: ${input.preferredTime}` : null,
        `Requested by ${resident.name} via mobile app`
      ].filter(Boolean).join("\n");
      const created = await prisma.$transaction(
        async (tx) => tx.maintenanceRequest.create({ data: { code: await nextCode(tx, "REQ"), unitId, category, categories: [.../* @__PURE__ */ new Set([category, ...input.categories ?? []])], description, status: "Pending" } })
      );
      return import_server12.NextResponse.json({ id: created.id, code: created.code, status: created.status }, { status: 201 });
    });
  }
});

// apps/api/src/modules/operations/routes/mobile/staff/requests/route.ts
var route_exports12 = {};
__export(route_exports12, {
  GET: () => GET10,
  PATCH: () => PATCH3,
  POST: () => POST5,
  dynamic: () => dynamic12
});
var import_server13, import_zod4, dynamic12, GET10, statusBody, PATCH3, POST5;
var init_route12 = __esm({
  "apps/api/src/modules/operations/routes/mobile/staff/requests/route.ts"() {
    "use strict";
    import_server13 = require("next/server");
    import_zod4 = require("zod");
    init_date_time();
    init_db();
    init_format();
    init_session();
    init_service_workflow();
    init_mobile_auth();
    dynamic12 = "force-dynamic";
    GET10 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const url = new URL(req.url);
      const statusParam = url.searchParams.get("status");
      const categoryParam = url.searchParams.get("category");
      const searchParam = url.searchParams.get("search")?.trim().toLowerCase();
      const dateParam = url.searchParams.get("date");
      const allParam = url.searchParams.get("all");
      const whereClause = { staffId: staff.id };
      if (statusParam && statusParam !== "All") {
        whereClause.status = statusParam;
      }
      if (categoryParam && categoryParam !== "All") {
        whereClause.category = categoryParam;
      }
      const isAllDates = allParam === "true" || dateParam === "all";
      if (!isAllDates) {
        const targetDate = dateParam && dateParam !== "today" ? appDayjs(dateParam) : appDayjs();
        const startOfDay = targetDate.startOf("day").toDate();
        const endOfDay = targetDate.endOf("day").toDate();
        whereClause.OR = [
          { date: { gte: startOfDay, lte: endOfDay } },
          { createdAt: { gte: startOfDay, lte: endOfDay } }
        ];
      }
      const rows = await prisma.workOrder.findMany({
        where: whereClause,
        include: {
          request: {
            include: {
              unit: {
                include: {
                  building: true,
                  floor: true,
                  residents: { where: { status: "Active" }, take: 1 }
                }
              }
            }
          },
          technician: true
        },
        orderBy: { date: "desc" },
        take: 100
      });
      const formatted = rows.map((r) => {
        const buildingName = r.request?.unit?.building?.name;
        const unitNumber = r.request?.unit?.unitNumber;
        const displayTitle = buildingName && unitNumber ? `${buildingName} - Unit ${unitNumber}` : unitNumber ? `Unit ${unitNumber}` : r.location;
        const activeResident = r.request?.unit?.residents?.[0];
        return {
          id: r.id,
          code: r.code,
          title: displayTitle,
          unit: displayTitle,
          building: buildingName ?? null,
          floor: r.request?.unit?.floor?.name ?? null,
          location: r.location,
          category: r.category,
          task: r.task,
          description: r.request?.description || r.task,
          issue: r.request?.description || r.task,
          requestId: r.requestId,
          requestCode: r.request?.code ?? null,
          department: r.department,
          complaintReason: r.complaintReason,
          priority: r.priority,
          status: r.status,
          technician: r.technician?.name ?? null,
          residentName: activeResident?.name ?? null,
          residentPhone: activeResident?.phone ?? null,
          date: d(r.date),
          requestedAt: dt(r.date),
          updatedAt: dt(r.updatedAt)
        };
      });
      const filtered = searchParam ? formatted.filter(
        (item) => item.title.toLowerCase().includes(searchParam) || item.description.toLowerCase().includes(searchParam) || item.category.toLowerCase().includes(searchParam) || item.code.toLowerCase().includes(searchParam) || item.requestCode && item.requestCode.toLowerCase().includes(searchParam)
      ) : formatted;
      return import_server13.NextResponse.json(filtered);
    });
    statusBody = import_zod4.z.object({
      id: import_zod4.z.string().min(1),
      status: import_zod4.z.preprocess(
        (v) => v === "Done" || v === "done" ? "Completed" : v,
        import_zod4.z.enum(["Pending", "In Progress", "Completed"])
      ),
      resolutionNote: import_zod4.z.string().optional().nullable(),
      materials: import_zod4.z.array(import_zod4.z.any()).optional().nullable()
    });
    PATCH3 = handle(async (req) => {
      const { staff } = await requireServiceStaff(req);
      const input = statusBody.parse(await req.json());
      const updated = await prisma.$transaction(async (tx) => {
        const task = await updateStaffTask(tx, staff.id, input.id, input.status);
        if (input.resolutionNote) {
          await tx.workOrder.update({
            where: { id: input.id },
            data: { complaintReason: input.resolutionNote }
          });
        }
        return task;
      });
      return import_server13.NextResponse.json({ id: updated.id, code: updated.code, status: updated.status, updatedAt: dt(updated.updatedAt) });
    });
    POST5 = PATCH3;
  }
});

// apps/api/src/modules/operations/routes/mobile/staff/inventory/route.ts
var route_exports13 = {};
__export(route_exports13, {
  GET: () => GET11,
  POST: () => POST6,
  dynamic: () => dynamic13
});
var import_server14, import_zod5, import_dayjs2, dynamic13, DEFAULT_INVENTORY_ITEMS, DEFAULT_INVENTORY_REQUESTS, GET11, newRequestBody, POST6;
var init_route13 = __esm({
  "apps/api/src/modules/operations/routes/mobile/staff/inventory/route.ts"() {
    "use strict";
    import_server14 = require("next/server");
    import_zod5 = require("zod");
    import_dayjs2 = __toESM(require("dayjs"));
    init_db();
    init_session();
    init_mobile_auth();
    dynamic13 = "force-dynamic";
    DEFAULT_INVENTORY_ITEMS = [
      { id: "inv_1", code: "INV-E01", name: "LED Tube Light 18W", category: "Electrical", unit: "pcs", quantity: 14, minThreshold: 5 },
      { id: "inv_2", code: "INV-P02", name: 'Brass Ball Valve 1/2"', category: "Plumbing", unit: "pcs", quantity: 2, minThreshold: 5 },
      { id: "inv_3", code: "INV-P03", name: "Teflon Thread Seal Tape", category: "Plumbing", unit: "rolls", quantity: 18, minThreshold: 4 },
      { id: "inv_4", code: "INV-AC04", name: "Split AC Filter Mesh 1.5HP", category: "HVAC", unit: "pcs", quantity: 6, minThreshold: 3 },
      { id: "inv_5", code: "INV-H05", name: "Heavy Duty Door Closer", category: "Hardware", unit: "pcs", quantity: 3, minThreshold: 2 },
      { id: "inv_6", code: "INV-C06", name: "Multi-surface Disinfectant 5L", category: "Cleaning", unit: "bottles", quantity: 8, minThreshold: 2 }
    ];
    DEFAULT_INVENTORY_REQUESTS = [
      {
        id: "req_inv_1",
        code: "REQ-INV-001",
        itemName: 'Brass Ball Valve 1/2"',
        category: "Plumbing",
        quantityRequested: 10,
        unit: "pcs",
        urgency: "Urgent",
        reason: "Low stock - critically needed for tower B riser pipe replacements",
        status: "Approved",
        requestedBy: "Service Team",
        requestedAt: (0, import_dayjs2.default)().subtract(2, "days").format("YYYY-MM-DD 10:30")
      },
      {
        id: "req_inv_2",
        code: "REQ-INV-002",
        itemName: "R32 Refrigerant Gas Cylinder",
        category: "HVAC",
        quantityRequested: 2,
        unit: "tanks",
        urgency: "High",
        reason: "Upcoming summer seasonal air conditioning servicing for club house and gym",
        status: "Pending",
        requestedBy: "Service Team",
        requestedAt: (0, import_dayjs2.default)().subtract(1, "days").format("YYYY-MM-DD 14:15")
      },
      {
        id: "req_inv_3",
        code: "REQ-INV-003",
        itemName: "Heavy Duty Door Hinges",
        category: "Hardware",
        quantityRequested: 12,
        unit: "pcs",
        urgency: "Normal",
        reason: "Routine replacement for elevator lobby fire doors",
        status: "Delivered",
        requestedBy: "Service Team",
        requestedAt: (0, import_dayjs2.default)().subtract(5, "days").format("YYYY-MM-DD 09:00")
      }
    ];
    GET11 = handle(async (req) => {
      await requireStaff(req);
      const url = new URL(req.url);
      const type = url.searchParams.get("type") || "items";
      if (type === "requests") {
        const setting2 = await prisma.setting.findUnique({ where: { key: "service_inventory_requests" } });
        if (!setting2) {
          await prisma.setting.create({
            data: { key: "service_inventory_requests", value: DEFAULT_INVENTORY_REQUESTS }
          });
          return import_server14.NextResponse.json(DEFAULT_INVENTORY_REQUESTS);
        }
        return import_server14.NextResponse.json(setting2.value);
      }
      const setting = await prisma.setting.findUnique({ where: { key: "service_inventory_items" } });
      if (!setting) {
        await prisma.setting.create({
          data: { key: "service_inventory_items", value: DEFAULT_INVENTORY_ITEMS }
        });
        return import_server14.NextResponse.json(DEFAULT_INVENTORY_ITEMS);
      }
      return import_server14.NextResponse.json(setting.value);
    });
    newRequestBody = import_zod5.z.object({
      itemName: import_zod5.z.string().min(1),
      category: import_zod5.z.string().default("General"),
      quantityRequested: import_zod5.z.number().int().positive(),
      unit: import_zod5.z.string().default("pcs"),
      urgency: import_zod5.z.enum(["Normal", "High", "Urgent"]).default("Normal"),
      reason: import_zod5.z.string().default("")
    });
    POST6 = handle(async (req) => {
      const { staff } = await requireStaff(req);
      const input = newRequestBody.parse(await req.json());
      const setting = await prisma.setting.findUnique({ where: { key: "service_inventory_requests" } });
      const currentRequests = setting && Array.isArray(setting.value) ? setting.value : [...DEFAULT_INVENTORY_REQUESTS];
      const codeNumber = Math.floor(100 + Math.random() * 900);
      const newRequest = {
        id: `req_inv_${Date.now()}`,
        code: `REQ-INV-${codeNumber}`,
        itemName: input.itemName,
        category: input.category,
        quantityRequested: input.quantityRequested,
        unit: input.unit,
        urgency: input.urgency,
        reason: input.reason,
        status: "Pending",
        requestedBy: staff.name || "Service Team",
        requestedAt: (0, import_dayjs2.default)().format("YYYY-MM-DD HH:mm")
      };
      const updatedRequests = [newRequest, ...currentRequests];
      await prisma.setting.upsert({
        where: { key: "service_inventory_requests" },
        create: { key: "service_inventory_requests", value: updatedRequests },
        update: { value: updatedRequests }
      });
      return import_server14.NextResponse.json(newRequest, { status: 201 });
    });
  }
});

// apps/api/src/modules/operations/routes/mobile/staff/visitors/route.ts
var route_exports14 = {};
__export(route_exports14, {
  GET: () => GET12,
  POST: () => POST7,
  dynamic: () => dynamic14
});
var import_server15, import_zod6, import_dayjs3, dynamic14, GET12, actionBody, POST7;
var init_route14 = __esm({
  "apps/api/src/modules/operations/routes/mobile/staff/visitors/route.ts"() {
    "use strict";
    import_server15 = require("next/server");
    import_zod6 = require("zod");
    import_dayjs3 = __toESM(require("dayjs"));
    init_db();
    init_format();
    init_session();
    init_mobile_auth();
    init_codes();
    dynamic14 = "force-dynamic";
    GET12 = handle(async (req) => {
      await requireStaff(req);
      const url = new URL(req.url);
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const lookup = url.searchParams.get("lookup")?.trim();
      const statusParam = url.searchParams.get("status");
      if (lookup) {
        const cleanLookup = lookup.toUpperCase();
        const pass = await prisma.visitorPass.findFirst({
          where: {
            OR: [
              { code: { equals: cleanLookup, mode: "insensitive" } },
              { id: lookup },
              { visitorName: { contains: lookup, mode: "insensitive" } }
            ]
          },
          include: {
            hostUnit: {
              include: {
                building: true,
                residents: { where: { status: "Active" }, take: 1 }
              }
            }
          }
        });
        if (!pass) {
          return import_server15.NextResponse.json(null);
        }
        const hostUnitStr = pass.hostUnit ? `${pass.hostUnit.building?.name ? pass.hostUnit.building.name + " - " : ""}Unit ${pass.hostUnit.unitNumber}` : "-";
        const vLog = await prisma.visitor.findFirst({
          where: { name: pass.visitorName, unitId: pass.hostUnitId },
          orderBy: { checkIn: "desc" }
        });
        return import_server15.NextResponse.json({
          id: pass.id,
          code: pass.code,
          visitorName: pass.visitorName,
          phone: pass.phone,
          hostUnit: hostUnitStr,
          hostName: pass.hostUnit?.residents?.[0]?.name ?? null,
          vehicleNo: pass.vehicleNo,
          visitType: pass.type || "Guest",
          purpose: pass.purpose || "Visit",
          validFrom: d(pass.validFrom),
          validTo: d(pass.validTo),
          status: pass.status,
          checkInTime: vLog ? dt(vLog.checkIn) : pass.status === "Checked In" ? dt(pass.updatedAt) : null,
          checkOutTime: vLog?.checkOut ? dt(vLog.checkOut) : pass.status === "Checked Out" ? dt(pass.updatedAt) : null
        });
      }
      const whereClause = {};
      if (statusParam && statusParam !== "All") {
        if (statusParam === "Delivery") {
          whereClause.type = "Delivery";
        } else {
          whereClause.status = statusParam;
        }
      }
      let passes = await prisma.visitorPass.findMany({
        where: whereClause,
        include: {
          hostUnit: {
            include: {
              building: true,
              residents: { where: { status: "Active" }, take: 1 }
            }
          }
        },
        orderBy: { validFrom: "desc" },
        take: 100
      });
      if (passes.length === 0) {
        const firstUnit = await prisma.unit.findFirst({ include: { building: true, residents: true } });
        if (firstUnit) {
          const today = (0, import_dayjs3.default)().startOf("day");
          await prisma.$transaction(async (tx) => {
            await tx.visitorPass.createMany({
              data: [
                {
                  code: "VP-2024-0089",
                  visitorName: "U Aung Min",
                  phone: "09450123456",
                  hostUnitId: firstUnit.id,
                  vehicleNo: "3D-8821 (YGN)",
                  purpose: "Family visit and dinner",
                  validFrom: today.toDate(),
                  validTo: today.endOf("day").toDate(),
                  type: "Guest",
                  status: "Active"
                },
                {
                  code: "VP-2024-0090",
                  visitorName: "Ko Myo (Fiber Net)",
                  phone: "09972345678",
                  hostUnitId: firstUnit.id,
                  vehicleNo: "YGN-7C-1294",
                  purpose: "Internet router maintenance",
                  validFrom: today.toDate(),
                  validTo: today.endOf("day").toDate(),
                  type: "Contractor",
                  status: "Active"
                },
                {
                  code: "VP-2024-0091",
                  visitorName: "Ko Zaw (FoodPanda)",
                  phone: "09795112233",
                  hostUnitId: firstUnit.id,
                  vehicleNo: "12-W/9921",
                  purpose: "Food Delivery",
                  validFrom: today.toDate(),
                  validTo: today.endOf("day").toDate(),
                  type: "Delivery",
                  status: "Active"
                }
              ]
            });
          });
          passes = await prisma.visitorPass.findMany({
            include: {
              hostUnit: {
                include: {
                  building: true,
                  residents: { where: { status: "Active" }, take: 1 }
                }
              }
            },
            orderBy: { validFrom: "desc" },
            take: 100
          });
        }
      }
      const formatted = passes.map((pass) => {
        const hostUnitStr = pass.hostUnit ? `${pass.hostUnit.building?.name ? pass.hostUnit.building.name + " - " : ""}Unit ${pass.hostUnit.unitNumber}` : "-";
        return {
          id: pass.id,
          code: pass.code,
          visitorName: pass.visitorName,
          phone: pass.phone,
          hostUnit: hostUnitStr,
          hostName: pass.hostUnit?.residents?.[0]?.name ?? null,
          vehicleNo: pass.vehicleNo,
          visitType: pass.type || "Guest",
          purpose: pass.purpose || "Visit",
          validFrom: d(pass.validFrom),
          validTo: d(pass.validTo),
          status: pass.status,
          checkInTime: pass.status === "Checked In" ? dt(pass.updatedAt) : null,
          checkOutTime: pass.status === "Checked Out" ? dt(pass.updatedAt) : null
        };
      });
      const filtered = search ? formatted.filter(
        (p) => p.visitorName.toLowerCase().includes(search) || p.code.toLowerCase().includes(search) || p.hostUnit.toLowerCase().includes(search) || p.vehicleNo && p.vehicleNo.toLowerCase().includes(search) || p.visitType.toLowerCase().includes(search)
      ) : formatted;
      return import_server15.NextResponse.json(filtered);
    });
    actionBody = import_zod6.z.object({
      id: import_zod6.z.string().min(1),
      action: import_zod6.z.enum(["check-in", "check-out"])
    });
    POST7 = handle(async (req) => {
      await requireStaff(req);
      const input = actionBody.parse(await req.json());
      const pass = await prisma.visitorPass.findUnique({
        where: { id: input.id },
        include: { hostUnit: true }
      });
      if (!pass) {
        throw new HttpError(404, "Visitor pass not found");
      }
      const now = /* @__PURE__ */ new Date();
      if (input.action === "check-in") {
        await prisma.$transaction(async (tx) => {
          await tx.visitorPass.update({
            where: { id: pass.id },
            data: { status: "Checked In" }
          });
          await tx.visitor.create({
            data: {
              code: await nextCode(tx, "V"),
              name: pass.visitorName,
              phone: pass.phone,
              unitId: pass.hostUnitId,
              type: pass.type || "Guest",
              purpose: pass.purpose,
              checkIn: now,
              status: "Checked In"
            }
          });
        });
        return import_server15.NextResponse.json({
          id: pass.id,
          code: pass.code,
          visitorName: pass.visitorName,
          status: "Checked In",
          checkInTime: dt(now)
        });
      } else {
        await prisma.$transaction(async (tx) => {
          await tx.visitorPass.update({
            where: { id: pass.id },
            data: { status: "Checked Out" }
          });
          await tx.visitor.updateMany({
            where: { name: pass.visitorName, unitId: pass.hostUnitId, status: "Checked In" },
            data: { status: "Checked Out", checkOut: now }
          });
        });
        return import_server15.NextResponse.json({
          id: pass.id,
          code: pass.code,
          visitorName: pass.visitorName,
          status: "Checked Out",
          checkOutTime: dt(now)
        });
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

// apps/api/src/modules/operations.ts
var operationsRoutes = [
  ...resourceRoutes,
  route("/api/service-tasks/options", () => Promise.resolve().then(() => (init_route3(), route_exports3))),
  route("/api/staff/requests", () => Promise.resolve().then(() => (init_route4(), route_exports4))),
  route("/api/reports/[type]", () => Promise.resolve().then(() => (init_route5(), route_exports5))),
  route("/api/mobile/amenities", () => Promise.resolve().then(() => (init_route6(), route_exports6))),
  route("/api/mobile/bookings", () => Promise.resolve().then(() => (init_route7(), route_exports7))),
  route("/api/mobile/bookings/[id]", () => Promise.resolve().then(() => (init_route8(), route_exports8))),
  route("/api/mobile/invites", () => Promise.resolve().then(() => (init_route9(), route_exports9))),
  route("/api/mobile/invites/[id]", () => Promise.resolve().then(() => (init_route10(), route_exports10))),
  route("/api/mobile/requests", () => Promise.resolve().then(() => (init_route11(), route_exports11))),
  route("/api/mobile/staff/requests", () => Promise.resolve().then(() => (init_route12(), route_exports12))),
  route("/api/mobile/staff/inventory", () => Promise.resolve().then(() => (init_route13(), route_exports13))),
  route("/api/mobile/staff/visitors", () => Promise.resolve().then(() => (init_route14(), route_exports14)))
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
      const dynamic15 = /^\[([^\]]+)\]$/.exec(segments[i]);
      if (dynamic15) params[dynamic15[1]] = decodeURIComponent(parts[i]);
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

// apps/api/src/modules/operations/resources/maintenance.ts
var import_zod8 = require("zod");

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

// apps/api/src/modules/operations/resources/maintenance.ts
init_format();

// apps/api/src/shared/resources/timeline.ts
init_format();
function statusTimeline(r, steps, doneStatuses) {
  const idx = Math.max(steps.findIndex(([s]) => s === r.status), 0);
  const done = doneStatuses.includes(r.status);
  return steps.map(([, title, description], i) => ({
    title,
    description,
    date: i === 0 ? dt(r.createdAt) : i === idx ? dt(r.updatedAt) : "-",
    status: i < idx || done && i === idx ? "completed" : i === idx ? "active" : "pending"
  }));
}

// apps/api/src/modules/operations/resources/maintenance.ts
init_service_workflow();
init_session();
init_service_permissions();
var priorityColor = (p) => p === "High" || p === "Urgent" ? "red" : p === "Medium" ? "orange" : "blue";
var maintenanceResources = {
  technicians: {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "technician",
    prefix: "TECH",
    schema: import_zod8.z.object({ name: str, specialty: str, phone: optStr, status: str.default("Available") }),
    include: {
      workOrders: { where: { status: { in: ["Pending", "In Progress"] } }, orderBy: { date: "desc" }, take: 1 },
      _count: { select: { workOrders: true, requests: true } }
    },
    orderBy: { name: "asc" },
    label: (r) => `${r.name} (${r.specialty})`,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      specialty: r.specialty,
      phone: r.phone ?? "-",
      currentTask: r.workOrders?.[0]?.code ?? "None",
      totalJobs: r._count?.workOrders ?? 0,
      status: r.status
    })
  },
  "maintenance-requests": {
    permission: "maintenance",
    deleteRoles: [],
    model: "maintenanceRequest",
    prefix: "REQ",
    schema: import_zod8.z.object({
      unitId: ref,
      category: str,
      categories: import_zod8.z.array(str).max(20).default([]),
      approve: import_zod8.z.boolean().optional(),
      description: str,
      priority: str.default("Medium"),
      status: import_zod8.z.enum(["Pending", "In Progress", "Completed", "Cancelled"]).default("Pending"),
      date: date.default(() => /* @__PURE__ */ new Date()),
      cost: optMoney
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, take: 1, select: { name: true, phone: true } } } },
      technician: true,
      staff: { select: { id: true, name: true, department: true, position: true } },
      workOrders: { include: { staff: { select: { id: true, name: true, department: true, position: true } }, technician: true }, orderBy: { createdAt: "asc" } }
    },
    writeRoles: MANAGER_ROLES,
    whereForSession: (session) => canManageServices(session) ? {} : { workOrders: { some: { staff: { userId: session.user.id, status: "Active" } } } },
    includeForSession: (session) => ({
      unit: { include: { residents: { where: { status: "Active" }, take: 1, select: { name: true, phone: true } } } },
      workOrders: { where: canManageServices(session) ? {} : { staff: { userId: session.user.id, status: "Active" } }, include: { staff: { select: { id: true, name: true, department: true, position: true } }, technician: true }, orderBy: { createdAt: "asc" } }
    }),
    toData: prepareRequest,
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      unit: r.unit?.unitNumber ?? "-",
      resident: r.unit?.residents?.[0]?.name ?? "-",
      residentName: r.unit?.residents?.[0]?.name ?? "-",
      residentPhone: r.unit?.residents?.[0]?.phone ?? "-",
      assignedTechnician: r.technician ? `${r.technician.name} (${r.technician.specialty})` : "Unassigned",
      history: [
        { title: "Request submitted", date: dt(r.createdAt), description: r.description, status: "completed" },
        ...r.approvedAt ? [{ title: "Request approved", date: dt(r.approvedAt), description: "Service tasks created as Pending", status: "completed" }] : [],
        ...(r.workOrders ?? []).map((task) => ({ title: task.code + " | " + task.status, date: dt(task.createdAt), description: task.task + " | " + serializeTask(task).assignedTo + (task.complaintReason ? " | " + task.complaintReason : ""), status: ["Completed", "Cancelled"].includes(task.status) ? "completed" : "active" }))
      ],
      approvedAt: r.approvedAt ? dt(r.approvedAt) : null,
      categories: r.categories?.length ? r.categories : [r.category],
      tasks: (r.workOrders ?? []).map(serializeTask),
      taskCount: r.workOrders?.length ?? 0,
      category: r.categories?.length ? r.categories.join(", ") : r.category,
      description: r.description,
      priority: r.priority,
      status: r.status,
      date: d(r.date),
      technician: r.technician?.name ?? "Unassigned",
      assignedStaff: [...new Set((r.workOrders ?? []).map((t) => serializeTask(t).assignedTo).filter((name) => name !== "Unassigned"))].join(", ") || "Unassigned",
      staffId: r.staffId ?? null,
      cost: r.cost != null ? money(r.cost, ctx) : "-",
      color: priorityColor(r.priority)
    }),
    afterWrite: afterRequestWrite
  },
  "work-orders": {
    permission: "maintenance",
    model: "workOrder",
    prefix: "WO",
    writeRoles: MANAGER_ROLES,
    deleteRoles: [],
    whereForSession: (session) => canManageServices(session) ? {} : { staff: { userId: session.user.id, status: "Active" } },
    schema: import_zod8.z.object({
      requestId: ref,
      task: str,
      location: str,
      category: str.default("Other"),
      department: optStr,
      staffId: ref,
      technicianId: ref,
      followUpOfId: ref,
      complaintReason: optStr,
      priority: import_zod8.z.enum(["Low", "Medium", "High", "Urgent"]).default("Medium"),
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: import_zod8.z.enum(["Pending", "In Progress", "Completed", "Cancelled"]).default("Pending"),
      cost: optMoney
    }),
    include: { technician: true, staff: { select: { id: true, name: true, department: true, position: true } }, request: true, followUpOf: true },
    toData: prepareTask,
    orderBy: { date: "desc" },
    label: (r) => r.code + " " + r.task,
    serialize: (r, ctx) => ({ ...serializeTask(r), cost: r.cost != null ? money(r.cost, ctx) : "-" }),
    afterWrite: afterTaskWrite
  },
  "preventive-tasks": {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "preventiveTask",
    prefix: "PM",
    schema: import_zod8.z.object({
      equipment: str,
      location: str,
      frequency: str,
      nextDue: date,
      lastService: optDate,
      assignedTo: optStr,
      checklist: import_zod8.z.array(import_zod8.z.string()).default([]),
      status: str.default("Scheduled"),
      notes: optStr
    }),
    orderBy: { nextDue: "asc" },
    label: (r) => r.equipment,
    serialize: (r) => ({
      code: r.code,
      equipment: r.equipment,
      location: r.location,
      frequency: r.frequency,
      nextDue: d(r.nextDue),
      lastService: d(r.lastService),
      assignedTechnician: r.assignedTo ?? "-",
      description: r.notes ?? "",
      notes: r.notes ?? "",
      checklist: r.checklist ?? [],
      status: r.status,
      history: [
        { title: "Schedule Created", date: d(r.createdAt), description: `${r.frequency} maintenance plan`, status: "completed" },
        ...r.lastService ? [{ title: "Last Service", date: d(r.lastService), description: r.assignedTo ? `Completed by ${r.assignedTo}` : "Service completed", status: "completed" }] : [],
        { title: "Upcoming Service", date: d(r.nextDue), description: r.status, status: r.status === "Completed" ? "completed" : "active" }
      ]
    })
  },
  complaints: {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "complaint",
    prefix: "CMP",
    schema: import_zod8.z.object({
      residentId: ref,
      unitId: ref,
      subject: str,
      description: optStr,
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Pending"),
      response: optStr
    }),
    include: { resident: { include: { unit: true } }, unit: true },
    orderBy: { date: "desc" },
    label: (r) => `${r.code} ${r.subject}`,
    toData: async (input, tx, existing) => {
      if (input.response !== void 0 && input.response !== existing?.response) input.respondedAt = input.response ? /* @__PURE__ */ new Date() : null;
      if (input.residentId && !input.unitId) {
        const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
        if (resident?.unitId) input.unitId = resident.unitId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      resident: r.resident?.name ?? "-",
      residentName: r.resident?.name ?? "-",
      residentPhone: r.resident?.phone ?? "-",
      history: statusTimeline(
        r,
        [
          ["Pending", "Complaint Filed", "Complaint submitted"],
          ["In Progress", "Investigation Started", "Management is handling the complaint"],
          ["Resolved", "Resolved", "Complaint resolved"],
          ["Closed", "Closed", "Complaint closed"]
        ],
        ["Resolved", "Closed"]
      ),
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      subject: r.subject,
      description: r.description ?? "",
      response: r.response ?? "",
      respondedAt: r.respondedAt ? dt(r.respondedAt) : "",
      date: d(r.date),
      status: r.status
    })
  }
};

// apps/api/src/modules/operations/resources/parking.ts
var import_zod10 = require("zod");
init_format();
async function syncSlot(tx, slotId) {
  if (!slotId) return;
  const slot = await tx.parkingSlot.findUnique({ where: { id: slotId } });
  if (!slot || slot.status === "Maintenance" || slot.status === "Reserved") return;
  const active = await tx.vehicle.count({ where: { slotId, status: "Active" } });
  const status = active > 0 ? "Occupied" : "Available";
  if (slot.status !== status) await tx.parkingSlot.update({ where: { id: slotId }, data: { status } });
}
var parkingResources = {
  "parking-slots": {
    model: "parkingSlot",
    prefix: "P",
    manualCode: true,
    schema: import_zod10.z.object({
      code: str,
      zone: str,
      type: str.default("Resident"),
      status: str.default("Available"),
      unitId: ref,
      monthlyFee: money2.default(0)
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, take: 1 } } },
      vehicles: { where: { status: "Active" }, take: 1 }
    },
    orderBy: { code: "asc" },
    label: (r) => `${r.code} (${r.zone})`,
    serialize: (r, ctx) => {
      const vehicle = r.vehicles?.[0];
      const occupant = vehicle?.ownerName ?? r.unit?.residents?.[0]?.name ?? "-";
      return {
        code: r.code,
        zone: r.zone,
        type: r.type,
        unit: r.unit?.unitNumber ?? "-",
        resident: occupant,
        occupant,
        vehicle: vehicle?.plateNumber ?? "-",
        monthlyFee: money(r.monthlyFee, ctx),
        status: r.status,
        color: r.status === "Occupied" ? "blue" : r.status === "Available" ? "green" : "orange"
      };
    }
  },
  vehicles: {
    model: "vehicle",
    prefix: "VR",
    schema: import_zod10.z.object({
      ownerName: str,
      role: str.default("Resident"),
      unitId: ref,
      plateNumber: str,
      model: optStr,
      slotId: ref,
      status: str.default("Active")
    }),
    include: { unit: true, slot: true },
    orderBy: { ownerName: "asc" },
    label: (r) => `${r.plateNumber} (${r.ownerName})`,
    serialize: (r) => ({
      code: r.code,
      owner: r.ownerName,
      role: r.role,
      unit: r.unit?.unitNumber ?? "-",
      vehicle: r.plateNumber,
      model: r.model ?? "-",
      slot: r.slot?.code ?? "-",
      status: r.status
    }),
    afterWrite: async (tx, record, before) => {
      await syncSlot(tx, record?.slotId);
      if (before?.slotId && before.slotId !== record?.slotId) await syncSlot(tx, before.slotId);
    }
  },
  "guest-parking": {
    model: "guestParking",
    prefix: "GP",
    schema: import_zod10.z.object({
      guestName: str,
      hostUnitId: ref,
      plateNumber: str,
      slot: optStr,
      arrival: date.default(() => /* @__PURE__ */ new Date()),
      departure: optDate,
      status: str.default("Active")
    }),
    include: { hostUnit: true },
    orderBy: { arrival: "desc" },
    label: (r) => r.code,
    toData: (input) => {
      if (input.status === "Departed" && !input.departure) input.departure = /* @__PURE__ */ new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      guestName: r.guestName,
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      vehicle: r.plateNumber,
      slot: r.slot ?? "-",
      arrival: dt(r.arrival),
      departure: dt(r.departure),
      status: r.status
    })
  },
  "parking-fees": {
    model: "parkingFee",
    prefix: "FEE",
    schema: import_zod10.z.object({
      vehicleId: ref,
      slotId: ref,
      type: str.default("Monthly"),
      amount: money2,
      date: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Unpaid")
    }),
    include: { vehicle: { include: { slot: true } }, slot: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    toData: async (input, tx) => {
      if (input.vehicleId && !input.slotId) {
        const v = await tx.vehicle.findUnique({ where: { id: input.vehicleId } });
        if (v?.slotId) input.slotId = v.slotId;
      }
      return input;
    },
    serialize: (r, ctx) => ({
      code: r.code,
      vehicle: r.vehicle?.plateNumber ?? "-",
      owner: r.vehicle?.ownerName ?? "-",
      slot: r.slot?.code ?? r.vehicle?.slot?.code ?? "-",
      type: r.type,
      amount: money(r.amount, ctx),
      date: d(r.date),
      status: r.status
    })
  }
};

// apps/api/src/modules/operations/resources/visitors.ts
var import_zod12 = require("zod");
init_format();
init_session();
var visitorResources = {
  visitors: {
    model: "visitor",
    prefix: "V",
    schema: import_zod12.z.object({
      name: str,
      phone: optStr,
      unitId: ref,
      type: str.default("Guest"),
      purpose: optStr,
      idType: optStr,
      idNumber: optStr,
      checkIn: date.default(() => /* @__PURE__ */ new Date()),
      expectedOut: optDate,
      checkOut: optDate,
      status: str.default("Checked In")
    }),
    include: { unit: true },
    orderBy: { checkIn: "desc" },
    label: (r) => r.name,
    toData: (input) => {
      if (input.status === "Checked Out" && !input.checkOut) input.checkOut = /* @__PURE__ */ new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      passNo: r.code,
      name: r.name,
      visitor: r.name,
      phone: r.phone ?? "-",
      unit: r.unit?.unitNumber ?? "-",
      host: r.unit?.unitNumber ?? "-",
      hostUnit: r.unit?.unitNumber ?? "-",
      type: r.type,
      purpose: r.purpose ?? "-",
      date: d(r.checkIn),
      time: tm(r.checkIn),
      checkIn: tm(r.checkIn),
      entryTime: dt(r.checkIn),
      expectedOut: tm(r.expectedOut),
      exitTime: dt(r.checkOut),
      idType: r.idType ?? "-",
      idNumber: r.idNumber ?? "-",
      duration: (() => {
        if (!r.checkOut) return "Ongoing";
        const mins = Math.round((+r.checkOut - +r.checkIn) / 6e4);
        return `${Math.floor(mins / 60)}h ${mins % 60}m`;
      })(),
      status: r.status,
      // Wording used by the history page and dashboard
      historyStatus: r.status === "Checked Out" ? "Checked Out" : "Inside",
      inOut: r.status === "Checked Out" ? "Out" : "In",
      color: r.type === "Delivery" ? "pink" : r.type === "Maintenance" ? "orange" : "cyan"
    })
  },
  "visitor-passes": {
    model: "visitorPass",
    prefix: "VP",
    schema: import_zod12.z.object({
      visitorName: str,
      phone: optStr,
      hostUnitId: ref,
      vehicleNo: optStr,
      purpose: optStr,
      validFrom: date,
      validTo: date,
      type: str.default("Single Entry"),
      status: str.default("Active")
    }),
    include: { hostUnit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
    orderBy: { validFrom: "desc" },
    label: (r) => `${r.code} ${r.visitorName}`,
    serialize: (r) => ({
      code: r.code,
      visitor: r.visitorName,
      phone: r.phone ?? "-",
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      hostName: r.hostUnit?.residents?.[0]?.name ?? "-",
      vehicleNo: r.vehicleNo ?? "-",
      purpose: r.purpose ?? "-",
      registeredAt: dt(r.createdAt),
      validFrom: d(r.validFrom),
      validTo: d(r.validTo),
      type: r.type,
      status: r.status === "Active" && d(r.validTo) < d(/* @__PURE__ */ new Date()) ? "Expired" : r.status
    })
  },
  deliveries: {
    model: "delivery",
    prefix: "DL",
    schema: import_zod12.z.object({
      company: str,
      driverName: optStr,
      phone: optStr,
      unitId: ref,
      recipientName: optStr,
      item: str,
      gate: str.default("Main Gate"),
      arrival: date.default(() => /* @__PURE__ */ new Date()),
      departure: optDate,
      status: str.default("Arrived")
    }),
    include: { unit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
    orderBy: { arrival: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      company: r.company,
      unit: r.unit?.unitNumber ?? "-",
      item: r.item,
      driverName: r.driverName ?? "-",
      phone: r.phone ?? "-",
      recipientName: r.recipientName ?? r.unit?.residents?.[0]?.name ?? "-",
      gate: r.gate,
      arrival: dt(r.arrival),
      departure: dt(r.departure),
      status: r.status
    })
  },
  "visitor-approvals": {
    model: "visitorApproval",
    prefix: "SA",
    schema: import_zod12.z.object({
      visitorName: str,
      hostUnitId: ref,
      gate: str.default("Main Gate"),
      purpose: optStr,
      notes: optStr,
      securityOfficer: optStr,
      requestedAt: date.default(() => /* @__PURE__ */ new Date()),
      status: str.default("Pending")
    }),
    include: { hostUnit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
    orderBy: { requestedAt: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      visitor: r.visitorName,
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      hostName: r.hostUnit?.residents?.[0]?.name ?? "-",
      gate: r.gate,
      purpose: r.purpose ?? "-",
      notes: r.notes ?? "",
      securityOfficer: r.securityOfficer ?? "-",
      requestedAt: dt(r.requestedAt),
      status: r.status
    })
  }
};
var bookingSchema = import_zod12.z.object({
  residentId: ref,
  unitId: ref,
  startAt: date,
  endAt: optDate,
  guests: int.min(0).default(0),
  trainer: bool.default(false),
  room: optStr,
  note: optStr,
  status: str.default("Pending")
});
var booking = (kind, prefix) => ({
  model: "amenityBooking",
  prefix,
  where: { kind },
  defaults: { kind },
  schema: bookingSchema,
  include: { resident: { include: { unit: true } }, unit: true },
  orderBy: { startAt: "desc" },
  label: (r) => r.code,
  toData: async (input, tx) => {
    if (input.residentId && !input.unitId) {
      const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
      if (resident?.unitId) input.unitId = resident.unitId;
    }
    if (input.startAt && input.endAt && input.endAt <= input.startAt) {
      throw new HttpError(400, "End time must be after start time");
    }
    return input;
  },
  serialize: (r) => {
    const session = r.endAt ? `${tm(r.startAt)} - ${tm(r.endAt)}` : tm(r.startAt);
    return {
      code: r.code,
      resident: r.resident?.name ?? "-",
      organizer: r.resident?.name ?? "-",
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      date: d(r.startAt),
      session,
      datetime: `${d(r.startAt)} ${session}`,
      eventDate: dt(r.startAt),
      guests: kind === "POOL" ? `${r.guests} Guests` : r.guests,
      trainer: r.trainer ? "Yes" : "No",
      room: r.room ?? "-",
      note: r.note ?? "",
      status: r.status
    };
  }
});
var amenityResources = {
  amenities: {
    model: "amenity",
    prefix: "AM",
    schema: import_zod12.z.object({
      title: str,
      description: optStr,
      image: optStr,
      location: optStr,
      type: str.default("Indoor"),
      rules: import_zod12.z.array(import_zod12.z.string()).default([]),
      status: str.default("Open"),
      capacity: optInt,
      schedule: optStr,
      icon: str.default("building"),
      color: str.default("blue")
    }),
    orderBy: { title: "asc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      description: r.description ?? "",
      image: r.image || null,
      location: r.location ?? "-",
      type: r.type,
      rules: r.rules ?? [],
      status: r.status,
      capacity: r.capacity != null ? `${r.capacity} people` : "-",
      schedule: r.schedule ?? "-",
      icon: r.icon,
      color: r.color
    })
  },
  "gym-bookings": booking("GYM", "GB"),
  "pool-bookings": booking("POOL", "PB"),
  "meeting-bookings": booking("MEETING", "MR"),
  "event-bookings": booking("EVENT", "EH")
};

// apps/api/src/operations.ts
startService("operations", operationsRoutes, { ...maintenanceResources, ...parkingResources, ...visitorResources, ...amenityResources });
//# sourceMappingURL=operations.cjs.map
