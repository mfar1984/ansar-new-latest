/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable Next.js image optimization on servers without sharp
  images: {
    unoptimized: true,
  },
  // Increase body size limit for file uploads (procurement forms with attachments)
  experimental: {
    // This is for App Router server actions
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  // Turbopack configuration (Next.js 16 default)
  // Empty config to silence webpack warning
  turbopack: {},
};

export default nextConfig;



