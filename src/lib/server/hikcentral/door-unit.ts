// The unit comes only from server configuration, never the mobile request.
export function pilotDoorUnit() {
  return process.env.HIKCENTRAL_PILOT_DOOR_UNIT_ID?.trim() || undefined;
}

export function canUseDoorLogin(unitId: string | null | undefined) {
  return !!unitId && process.env.HIKCENTRAL_PILOT_DOOR_ENABLED === "true" && unitId === pilotDoorUnit();
}
