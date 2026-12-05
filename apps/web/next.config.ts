import type { NextConfig } from "next";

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
};

export default nextConfig;
