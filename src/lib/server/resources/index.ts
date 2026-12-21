import { propertyResources } from "./property";
import { masterResources } from "./master";
import { residentResources } from "./residents";
import { billingResources } from "./billing";
import { maintenanceResources } from "./maintenance";
import { parkingResources } from "./parking";
import { visitorResources, amenityResources } from "./visitors";
import { communicationResources, panoramaResources } from "./communication";
import { staffResources } from "./staff";
import type { ResourceDef } from "./types";

function scoped(group: Record<string, ResourceDef>, permission: string) {
  return Object.fromEntries(Object.entries(group).map(([key, def]) =>
    [key, { permission, ...def }]
  ));
}

export const resources: Record<string, ResourceDef> = {
  ...scoped(propertyResources, "property"),
  // Compatibility with the unittypes API name used by external clients.
  unittypes: { permission: "property", ...propertyResources["unit-types"] },
  ...masterResources,
  ...scoped(residentResources, "residents"),
  ...scoped(billingResources, "billing"),
  ...maintenanceResources,
  ...scoped(parkingResources, "parking"),
  ...scoped(visitorResources, "visitors"),
  ...scoped(amenityResources, "amenities"),
  ...scoped(communicationResources, "communication"),
  ...panoramaResources,
  ...staffResources,
};

export type { ResourceDef } from "./types";
