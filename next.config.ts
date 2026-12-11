import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Rota antiga do seletor, mantida para links e favoritos salvos
  async redirects() {
    return [{ source: "/OngSelector", destination: "/organizacoes", permanent: true }];
  },
};

export default nextConfig;

