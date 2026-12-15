import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensures data/ files are bundled cleanly for Vercel serverless reads
  outputFileTracingIncludes: {
    "/api/**": ["./data/**"],
    "/": ["./data/**"],
  },
};

export default nextConfig;
