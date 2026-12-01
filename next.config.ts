import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/exam/[code]/learn/[chapter]": ["./data/lessons/*.json"], "/exam/[code]": ["./data/lessons/*.json"] },
};

export default nextConfig;
