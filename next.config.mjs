/** @type {import('next').NextConfig} */
const nextConfig = {
  // Electron desktop packaging: produce a self-contained server in .next/standalone
  output: 'standalone',
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ['@mantine/core', '@tabler/icons-react'],
  },
};

export default nextConfig;
