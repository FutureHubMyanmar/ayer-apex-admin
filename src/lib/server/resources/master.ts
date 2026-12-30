import { z } from "zod";
import { str, optStr, money } from "@/lib/server/zod";
import { money as fmtMoney } from "@/lib/server/format";
import type { ResourceDef } from "./types";
import { MANAGER_ROLES } from "../session";

import { customFieldLabels } from "@/lib/custom-field-labels";

const simpleLookup = (model: string, prefix: string, countRelation?: string): ResourceDef => ({
  model,
  prefix,
  schema: z.object({ name: str, description: optStr, status: str.default("Active"), customFields: customFieldLabels.optional() }),
  include: countRelation ? { _count: { select: { [countRelation]: true } } } : undefined,
  orderBy: { name: "asc" },
  label: (r) => r.name,
  serialize: (r) => ({
    code: r.code,
    name: r.name,
    description: r.description ?? "",
    status: r.status,
    customFields: r.customFields ?? [],
    count: countRelation ? r._count?.[countRelation] ?? 0 : undefined,
  }),
});

export const masterResources: Record<string, ResourceDef> = {
  "vip-identities": {
    model: "vipIdentity", prefix: "VIP", permission: "maintenance",
    readRoles: MANAGER_ROLES, writeRoles: MANAGER_ROLES, deleteRoles: [],
    schema: z.object({
      type: z.enum(["FACE", "ALPR"]), identifier: str.max(150),
      displayName: str.max(200), active: z.boolean().default(true),
    }),
    toData: (data, _tx, existing) => {
      const identifier = data.identifier ?? existing?.identifier;
      const type = data.type ?? existing?.type;
      return { ...data, identifier: type === "ALPR" ? identifier.toUpperCase() : identifier };
    },
    orderBy: { displayName: "asc" },
    include: { _count: { select: { vipVisits: true } } },
    label: r => r.displayName,
    serialize: r => ({ code: r.code, type: r.type, identifier: r.identifier, displayName: r.displayName, active: r.active, count: r._count.vipVisits }),
  },
  "resident-types": simpleLookup("residentType", "RT", "residents"),
  "staff-types": simpleLookup("staffType", "ST", "staff"),
  "document-types": simpleLookup("documentType", "DTYP", "documents"),
  "payment-types": simpleLookup("paymentType", "PT"),

  "payment-methods": {
    model: "paymentMethod",
    prefix: "PM",
    schema: z.object({ name: str, type: str, customFields: customFieldLabels.optional(), account: optStr, logo: optStr, status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      type: r.type,
      account: r.account ?? "-",
      status: r.status,
      customFields: r.customFields ?? [],
      logo: r.logo || null,
    }),
  },

  "utility-bill-types": {
    model: "utilityBillType",
    prefix: "UBT",
    schema: z.object({ name: str, description: optStr, customFields: customFieldLabels.optional(), unit: optStr, rate: money.default(0), status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r, ctx) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      unit: r.unit ?? "-",
      customFields: r.customFields ?? [],
      rate: fmtMoney(r.rate, ctx),
      status: r.status,
    }),
  },

  "request-types": {
    model: "requestType",
    prefix: "RQT",
    schema: z.object({ name: str, description: optStr, customFields: customFieldLabels.optional(), category: str.default("Maintenance"), status: str.default("Active") }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      category: r.category,
      status: r.status,
      customFields: r.customFields ?? [],
    }),
  },
};
