import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensures data/ files are bundled cleanly for Vercel serverless reads
  outputFileTracingIncludes: {
    "/api/**": ["./data/**"],
    "/": ["./data/**"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet, noimageindex",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
