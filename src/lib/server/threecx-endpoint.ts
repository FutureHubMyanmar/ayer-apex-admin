import { isIPv4 } from "node:net";

export function sipEndpoint(extension:string|undefined) {
  const env = process.env;
  const gate=env.INTERCOM_3CX_GATE_EXTENSION?.trim();
  const invalid = (key:string) => ({error:`Check INTERCOM_3CX_${key} in the server .env and restart Sky Haven.`});
  if(!gate || !/^\d{1,10}$/.test(gate)) return invalid("GATE_EXTENSION");
  if(!extension || !/^\d{1,10}$/.test(extension) || extension===gate) return invalid("RECEIVER_EXTENSION");
  const host = env.INTERCOM_3CX_SIP_IP?.trim();
  const portText = env.INTERCOM_3CX_SIP_PORT?.trim();
  if (!host || !isIPv4(host)) return invalid("SIP_IP");
  if (!portText || !/^\d{1,5}$/.test(portText)) return invalid("SIP_PORT");
  const port = Number(portText);
  if (port < 1 || port > 65535) return invalid("SIP_PORT");
  const domain = env.INTERCOM_3CX_SIP_DOMAIN?.trim() || host;
  if (domain.length > 253 || !domain.split(".").every(label =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return invalid("SIP_DOMAIN");
  const mediaHost=env.INTERCOM_3CX_MEDIA_IP?.trim() || host;
  if(!isIPv4(mediaHost)) return invalid("MEDIA_IP");
  const additionalGates=[...new Set((env.INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS??"").split(",")
    .map(value=>value.trim()).filter(value=>value && value!==gate))];
  if(additionalGates.some(value=>!/^\d{1,10}$/.test(value) || value===extension)) return invalid("ADDITIONAL_GATE_EXTENSIONS");
  return {settings:{host, mediaHost, port, domain, gate, additionalGates, extension}};
}
