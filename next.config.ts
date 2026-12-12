import type { NextConfig } from "next";

// Sin HSTS: lo agrega Vercel. La CSP se limita a frame-ancestors; no restringe
// scripts, iframes ni conexiones (Turnstile de Cloudflare sigue funcionando).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/webp"],
    // 31 días. Las imágenes optimizadas de public/ se cachean ese tiempo como
    // mínimo. Consecuencia: toda imagen nueva o reemplazada en public/ debe
    // tener un nombre de archivo nuevo (ver AGENTS.md §4).
    minimumCacheTTL: 2678400,
    // Sin remotePatterns: todas las imágenes son locales. Si se reactiva el feed
    // de Instagram (lib/instagram.ts), hay que volver a agregar aquí los hosts
    // de ALLOWED_IMAGE_HOSTS (**.cdninstagram.com y **.fbcdn.net).
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
