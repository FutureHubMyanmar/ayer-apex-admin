import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';
import { readFileSync } from 'node:fs';
import tls from 'node:tls';

process.env.TZ = 'Asia/Yangon';

// Next loads .env after Node has already read NODE_EXTRA_CA_CERTS at startup.
// Honor the same public CA in dev workers started directly with "next dev".
if (process.env.NODE_ENV === 'development' && process.env.NODE_EXTRA_CA_CERTS &&
    typeof tls.setDefaultCACertificates === 'function' && !tls.getCACertificates('extra').length) {
  try {
    const ca = readFileSync(process.env.NODE_EXTRA_CA_CERTS, 'utf8').trim();
    const defaults = tls.getCACertificates();
    if (!defaults.some(cert => cert.trim() === ca)) tls.setDefaultCACertificates([...defaults, ca]);
  } catch {
    console.warn('Could not load NODE_EXTRA_CA_CERTS for the development server. Check the public CA file.');
  }
}

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  // Electron desktop packaging: produce a self-contained server in .next/standalone
  output: 'standalone',
  // Next sets PORT after binding, including when it falls back to another port.
  // Concurrent dev servers must not overwrite each other's chunks and manifests.
  distDir: process.env.NEXT_BUILD_DIR || (phase === PHASE_DEVELOPMENT_SERVER
    ? `.next-dev/${process.env.PORT || '3000'}`
    : '.next'),
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack(config, { isServer, nextRuntime }) {
    if (isServer && nextRuntime === 'nodejs') {
      // Matter only loads this optional SQLite driver when running under Bun.
      config.externals.push({ 'bun:sqlite': 'commonjs bun:sqlite' });
    }
    return config;
  },
  experimental: {
    instrumentationHook: true, // Start the local Windows visitor request watcher.
    // Matter chooses the SQLite implementation at runtime for Node.js or Bun.
    serverComponentsExternalPackages: ['@matter/main', '@matter/nodejs', '@matter/protocol', '@matter/types', 'sip', 'werift'],
    ...(process.env.NEXT_BUILD_CPUS ? { cpus: Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) || 1) } : {}),
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
});

export default nextConfig;
