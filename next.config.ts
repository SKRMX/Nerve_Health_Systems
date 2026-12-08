import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  compress: true,
  reactStrictMode: true,
  async headers() {
    return ["/autonomous-invite","/autonomous-account"].map(source=>({source,headers:[
      {key:"Referrer-Policy",value:"no-referrer"},
      {key:"Cache-Control",value:"private, no-store"},
    ]}));
  },
  async redirects() {
    return [
      // The autonomous portal has its own host. Never redirect the legacy
      // marketing site on nervehealthsystems.com until migration is verified.
      ...([
        { source: '/', destination: '/autonomous-login' },
        { source: '/login', destination: '/autonomous-login' },
        { source: '/registro', destination: '/autonomous-login' },
        { source: '/dashboard/:path*', destination: '/autonomous-dashboard' },
      ].map(item => ({
        ...item,
        has: [{ type: 'host' as const, value: 'app.nervehealthsystems.com' }],
        permanent: false,
      }))),
      {
        source: '/politica-de-privacidad',
        destination: '/legal/privacidad',
        permanent: true,
      },
      {
        source: '/terminos-y-condiciones',
        destination: '/legal/terminos',
        permanent: true,
      },
      {
        source: '/privacidad',
        destination: '/legal/privacidad',
        permanent: true,
      },
      {
        source: '/terminos',
        destination: '/legal/terminos',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
