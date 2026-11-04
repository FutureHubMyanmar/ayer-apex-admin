/** @type {import('next').NextConfig} */
const nextConfig = {
  // Electron desktop packaging: produce a self-contained server in .next/standalone
  output: 'standalone',
  // Allows an isolated production build check while the dev server is running.
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
};

export default nextConfig;
