import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { moduleDefinition } from "../src/lib/configured-modules";
import {
  nativeColumns,
  nativeSources,
  nativeTemplate,
  nativeId,
  validateNativeDefinition,
} from "../src/lib/native-modules";
import { getResource, listRecords, updateRecord } from "../src/lib/server/crud";
import {
  nativeScope,
  nativeScreen,
  mutateNative,
} from "../src/lib/server/native-modules";
import { prisma } from "../src/lib/prisma";

test("registered fields match native forms and database columns", () => {
  for (const key of Object.keys(nativeSources)) {
    const def = getResource(key);
    const model = Prisma.dmmf.datamodel.models.find(
      (m) => m.name.toLowerCase() === def.model.toLowerCase(),
    )!;
    const columns = nativeColumns(key).map((c) => c.name);
    const stateColumns = def.schema.shape.status ? ["status"] : [];
    assert.deepEqual(
      [...nativeColumns(key).filter(c=>!c.computed).map(c=>c.name), ...stateColumns,...(key==="maintenance-requests"?["approve"]:[])].sort(),
      Object.keys(def.schema.shape).sort(),
      key,
    );
    for (const name of [...columns, ...stateColumns, "code", "createdAt"].filter(n=>!(key==="maintenance-requests" && n==="declineReason") && !(key==="work-orders" && n==="staffIds")))
      assert.ok(
        model.fields.some((f) => f.name === name),
        key + "." + name,
      );
    validateNativeDefinition(key, nativeTemplate(key));
  }
});

test(
  "published native rows obey own, cross, custom, hidden fields and transitions",
  {
    skip: !process.env.NATIVE_MODULE_TEST_DB,
  },
  async () => {
    const db = new URL(process.env.DATABASE_URL!);
    assert.equal(db.hostname, "127.0.0.1");
    assert.equal(db.pathname, "/native_modules_fixture");
    const role = await prisma.role.create({
      data: { name: "Admin", code: "ROLE-T" },
    });
    const writer = await prisma.user.create({
      data: {
        name: "Writer",
        email: "writer@fixture.invalid",
        password: "fixture",
        code: "U-T",
        roleId: role.id,
      },
    });
    const session = {
      user: {
        id: writer.id,
        role: "Admin",
        active: true,
        permissions: ["communication"],
      },
    } as Session;
    const key = "broadcasts",
      id = nativeId(key);
    const old = await prisma.broadcast.create({
      data: { code: "OLD", title: "Original" },
    });
    assert.equal(await nativeScope(key, session), null);
    const base = nativeTemplate(key);
    const config = moduleDefinition.parse({
      ...base,
      fields: [
        ...base.fields.map((f) =>
          f.key === "message" ? { ...f, readRoles: ["another"] } : f,
        ),
        { key: "team", label: "Team", type: "text", required: false },
      ],
      departmentField: "team",
      workflows: [{ key: "send", label: "Send", from: "Draft", to: "Sent" }],
      grants: ["view", "edit", "create", "send", "delete"]
        .map((action) => ({ roleId: role.id, action, scope: "own" }))
        .concat([{ roleId: role.id, action: "export", scope: "all" }]),
    });
    await prisma.configuredModule.create({ data: { id, draft: config } });
    assert.equal(await nativeScope(key, session), null);
    await prisma.configuredModule.update({
      where: { id },
      data: { published: config },
    });
    const scope = (await nativeScope(key, session))!;
    assert.equal((await nativeScreen(scope)).rows.length, 0);
    const row = await mutateNative(key, session, {
      operation: "create",
      values: { title: "Own", team: "East" },
    });
    assert.equal((await nativeScreen(scope, true)).rows[0].id, row);
    assert.equal(
      (await nativeScreen(scope)).fields.some((f) => f.key === "message"),
      false,
    );
    await assert.rejects(
      updateRecord(getResource(key), row, { message: "No" }, session),
      /read-only/,
    );
    await assert.rejects(
      updateRecord(getResource(key), row, { status: "Sent" }, session),
      /workflow/,
    );
    await mutateNative(key, session, {
      operation: "transition",
      id: row,
      version: 1,
      action: "send",
    });
    assert.equal(
      (await prisma.broadcast.findUniqueOrThrow({ where: { id: row } })).status,
      "Sent",
    );
    await assert.rejects(
      mutateNative(key, session, {
        operation: "edit",
        id: row,
        version: 1,
        values: { title: "Stale" },
      }),
      /changed/,
    );
    for (const rule of [
      { scope: "cross", departments: ["East"] },
      { scope: "custom", conditions: [{ field: "title", equals: "Own" }] },
    ]) {
      const revised = moduleDefinition.parse({
        ...config,
        grants: [{ roleId: role.id, action: "view", ...rule }],
      });
      await prisma.configuredModule.update({
        where: { id },
        data: { published: revised },
      });
      const rows = await listRecords(
        getResource(key),
        new URLSearchParams(),
        session,
      );
      assert.deepEqual(
        rows.map((r: { id?: string }) => r.id),
        [row],
      );
      await assert.rejects(
        nativeScreen((await nativeScope(key, session))!, true),
        /denied/,
      );
    }
    const historical = moduleDefinition.parse({
      ...config,
      grants: ["view", "edit", "delete"].map((action) => ({
        roleId: role.id,
        action,
        scope: "all",
      })),
    });
    await prisma.configuredModule.update({
      where: { id },
      data: { published: historical },
    });
    await mutateNative(key, session, {
      operation: "edit",
      id: old.id,
      version: 0,
      values: { title: "Updated historical record", team: "West" },
    });
    assert.equal(
      (await prisma.broadcast.findUniqueOrThrow({ where: { id: old.id } }))
        .title,
      "Updated historical record",
    );
    assert.equal(
      (await prisma.broadcast.findUniqueOrThrow({ where: { id: old.id } }))
        .code,
      "OLD",
    );
    assert.equal(
      (await nativeScreen((await nativeScope(key, session))!, false, old.id))
        .rows[0].values.team,
      "West",
    );
    await mutateNative(key, session, {
      operation: "delete",
      id: row,
      version: 2,
    });
    assert.equal(await prisma.broadcast.count({ where: { id: row } }), 0);
    assert.equal(
      await prisma.configuredRecord.count({
        where: { moduleId: id, ownerId: writer.id },
      }),
      0,
    );
    await prisma.$disconnect();
  },
);
