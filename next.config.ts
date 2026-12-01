import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/api/admin/seed": ["./data/bank/*.json"] },
};

export default nextConfig;
