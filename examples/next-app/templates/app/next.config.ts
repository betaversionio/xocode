import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // self-contained server for Docker
  // Workspace packages consumed from source go here, e.g. "@{{ config.scope }}/ui"
  transpilePackages: [],
  // Lint runs as its own turbo task (pnpm lint)
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
