import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';
import { readFileSync } from 'node:fs';
import tls from 'node:tls';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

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
  // Matter chooses the SQLite implementation at runtime for Node.js or Bun.
  serverExternalPackages: ['@matter/main', '@matter/nodejs', '@matter/protocol', '@matter/types'],
  turbopack: {
    rules: {
      'api-route-catalog.ts': {
        loaders: ['./scripts/api-route-catalog-loader.cjs'],
        as: '*.js',
      },
    },
  },
  webpack(config, { isServer, nextRuntime, webpack }) {
    if (isServer && nextRuntime === 'nodejs') {
      const { scanApiRoutes } = createRequire(import.meta.url)('./scripts/api-route-catalog.cjs');
      const root = resolve('src/app/api');
      config.plugins.push(new webpack.DefinePlugin({
        PROJECT_API_ROUTES: webpack.DefinePlugin.runtimeValue(({ module }) => {
          const { routes, files, directories } = scanApiRoutes(root);
          for (const file of files) module.buildInfo.fileDependencies.add(file);
          for (const dir of directories) module.buildInfo.contextDependencies.add(dir);
          return JSON.stringify(routes);
        }, {
          version: 'api-contracts-with-json-samples-v2',
          contextDependencies: [root],
          buildDependencies: [resolve('scripts/api-route-catalog.cjs'), resolve('scripts/api-route-contracts.cjs')],
        }),
      }));
      // Matter only loads this optional SQLite driver when running under Bun.
      config.externals.push({ 'bun:sqlite': 'commonjs bun:sqlite' });
    }
    return config;
  },
  experimental: {
    ...(process.env.NEXT_BUILD_CPUS ? { cpus: Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) || 1) } : {}),
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
});

export default nextConfig;
