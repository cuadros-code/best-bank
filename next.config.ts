import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  // GitHub Pages sirve el sitio en /nombre-del-repositorio.
  basePath: process.env.RUTA_BASE || undefined,
  turbopack: { root: import.meta.dirname },
};
export default config;
