import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@polkadot/api", "@polkadot/util", "@polkadot/util-crypto", "@polkadot/types"],
  transpilePackages: ["@subtensor-studio/sdk"],
};

export default nextConfig;
