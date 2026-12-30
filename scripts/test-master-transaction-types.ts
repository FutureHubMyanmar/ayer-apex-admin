import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { resources } from "../src/lib/server/resources";
import { toRaw } from "../src/lib/server/format";

async function main() {
  const rollback = new Error("successful rollback");
  const code = randomUUID();
  try {
    await prisma.$transaction(async tx => {
      for (const kind of ["request", "payment"] as const) {
        const master = resources[kind + "-types"];
        const definition = master.schema.parse({ name: code, customFields: ["Reference"] });
        const type = kind === "request"
          ? await tx.requestType.create({ data: { ...definition, name: code, code } })
          : await tx.paymentType.create({ data: { ...definition, name: code, code } });
        const def = resources[kind === "request" ? "maintenance-requests" : "payments"];
        const input = def.schema.parse({ [kind + "TypeId"]: type.id, customValues: [{ label: "Reference", value: "ABC" }],
          description: "test", amount: 42, categories: ["Secondary"] });
        const data = await def.toData!(input, tx);
        const saved = kind === "request"
          ? await tx.maintenanceRequest.create({ data: { ...data, category: data.category, description: data.description, code } })
          : await tx.payment.create({ data: { ...data, amount: data.amount, code } });
        const loaded = kind === "request" ? await tx.maintenanceRequest.findUniqueOrThrow({ where: { id: saved.id } })
          : await tx.payment.findUniqueOrThrow({ where: { id: saved.id } });
        const raw = toRaw(loaded);
        assert.equal(raw[kind + "TypeId"], type.id);
        assert.deepEqual(raw.customValues, [{ label: "Reference", value: "ABC" }]);
        if (kind === "request") assert.deepEqual(raw.categories, [code, "Secondary"]);
        const changes = await def.toData!({ customValues: [{ label: "Reference", value: "edited" }] }, tx, saved);
        const edited = kind === "request"
          ? await tx.maintenanceRequest.update({ where: { id: saved.id }, data: changes })
          : await tx.payment.update({ where: { id: saved.id }, data: changes });
        assert.deepEqual(edited.customValues, [{ label: "Reference", value: "edited" }]);
        if (kind === "payment") await tx.paymentType.update({ where: { id: type.id }, data: { status: "Inactive", customFields: [] } });
        else await tx.requestType.update({ where: { id: type.id }, data: { status: "Inactive", customFields: [] } });
        await def.toData!({ [kind + "TypeId"]: type.id, customValues: edited.customValues }, tx, edited);
        await assert.rejects(async () => def.toData!({ [kind + "TypeId"]: type.id }, tx), /active type/);
        await assert.rejects(async () => def.toData!({ [kind + "TypeId"]: type.id, customValues: [{ label: "Unknown", value: "bad" }] }, tx, edited), /definitions have changed/);
        console.log(kind + " create, read, edit and validation passed");
      }
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
}
main().finally(() => prisma.$disconnect());
