import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "next-auth/jwt";
import { prisma } from "../src/lib/prisma";
import { nativeId, nativeTemplate } from "../src/lib/native-modules";
import { moduleDefinition } from "../src/lib/configured-modules";
import { issueToken } from "../src/lib/server/mobile-auth";

test(
  "resident bills and payment reports apply scope before calculating totals",
  { skip: !process.env.NATIVE_HTTP_TEST },
  async () => {
    const origin = new URL(process.env.NATIVE_HTTP_TEST!);
    assert.equal(origin.hostname, "127.0.0.1");
    const db = new URL(process.env.DATABASE_URL!);
    assert.equal(db.hostname, "127.0.0.1");
    assert.equal(db.pathname, "/native_modules_fixture");
    const role = await prisma.role.create({
      data: {
        code: "API-T",
        name: "Super Admin",
        permissions: [
          "billing",
          "reports",
          "property",
          "maintenance",
          "settings",
        ],
      },
    });
    const user = await prisma.user.create({
      data: {
        code: "API-U",
        name: "Report reader",
        email: "reports@fixture.invalid",
        roleId: role.id,
        password: "fixture",
      },
    });
    const unit = await prisma.unit.create({
      data: { code: "U-A", unitNumber: "A" },
    });
    const other = await prisma.unit.create({
      data: { code: "U-B", unitNumber: "B" },
    });
    const resident = await prisma.resident.create({
      data: {
        code: "RES-A",
        name: "A",
        unitId: unit.id,
        roleId: role.id,
        appPassword: "fixture",
      },
    });
    const fees = await Promise.all(
      [
        [unit.id, "visible", 10],
        [unit.id, "hidden", 20],
        [other.id, "visible", 40],
      ].map(([unitId, month, amount], i) =>
        prisma.maintenanceFee.create({
          data: {
            code: "MF-" + i,
            month: String(month),
            amount: Number(amount),
            unitId: String(unitId),
            dueDate: new Date(),
          },
        }),
      ),
    );
    const token = await encode({
      secret: process.env.NEXTAUTH_SECRET!,
      token: {
        id: user.id,
        sub: user.id,
        passwordLogin: true,
        name: user.name,
      },
    });
    const get = (path: string, mobile = false) =>
      fetch(new URL(path, origin), {
        headers: mobile
          ? {
              authorization:
                "Bearer " + issueToken(resident.id, resident.appPassword!),
            }
          : { cookie: "next-auth.session-token=" + token },
      });
    const key = "maintenance-fees",
      id = nativeId(key);
    const draft = nativeTemplate(key);
    async function publish(
      scope: string,
      extra: object = {},
      hideAmount = false,
    ) {
      const definition = moduleDefinition.parse({
        ...draft,
        fields: draft.fields.map((f) =>
          f.key === "amount" && hideAmount
            ? { ...f, readRoles: ["unrelated"] }
            : f,
        ),
        grants: [{ roleId: role.id, action: "view", scope, ...extra }],
      });
      await prisma.configuredModule.upsert({
        where: { id },
        create: { id, draft: definition, published: definition },
        update: { published: definition },
      });
    }
    async function mobileTotal(expected: number) {
      const response = await get("/api/mobile/bills", true);
      assert.equal(response.status, 200, await response.clone().text());
      const data = await response.json();
      assert.equal(data.totalDue, expected);
      assert.ok(!data.bills.some((b: { id: string }) => b.id === fees[2].id));
    }
    await mobileTotal(30);
    await publish("custom", {
      conditions: [{ field: "month", equals: "visible" }],
    });
    await mobileTotal(10);
    const response = await get("/api/reports/payment");
    assert.equal(response.status, 200, await response.clone().text());
    const report = await response.json();
    const feeGroups = report.filter(
      (r: { title: string }) => r.title === "Maintenance Fee Collection",
    );
    assert.equal(
      feeGroups.reduce((n: number, r: { records: number }) => n + r.records, 0),
      2,
    );
    await prisma.configuredRecord.create({
      data: {
        id: id + ":" + fees[0].id,
        moduleId: id,
        ownerId: resident.id,
        department: "East",
        values: {},
        state: "Unpaid",
      },
    });
    await publish("own");
    await mobileTotal(10);
    await publish("cross", { departments: ["West"] });
    await mobileTotal(0);
    await publish("cross", { departments: ["East"] });
    await mobileTotal(10);
    await publish("all", {}, true);
    await mobileTotal(0);
    assert.equal((await get("/api/reports/payment")).status, 403);
    const configure = async (id: string, input: unknown) => {
      const definition = moduleDefinition.parse(input);
      await prisma.configuredModule.create({data:{id, version:1, draft:definition, published:definition}});
    };
    const building = await prisma.building.create({
      data: { code: "BL-1", name: "Allowed" },
    });
    await prisma.building.create({ data: { code: "BL-2", name: "Hidden" } });
    await prisma.unit.update({
      where: { id: unit.id },
      data: { buildingId: building.id },
    });
    await configure(nativeId("buildings"), {
      ...nativeTemplate("buildings"),
      grants: [
        {
          roleId: role.id,
          action: "view",
          scope: "custom",
          conditions: [{ field: "name", equals: "Allowed" }],
        },
      ],
    });
    const occupancy = await get("/api/reports/occupancy?summary=1");
    assert.equal(occupancy.status, 200, await occupancy.clone().text());
    assert.equal((await occupancy.json()).buildings, 1);
    const profile = await get("/api/mobile/me", true);
    assert.equal((await profile.json()).unit.building, "Allowed");
    const taskKey = "preventive-tasks",
      template = nativeTemplate(taskKey);
    const def = {
      ...template,
      fields: [
        ...template.fields,
        { key: "zone", label: "Zone", type: "text", required: false },
      ],
      grants: ["view", "edit", "create", "finish"].map((action) => ({
        roleId: role.id,
        action,
        scope: "own",
      })),
      workflows: [
        {
          key: "finish",
          label: "Complete",
          from: "Scheduled",
          to: "Completed",
        },
      ],
    };
    await configure(nativeId(taskKey), def);
    const path = "/api/modules/" + encodeURIComponent(nativeId(taskKey));
    const mutate = (body: object) =>
      fetch(new URL(path, origin), {
        method: "POST",
        headers: {
          cookie: "next-auth.session-token=" + token,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      });
    const created = await mutate({
      operation: "create",
      values: {
        equipment: "Lift",
        frequency: "Monthly",
        location: "Tower",
        "next-due": "2026-12-30",
        checklist: '["Inspect door"]',
        zone: "East",
      },
    });
    assert.equal(created.status, 200, await created.clone().text());
    const taskId = (await created.json()).id;
    const done = await mutate({
      operation: "transition",
      action: "finish",
      id: taskId,
      version: 1,
    });
    assert.equal(done.status, 200, await done.clone().text());
    const task = await prisma.preventiveTask.findUniqueOrThrow({
      where: { id: taskId },
    });
    assert.equal(task.status, "Completed");
    assert.deepEqual(task.checklist, ["Inspect door"]);
    const authorized = await get(path);
    assert.equal((await authorized.json()).rows[0].values.zone, "East");
    const analysis = {
      ...nativeTemplate("expenses"),
      name: "Expense analysis",
      charts: [
        {
          title: "Total by category",
          kind: "bar",
          group: "category",
          measure: "sum",
          valueField: "amount",
        },
      ],
      grants: ["view", "create"].map((action) => ({
        roleId: role.id,
        action,
        scope: "all",
      })),
    };
    await configure("expense-analysis", analysis);
    const nav = await (await get("/api/modules?navigation=1")).json();
    assert.ok(
      nav.links.some((m: { id: string }) => m.id === "expense-analysis"),
    );
    const custom = await fetch(
      new URL("/api/modules/expense-analysis", origin),
      {
        method: "POST",
        headers: {
          cookie: "next-auth.session-token=" + token,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          operation: "create",
          values: {
            description: "Repair",
            category:
              analysis.fields.find((f) => f.key === "category")?.options[0] ||
              "Repair",
            amount: 12,
          },
        }),
      },
    );
    assert.equal(custom.status, 200, await custom.clone().text());
    const shown = await (await get("/api/modules/expense-analysis")).json();
    assert.equal(shown.charts[0].title, "Total by category");
    assert.equal(shown.rows[0].values.amount, 12);
    await prisma.$disconnect();
  },
);
