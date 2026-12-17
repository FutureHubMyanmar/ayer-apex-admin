import { readFileSync } from "node:fs";
import tls from "node:tls";

// Node can load --env-file after it initializes NODE_EXTRA_CA_CERTS.
// Preserve normal trust roots and add the configured public CA before fetch.
export function loadIntercomCA() {
  const path = process.env.NODE_EXTRA_CA_CERTS?.trim();
  if (!path) return;
  // The project's Node typings predate the Node 22.19 TLS APIs.
  const runtime = tls as typeof tls & {
    getCACertificates?: (type: "default" | "extra") => string[];
    setDefaultCACertificates?: (certs: string[]) => void;
  };
  if (runtime.getCACertificates?.("extra").length) return;
  if (!runtime.getCACertificates || !runtime.setDefaultCACertificates) {
    throw new Error("Set NODE_EXTRA_CA_CERTS before Node starts or use Node 22.19+ with TLS CA support");
  }
  runtime.setDefaultCACertificates([...runtime.getCACertificates("default"), readFileSync(path, "utf8")]);
}
