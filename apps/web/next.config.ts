import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Paquetes del monorepo que se consumen como TypeScript fuente.
  transpilePackages: ["@app/shared", "@app/ui-tokens"],
  experimental: {
    // C-08 (design D1): `forbidden()` y la página 403 del panel de plataforma.
    authInterrupts: true,
    // C-08: el logo (hasta 1 MB) y el CSV del alta masiva (hasta 1 MB) viajan en una Server Action.
    serverActions: { bodySizeLimit: "3mb" },
  },
  // C-26 (D8): encabezados de seguridad del panel.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      // C-31: la dirección de un enlace compartido es la llave. Va después para pisar lo general.
      {
        source: "/compartido/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

// C-26 (D5): los sourcemaps se suben a Sentry solo en los builds de Vercel que tienen el token.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT_WEB,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: true,
    })
  : nextConfig;
