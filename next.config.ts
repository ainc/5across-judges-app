import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A package-lock.json in the home directory otherwise makes Turbopack miss files in this repo.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
