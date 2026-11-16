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

// apps/api/src/modules/integration/routes/controllers/route.ts
var route_exports = {};
__export(route_exports, {
  GET: () => GET,
  POST: () => POST
});
async function GET(req) {
  try {
    await requireSession();
    const [controllers, units] = await Promise.all([
      prisma.modbusController.findMany({
        include: {
          devices: { orderBy: { coilAddress: "asc" } },
          condoUnit: { select: { id: true, unitNumber: true } }
        },
        orderBy: { name: "asc" }
      }),
      prisma.unit.findMany({
        select: {
          id: true,
          unitNumber: true,
          building: { select: { name: true } },
          floor: { select: { name: true } }
        },
        orderBy: { unitNumber: "asc" }
      })
    ]);
    return import_server2.NextResponse.json({ controllers, units });
  } catch (err) {
    if (err?.status) return import_server2.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server2.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
async function POST(req) {
  try {
    await requireSession();
    const raw = await req.json();
    const body = createSchema.parse(raw);
    const code = `CTRL-${Date.now()}`;
    const controller = await prisma.modbusController.create({
      data: {
        name: body.name,
        ip: body.ip,
        port: body.port,
        unitId: body.unitId,
        condoUnitId: body.condoUnitId && body.condoUnitId.trim() !== "" ? body.condoUnitId : null,
        status: body.status,
        code
      },
      include: {
        devices: true,
        condoUnit: { select: { id: true, unitNumber: true } }
      }
    });
    return import_server2.NextResponse.json({ controller }, { status: 201 });
  } catch (err) {
    if (err?.status) return import_server2.NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof import_zod.z.ZodError) return import_server2.NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return import_server2.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server2, import_zod, createSchema;
var init_route = __esm({
  "apps/api/src/modules/integration/routes/controllers/route.ts"() {
    "use strict";
    import_server2 = require("next/server");
    init_db();
    init_session();
    import_zod = require("zod");
    createSchema = import_zod.z.object({
      name: import_zod.z.string().min(1),
      ip: import_zod.z.string().min(1),
      port: import_zod.z.number().int().min(1).max(65535).default(502),
      unitId: import_zod.z.number().int().min(1).max(247).default(1),
      condoUnitId: import_zod.z.string().nullable().optional(),
      status: import_zod.z.enum(["Active", "Inactive"]).default("Active")
    });
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/route.ts
var route_exports2 = {};
__export(route_exports2, {
  DELETE: () => DELETE,
  GET: () => GET2,
  PATCH: () => PATCH
});
async function GET2(_req, { params }) {
  try {
    await requireSession();
    const controller = await prisma.modbusController.findUnique({
      where: { id: params.id },
      include: {
        devices: { orderBy: { coilAddress: "asc" } },
        condoUnit: { select: { id: true, unitNumber: true } }
      }
    });
    if (!controller) return import_server3.NextResponse.json({ error: "Not found" }, { status: 404 });
    return import_server3.NextResponse.json({ controller });
  } catch (err) {
    if (err?.status) return import_server3.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server3.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
async function PATCH(req, { params }) {
  try {
    await requireSession();
    const body = await req.json();
    const updateData = { ...body };
    if ("condoUnitId" in updateData) {
      updateData.condoUnitId = updateData.condoUnitId && String(updateData.condoUnitId).trim() !== "" ? updateData.condoUnitId : null;
    }
    if ("port" in updateData) {
      updateData.port = Number(updateData.port);
    }
    if ("unitId" in updateData) {
      updateData.unitId = Number(updateData.unitId);
    }
    const controller = await prisma.modbusController.update({
      where: { id: params.id },
      data: updateData,
      include: {
        devices: { orderBy: { coilAddress: "asc" } },
        condoUnit: { select: { id: true, unitNumber: true } }
      }
    });
    return import_server3.NextResponse.json({ controller });
  } catch (err) {
    if (err?.status) return import_server3.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server3.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
async function DELETE(_req, { params }) {
  try {
    await requireSession();
    await prisma.modbusController.delete({ where: { id: params.id } });
    return import_server3.NextResponse.json({ ok: true });
  } catch (err) {
    if (err?.status) return import_server3.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server3.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server3;
var init_route2 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/route.ts"() {
    "use strict";
    import_server3 = require("next/server");
    init_db();
    init_session();
  }
});

// apps/api/src/modules/integration/services/modbus-service.ts
async function withLock(controllerId, fn) {
  const prev = _locks.get(controllerId) ?? Promise.resolve();
  let resolve;
  const next = new Promise((r) => resolve = r);
  _locks.set(controllerId, next);
  await prev;
  try {
    return await fn();
  } finally {
    setTimeout(() => {
      resolve();
      if (_locks.get(controllerId) === next) _locks.delete(controllerId);
    }, COMMAND_COOLDOWN_MS);
  }
}
function buildFC05(unitId, coilAddr, on, txId = 1) {
  const buf = Buffer.alloc(12);
  buf.writeUInt16BE(txId, 0);
  buf.writeUInt16BE(0, 2);
  buf.writeUInt16BE(6, 4);
  buf.writeUInt8(unitId, 6);
  buf.writeUInt8(5, 7);
  buf.writeUInt16BE(coilAddr, 8);
  buf.writeUInt16BE(on ? 65280 : 0, 10);
  return buf;
}
function buildFC01(unitId, coilAddr, count = 1, txId = 2) {
  const buf = Buffer.alloc(12);
  buf.writeUInt16BE(txId, 0);
  buf.writeUInt16BE(0, 2);
  buf.writeUInt16BE(6, 4);
  buf.writeUInt8(unitId, 6);
  buf.writeUInt8(1, 7);
  buf.writeUInt16BE(coilAddr, 8);
  buf.writeUInt16BE(count, 10);
  return buf;
}
function sendModbusFrame(socket, frame) {
  return new Promise((resolve, reject) => {
    const onData = (data) => {
      cleanup();
      if (data.length < 8) {
        return reject(new Error("Invalid Modbus response length"));
      }
      const fc = data[7];
      if (fc & 128) {
        const errCode = data.length > 8 ? data[8] : 0;
        return reject(new Error(`Modbus Exception Response FC=0x${fc.toString(16)} code=${errCode}`));
      }
      resolve(data);
    };
    const onError = (err) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      socket.removeListener("data", onData);
      socket.removeListener("error", onError);
    };
    socket.on("data", onData);
    socket.on("error", onError);
    socket.write(frame);
  });
}
function executeWriteAndVerify(ip, port, unitId, coilAddr, desiredState) {
  return new Promise((resolve, reject) => {
    const socket = new import_net.default.Socket();
    let settled = false;
    const done = (err, result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else if (result) resolve(result);
      else reject(new Error("Unknown execution termination"));
    };
    const timer = setTimeout(() => done(new Error("Modbus TCP timeout")), TIMEOUT_MS);
    socket.connect(port, ip, async () => {
      try {
        await sendModbusFrame(socket, buildFC05(unitId, coilAddr, desiredState, 1));
        const readResp = await sendModbusFrame(socket, buildFC01(unitId, coilAddr, 1, 2));
        clearTimeout(timer);
        if (readResp.length < 10) {
          throw new Error("Invalid FC 01 response length");
        }
        const coilByte = readResp[9];
        const actualState = (coilByte & 1) === 1;
        if (actualState === desiredState) {
          done(void 0, { status: "succeeded", actualState });
        } else {
          done(void 0, { status: "verification_failed", actualState });
        }
      } catch (e) {
        clearTimeout(timer);
        done(e);
      }
    });
    socket.on("error", (err) => {
      clearTimeout(timer);
      done(err);
    });
    socket.on("close", () => {
      clearTimeout(timer);
      if (!settled) done(new Error("Connection closed unexpectedly"));
    });
  });
}
async function setCoilAndVerify(controller, device, state) {
  return withLock(controller.id, async () => {
    try {
      const res = await executeWriteAndVerify(
        controller.ip,
        controller.port,
        controller.unitId,
        device.coilAddress,
        state
      );
      return {
        status: res.status,
        requestedState: state,
        actualState: res.actualState
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.toLowerCase().includes("timeout");
      return {
        status: isTimeout ? "timeout" : "unknown",
        requestedState: state,
        error: msg
      };
    }
  });
}
var import_net, _locks, COMMAND_COOLDOWN_MS, TIMEOUT_MS;
var init_modbus_service = __esm({
  "apps/api/src/modules/integration/services/modbus-service.ts"() {
    "use strict";
    import_net = __toESM(require("net"));
    _locks = /* @__PURE__ */ new Map();
    COMMAND_COOLDOWN_MS = 100;
    TIMEOUT_MS = 3e3;
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/test/route.ts
var route_exports3 = {};
__export(route_exports3, {
  POST: () => POST2
});
async function POST2(req, { params }) {
  try {
    const session = await requireSession();
    const body = testSchema.parse(await req.json());
    const device = await prisma.modbusDevice.findUnique({
      where: { id: body.deviceId, controllerId: params.id },
      include: { controller: true }
    });
    if (!device) {
      return import_server4.NextResponse.json({ error: "Device not found" }, { status: 404 });
    }
    const execResult = await setCoilAndVerify(
      {
        id: device.controller.id,
        ip: device.controller.ip,
        port: device.controller.port,
        unitId: device.controller.unitId
      },
      { id: device.id, coilAddress: device.coilAddress },
      body.on
    );
    await prisma.modbusCommandLog.create({
      data: {
        controllerId: device.controller.id,
        deviceId: device.id,
        residentId: null,
        requestId: `admin-test-${Date.now()}`,
        command: body.on,
        result: execResult.status,
        errorMessage: execResult.error ? `[Admin: ${session.user?.name ?? "Admin"}] ${execResult.error}` : null
      }
    });
    if (execResult.status === "succeeded" && execResult.actualState !== void 0) {
      await prisma.modbusDevice.update({
        where: { id: device.id },
        data: {
          reportedState: execResult.actualState,
          desiredState: execResult.actualState,
          state: execResult.actualState
        }
      });
      await prisma.modbusController.update({
        where: { id: device.controller.id },
        data: { lastSeenAt: /* @__PURE__ */ new Date() }
      });
    }
    return import_server4.NextResponse.json({
      status: execResult.status,
      requestedState: body.on,
      actualState: execResult.actualState,
      error: execResult.error
    });
  } catch (err) {
    if (err?.status) return import_server4.NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof import_zod2.z.ZodError) return import_server4.NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return import_server4.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server4, import_zod2, testSchema;
var init_route3 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/test/route.ts"() {
    "use strict";
    import_server4 = require("next/server");
    init_db();
    init_session();
    init_modbus_service();
    import_zod2 = require("zod");
    testSchema = import_zod2.z.object({
      deviceId: import_zod2.z.string().min(1),
      on: import_zod2.z.boolean()
    });
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/logs/route.ts
var route_exports4 = {};
__export(route_exports4, {
  GET: () => GET3
});
async function GET3(_req, { params }) {
  try {
    await requireSession();
    const logs = await prisma.modbusCommandLog.findMany({
      where: { controllerId: params.id },
      include: { device: { select: { name: true } } },
      orderBy: { executedAt: "desc" },
      take: 100
    });
    return import_server5.NextResponse.json({ logs });
  } catch (err) {
    if (err?.status) return import_server5.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server5.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server5;
var init_route4 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/logs/route.ts"() {
    "use strict";
    import_server5 = require("next/server");
    init_db();
    init_session();
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/devices/route.ts
var route_exports5 = {};
__export(route_exports5, {
  POST: () => POST3
});
async function POST3(req, { params }) {
  try {
    await requireSession();
    const body = deviceSchema.parse(await req.json());
    const code = `DEV-${Date.now()}`;
    const device = await prisma.modbusDevice.create({
      data: { ...body, code, controllerId: params.id }
    });
    return import_server6.NextResponse.json({ device }, { status: 201 });
  } catch (err) {
    if (err?.status) return import_server6.NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof import_zod3.z.ZodError) return import_server6.NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return import_server6.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server6, import_zod3, deviceSchema;
var init_route5 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/devices/route.ts"() {
    "use strict";
    import_server6 = require("next/server");
    init_db();
    init_session();
    import_zod3 = require("zod");
    deviceSchema = import_zod3.z.object({
      name: import_zod3.z.string().min(1),
      icon: import_zod3.z.string().default("lightbulb"),
      coilAddress: import_zod3.z.number().int().min(0).max(65535),
      status: import_zod3.z.enum(["Active", "Inactive"]).default("Active")
    });
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/devices/batch/route.ts
var route_exports6 = {};
__export(route_exports6, {
  POST: () => POST4
});
async function POST4(_req, { params }) {
  try {
    await requireSession();
    const controller = await prisma.modbusController.findUnique({
      where: { id: params.id },
      include: { devices: true }
    });
    if (!controller) {
      return import_server7.NextResponse.json({ error: "Controller not found" }, { status: 404 });
    }
    const existingAddrs = new Set(controller.devices.map((d) => d.coilAddress));
    const created = [];
    for (const c of DEFAULT_8_COILS) {
      if (!existingAddrs.has(c.coilAddress)) {
        const dev = await prisma.modbusDevice.create({
          data: {
            controllerId: params.id,
            name: c.name,
            coilAddress: c.coilAddress,
            icon: c.icon,
            code: `DEV-${params.id.slice(-4)}-${c.coilAddress}-${Date.now()}`,
            status: "Active"
          }
        });
        created.push(dev);
      }
    }
    return import_server7.NextResponse.json({
      message: `Created ${created.length} default coils.`,
      devices: created
    });
  } catch (err) {
    if (err?.status) return import_server7.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server7.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server7, DEFAULT_8_COILS;
var init_route6 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/devices/batch/route.ts"() {
    "use strict";
    import_server7 = require("next/server");
    init_db();
    init_session();
    DEFAULT_8_COILS = [
      { name: "\u1027\u100A\u1037\u103A\u1001\u1014\u103A\u1038 \u1019\u102E\u1038 \u1041 (Living Room Light 1)", coilAddress: 0, icon: "lightbulb" },
      { name: "\u1027\u100A\u1037\u103A\u1001\u1014\u103A\u1038 \u1019\u102E\u1038 \u1042 (Living Room Light 2)", coilAddress: 1, icon: "lightbulb" },
      { name: "\u1021\u102D\u1015\u103A\u1001\u1014\u103A\u1038 \u1019\u102E\u1038 (Bedroom Light)", coilAddress: 2, icon: "lightbulb" },
      { name: "\u1019\u102E\u1038\u1016\u102D\u102F\u1001\u103B\u1031\u102C\u1004\u103A \u1019\u102E\u1038 (Kitchen Light)", coilAddress: 3, icon: "lightbulb" },
      { name: "\u1015\u1014\u103A\u1000\u102C (Ceiling Fan)", coilAddress: 4, icon: "fan" },
      { name: "\u1021\u1032\u1000\u103D\u1014\u103A\u1038 (Air Conditioner)", coilAddress: 5, icon: "ac" },
      { name: "\u101B\u1031\u1005\u102F\u1015\u103A\u1005\u1000\u103A / \u101B\u1031\u1015\u1030\u1005\u1000\u103A (Pump / Heater)", coilAddress: 6, icon: "pump" },
      { name: "\u1005\u1019\u1010\u103A \u1010\u1036\u1001\u102B\u1038\u101C\u1031\u102C\u1037\u1001\u103A (Smart Door Lock)", coilAddress: 7, icon: "lock" }
    ];
  }
});

// apps/api/src/modules/integration/routes/controllers/[id]/devices/[deviceId]/route.ts
var route_exports7 = {};
__export(route_exports7, {
  DELETE: () => DELETE2,
  PATCH: () => PATCH2
});
async function PATCH2(req, { params }) {
  try {
    await requireSession();
    const body = updateDeviceSchema.parse(await req.json());
    const device = await prisma.modbusDevice.update({
      where: { id: params.deviceId, controllerId: params.id },
      data: body
    });
    return import_server8.NextResponse.json({ device });
  } catch (err) {
    if (err?.status) return import_server8.NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof import_zod4.z.ZodError) return import_server8.NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return import_server8.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
async function DELETE2(_req, { params }) {
  try {
    await requireSession();
    await prisma.modbusDevice.delete({
      where: { id: params.deviceId, controllerId: params.id }
    });
    return import_server8.NextResponse.json({ ok: true });
  } catch (err) {
    if (err?.status) return import_server8.NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return import_server8.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server8, import_zod4, updateDeviceSchema;
var init_route7 = __esm({
  "apps/api/src/modules/integration/routes/controllers/[id]/devices/[deviceId]/route.ts"() {
    "use strict";
    import_server8 = require("next/server");
    init_db();
    init_session();
    import_zod4 = require("zod");
    updateDeviceSchema = import_zod4.z.object({
      name: import_zod4.z.string().min(1).optional(),
      icon: import_zod4.z.string().optional(),
      coilAddress: import_zod4.z.number().int().min(0).max(65535).optional(),
      status: import_zod4.z.enum(["Active", "Inactive"]).optional()
    });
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

// apps/api/src/modules/integration/routes/mobile/controls/route.ts
var route_exports8 = {};
__export(route_exports8, {
  GET: () => GET4,
  POST: () => POST5
});
async function GET4(req) {
  try {
    const resident = await requireResident(req);
    const unitId = requireUnit(resident);
    const controllers = await prisma.modbusController.findMany({
      where: { condoUnitId: unitId, status: "Active" },
      include: {
        devices: {
          where: { status: "Active" },
          orderBy: { coilAddress: "asc" }
        }
      },
      orderBy: { name: "asc" }
    });
    return import_server9.NextResponse.json({ controllers });
  } catch (err) {
    if (err instanceof HttpError) return import_server9.NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[controls GET]", err);
    return import_server9.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
async function POST5(req) {
  try {
    const resident = await requireResident(req);
    const unitId = requireUnit(resident);
    const body = schema.parse(await req.json());
    if (body.requestId) {
      const existing = await prisma.modbusCommandLog.findFirst({
        where: { requestId: body.requestId, deviceId: body.deviceId },
        orderBy: { executedAt: "desc" }
      });
      if (existing && existing.result === "succeeded") {
        return import_server9.NextResponse.json({
          status: "succeeded",
          desiredState: existing.command,
          reportedState: existing.command,
          logId: existing.id
        });
      }
    }
    const device = await prisma.modbusDevice.findUnique({
      where: { id: body.deviceId },
      include: { controller: true }
    });
    if (!device || device.status !== "Active") {
      throw new HttpError(404, "Device not found");
    }
    if (device.controller.condoUnitId !== unitId) {
      throw new HttpError(403, "You do not have access to this device");
    }
    if (device.controller.status !== "Active") {
      throw new HttpError(422, "Controller is offline or inactive");
    }
    await prisma.modbusDevice.update({
      where: { id: device.id },
      data: { desiredState: body.on }
    });
    const execResult = await setCoilAndVerify(
      {
        id: device.controller.id,
        ip: device.controller.ip,
        port: device.controller.port,
        unitId: device.controller.unitId
      },
      { id: device.id, coilAddress: device.coilAddress },
      body.on
    );
    const log = await prisma.modbusCommandLog.create({
      data: {
        controllerId: device.controller.id,
        deviceId: device.id,
        residentId: resident.id,
        requestId: body.requestId ?? null,
        command: body.on,
        result: execResult.status,
        errorMessage: execResult.error ?? null
      }
    });
    if (execResult.status === "succeeded" && execResult.actualState !== void 0) {
      await prisma.modbusDevice.update({
        where: { id: device.id },
        data: {
          reportedState: execResult.actualState,
          state: execResult.actualState
        }
      });
      await prisma.modbusController.update({
        where: { id: device.controller.id },
        data: { lastSeenAt: /* @__PURE__ */ new Date() }
      });
    }
    if (execResult.status !== "succeeded") {
      return import_server9.NextResponse.json(
        {
          status: execResult.status,
          desiredState: body.on,
          reportedState: execResult.actualState ?? device.reportedState,
          error: execResult.error ?? `Command status: ${execResult.status}`,
          logId: log.id
        },
        { status: 502 }
      );
    }
    return import_server9.NextResponse.json({
      status: "succeeded",
      desiredState: body.on,
      reportedState: execResult.actualState,
      logId: log.id
    });
  } catch (err) {
    if (err instanceof HttpError) return import_server9.NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof import_zod5.z.ZodError) return import_server9.NextResponse.json({ error: err.errors[0]?.message ?? "Invalid input" }, { status: 400 });
    console.error("[controls POST]", err);
    return import_server9.NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
var import_server9, import_zod5, schema;
var init_route8 = __esm({
  "apps/api/src/modules/integration/routes/mobile/controls/route.ts"() {
    "use strict";
    import_server9 = require("next/server");
    init_db();
    init_mobile_auth();
    init_modbus_service();
    init_session();
    import_zod5 = require("zod");
    schema = import_zod5.z.object({
      deviceId: import_zod5.z.string().min(1),
      on: import_zod5.z.boolean(),
      requestId: import_zod5.z.string().optional()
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

// apps/api/src/modules/integration.ts
var integrationRoutes = [
  route("/api/controllers", () => Promise.resolve().then(() => (init_route(), route_exports))),
  route("/api/controllers/[id]", () => Promise.resolve().then(() => (init_route2(), route_exports2))),
  route("/api/controllers/[id]/test", () => Promise.resolve().then(() => (init_route3(), route_exports3))),
  route("/api/controllers/[id]/logs", () => Promise.resolve().then(() => (init_route4(), route_exports4))),
  route("/api/controllers/[id]/devices", () => Promise.resolve().then(() => (init_route5(), route_exports5))),
  route("/api/controllers/[id]/devices/batch", () => Promise.resolve().then(() => (init_route6(), route_exports6))),
  route("/api/controllers/[id]/devices/[deviceId]", () => Promise.resolve().then(() => (init_route7(), route_exports7))),
  route("/api/mobile/controls", () => Promise.resolve().then(() => (init_route8(), route_exports8)))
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
      const dynamic = /^\[([^\]]+)\]$/.exec(segments[i]);
      if (dynamic) params[dynamic[1]] = decodeURIComponent(parts[i]);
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

// apps/api/src/integration.ts
startService("integration", integrationRoutes, {});
//# sourceMappingURL=integration.cjs.map
