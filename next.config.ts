import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [{ source: "/guarantee", destination: "/measurement", permanent: false }];
  },
  async headers() {
    return [
      {
        // Pyodide's wasm and stdlib are versioned by package version; cache hard.
        source: "/pyodide/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
