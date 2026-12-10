import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Rota antiga do seletor, mantida para links e favoritos salvos
  async redirects() {
    return [{ source: "/OngSelector", destination: "/organizacoes", permanent: true }];
  },
};

export default nextConfig;

