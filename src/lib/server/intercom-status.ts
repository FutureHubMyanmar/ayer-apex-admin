/** Until a media gateway and per-unit call authorization exist, the intercom is unavailable. */
export function intercomStatus() {
  return {
    available: false,
    liveVideo: false,
    twoWayAudio: false,
    reason: "Intercom service is not connected.",
  } as const;
}
