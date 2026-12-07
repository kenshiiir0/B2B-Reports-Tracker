import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only "N" badge sits bottom-left by default, on top of the sidebar's user/sign-out area.
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
