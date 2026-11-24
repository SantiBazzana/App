import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Paquetes del monorepo que se consumen como TypeScript fuente.
  transpilePackages: ["@app/shared", "@app/ui-tokens"],
};

export default nextConfig;
