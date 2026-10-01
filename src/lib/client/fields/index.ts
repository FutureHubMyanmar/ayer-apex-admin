import { propertyForms } from "./property";
import { billingForms } from "./billing";
import { maintenanceForms } from "./maintenance";
import { parkingForms } from "./parking";
import { visitorForms } from "./visitors";
import { adminForms } from "./admin";
import type { ResourceForm } from "./types";

export const forms: Record<string, ResourceForm> = {
  ...propertyForms,
  ...billingForms,
  ...maintenanceForms,
  ...parkingForms,
  ...visitorForms,
  ...adminForms,
};

export type { Field, ResourceForm } from "./types";
