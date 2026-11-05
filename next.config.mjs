/** @type {import('next').NextConfig} */
process.env.TZ = 'Asia/Yangon';

const nextConfig = {
  // Electron desktop packaging: produce a self-contained server in .next/standalone
  output: 'standalone',
  // Allows an isolated production build check while the dev server is running.
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    ...(process.env.NEXT_BUILD_CPUS ? { cpus: Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) || 1) } : {}),
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
};

export default nextConfig;
