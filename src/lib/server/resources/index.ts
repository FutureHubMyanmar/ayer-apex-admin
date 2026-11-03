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

export const resources: Record<string, ResourceDef> = {
  ...propertyResources,
  // Compatibility with the unittypes API name used by external clients.
  unittypes: propertyResources["unit-types"],
  ...masterResources,
  ...residentResources,
  ...billingResources,
  ...maintenanceResources,
  ...parkingResources,
  ...visitorResources,
  ...amenityResources,
  ...communicationResources,
  ...panoramaResources,
  ...staffResources,
};

export type { ResourceDef } from "./types";
