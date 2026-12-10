import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js 16.5 writes agent rules and upgrade notes into AGENTS.md on every `next dev`. Both are off.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    agentFeedback: false,
  },
};

export default nextConfig;
