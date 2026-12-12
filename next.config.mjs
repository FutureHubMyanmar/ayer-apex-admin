import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

process.env.TZ = 'Asia/Yangon';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  // Electron desktop packaging: produce a self-contained server in .next/standalone
  output: 'standalone',
  // Keep dev-server chunks separate from production and desktop build output.
  distDir: process.env.NEXT_BUILD_DIR || (phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next'),
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverComponentsExternalPackages: ['@matter/main', '@matter/protocol', '@matter/types', '@matter/nodejs'],
    ...(process.env.NEXT_BUILD_CPUS ? { cpus: Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) || 1) } : {}),
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
});

export default nextConfig;
