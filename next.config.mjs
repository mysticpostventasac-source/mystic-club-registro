// Las 3 versiones del diseño viven en /v1, /v2 y /v3.
// La portada (/) muestra la que indique VERSION_ACTIVA (1, 2 o 3; por defecto 3).
const activa = ["1", "2", "3"].includes(process.env.VERSION_ACTIVA) ? process.env.VERSION_ACTIVA : "3";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: `/v${activa}.html` },
        { source: "/v1", destination: "/v1.html" },
        { source: "/v2", destination: "/v2.html" },
        { source: "/v3", destination: "/v3.html" },
      ],
    };
  },
};

export default nextConfig;
