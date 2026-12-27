import { existsSync } from "node:fs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Checked here, at build time, so the browser never asks for a model that does not exist.
  env: { NEXT_PUBLIC_ROBOT_MODEL: existsSync("public/models/robot.glb") ? "1" : "" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
