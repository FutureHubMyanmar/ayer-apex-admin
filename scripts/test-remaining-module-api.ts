import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "next-auth/jwt";
import { prisma as db } from "../src/lib/prisma";
import { issueStaffToken } from "../src/lib/server/mobile-auth";
import { moduleDefinition } from "../src/lib/configured-modules";
import { nativeId, nativeTemplate } from "../src/lib/native-modules";

test(
  "publish the eight native modules and exercise assigned mobile staff workflows",
  { skip: !process.env.REMAINING_HTTP_TEST },
  async () => {
    const origin = new URL(process.env.REMAINING_HTTP_TEST!);
    assert.equal(origin.hostname, "127.0.0.1");
    const url = new URL(process.env.DATABASE_URL!);
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.pathname, "/remaining_module_fixture");
    const admin = await db.role.create({
      data: {
        code: "RA",
        name: "Admin",
        permissions: ["settings", "users", "billing", "maintenance", "reports"],
      },
    });
    const employee = await db.role.create({
      data: { code: "RT", name: "Technician", permissions: ["maintenance"] },
    });
    const user = await db.user.create({
      data: {
        code: "U",
        name: "Author",
        email: "author@fixture.invalid",
        password: "fixture",
        roleId: admin.id,
      },
    });
    const staff = await db.staff.create({
      data: {
        code: "E",
        name: "Technician",
        mobilePassword: "fixture",
        department: "Repairs",
        roleId: employee.id,
      },
    });
    const cookie =
      "next-auth.session-token=" +
      (await encode({
        secret: process.env.NEXTAUTH_SECRET!,
        token: {
          id: user.id,
          sub: user.id,
          passwordLogin: true,
          name: user.name,
        },
      }));
    const bearer = "Bearer " + issueStaffToken(staff.id, staff.mobilePassword!);
    const headers = { cookie, "content-type": "application/json" };
    const request = (path: string, options?: RequestInit) =>
      fetch(new URL(path, origin), options);
    async function json(r: Response) {
      assert.ok(r.ok, r.status + " " + (await r.clone().text()));
      return r.json();
    }
    const keys = [
      "invoices",
      "payments",
      "utility-bills",
      "internet-bills",
      "entertainment-bills",
      "financial-reports",
      "maintenance-requests",
      "work-orders",
    ];
    async function publish(
      key: string,
      scope: "all" | "own" | "cross" | "custom" = "all",
      allowTransition = true,
      hideTask = false,
      restrictInvoiceAmount = false,
    ) {
      const template = nativeTemplate(key);
      const rule = {
        roleId: employee.id,
        action: "view",
        scope,
        departments: ["Repairs"],
        conditions:
          scope === "custom" ? [{ field: "location", equals: "A" }] : [],
      };
      const definition = {
        ...template,
        fields: [
          ...template.fields.map((f) =>
            restrictInvoiceAmount && f.key === "amount" ? { ...f, readRoles: [employee.id] } : hideTask && f.key === "task" ? { ...f, readRoles: [admin.id] } : f,
          ),
          { key: "tracking", label: "Tracking", type: "text", required: false },
        ],
        workflows: [
          {
            key: "start",
            label: "Start",
            from: "Pending",
            to: "In Progress",
            updateField: "tracking",
            updateValue: "Started",
          },
        ],
        grants: [
          ...["view", "edit", "create", "export", "start"].map((action) => ({
            roleId: admin.id,
            action,
            scope: "all",
          })),
          rule,
          ...(allowTransition ? [{ ...rule, action: "start" }] : []),
        ],
      };
      const data = moduleDefinition.parse(definition);
      await db.configuredModule.upsert({
        where: { id: nativeId(key) },
        create: { id: nativeId(key), version: 1, draft: data, published: data },
        update: { version: { increment: 1 }, draft: data, published: data },
      });
    }
    for (const key of keys) await publish(key);
    const unit = await db.unit.create({
      data: { unitNumber: "101", code: "U101", status: "Occupied" },
    });
    await db.resident.create({
      data: { code: "R", name: "Resident", unitId: unit.id },
    });
    const api = (key: string) =>
      "/api/modules/" + encodeURIComponent(nativeId(key));
    const create = async (key: string, values: Record<string, unknown>) =>
      json(
        await request(api(key), {
          method: "POST",
          headers,
          body: JSON.stringify({
            operation: "create",
            values: { ...values, tracking: "Added" },
          }),
        }),
      );
    const bill = {
      amount: 15,
      month: "December 2026",
      "due-date": "2026-12-31",
      "unit-id": unit.id,
    };
    for (const key of keys.slice(2, 5)) await create(key, bill);
    for (const key of keys.slice(2, 5))
      assert.equal(
        (await json(await request(api(key), { headers }))).rows.length,
        1,
        key,
      );
    const invoice = await create("invoices", {
      "unit-id": unit.id,
      "due-date": "2026-12-31",
      items: JSON.stringify([
        { description: "Repair", quantity: 2, unitPrice: 15 },
      ]),
    });
    assert.equal(
      Number(
        (await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } }))
          .amount,
      ),
      30,
    );
    await create("payments", { "invoice-id": invoice.id, amount: 30 });
    await create("financial-reports", {
      name: "Summary",
      type:
        nativeTemplate("financial-reports").fields.find((f) => f.key === "type")
          ?.options[0] || "Monthly",
      "period-start": "2026-01-01",
      "period-end": "2026-12-31",
    });
    await create("maintenance-requests", {
      category: "Other",
      description: "Repair",
    });
    const task = await create("work-orders", {
      task: "Inspect",
      location: "A",
      "staff-id": staff.id,
    });
    const second = await db.workOrder.create({
      data: {
        code: "SECOND",
        task: "Second",
        location: "B",
        staffId: staff.id,
      },
    });
    await db.workOrder.create({
      data: { code: "UNASSIGNED", task: "Different employee", location: "A" },
    });
    const list = async () =>
      (
        await json(
          await request("/api/mobile/staff/requests?all=true", {
            headers: { authorization: bearer },
          }),
        )
      )
        .map((r: { id: string }) => r.id)
        .sort();
    assert.deepEqual(await list(), [task.id, second.id].sort());
    await db.configuredRecord.update({
      where: { id: nativeId("work-orders") + ":" + task.id },
      data: { ownerId: staff.id, department: "Repairs" },
    });
    for (const scope of ["own", "cross", "custom"] as const) {
      await publish("work-orders", scope);
      assert.deepEqual(await list(), [task.id], scope);
    }
    const change = (id: string) =>
      request("/api/mobile/staff/requests", {
        method: "PATCH",
        headers: { authorization: bearer, "content-type": "application/json" },
        body: JSON.stringify({ id, status: "In Progress" }),
      });
    assert.equal((await change(second.id)).status, 403);
    await publish("work-orders", "custom", false);
    assert.equal((await change(task.id)).status, 403);
    assert.equal(
      (await db.workOrder.findUniqueOrThrow({ where: { id: task.id } })).status,
      "Pending",
    );
    await publish("work-orders", "custom");
    await json(await change(task.id));
    assert.equal(
      (await db.workOrder.findUniqueOrThrow({ where: { id: task.id } })).status,
      "In Progress",
    );
    const meta = await db.configuredRecord.findUniqueOrThrow({
      where: { id: nativeId("work-orders") + ":" + task.id },
    });
    assert.equal((meta.values as Record<string, string>).tracking, "Started");
    await publish("work-orders", "custom", true, true);
    const redacted = await json(
      await request("/api/mobile/staff/requests?all=true", {
        headers: { authorization: bearer },
      }),
    );
    assert.equal(redacted.length, 1);
    assert.equal(redacted[0].id, task.id);
    for (const name of ["task", "description", "issue"])
      assert.equal(name in redacted[0], false, name);
    assert.equal("task" in redacted[0].values, false);
    const paymentReport = () => request("/api/reports/payment", { headers });
    const report = await json(await paymentReport());
    assert.ok(report.some((row: {title: string; records: number}) =>
      row.title === "Invoice Collection" && row.records === 1));
    await publish("invoices", "all", true, false, true);
    assert.equal((await paymentReport()).status, 403);
    await db.$disconnect();
  },
);
