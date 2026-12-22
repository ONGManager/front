"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/src/components/sidebar";
import LogoSocialElo from "@/src/components/LogoSocialElo";
import { IconMenu } from "@/src/components/icons";
import LoadingScreen from "@/src/components/LoadingScreen";
import { getOngApi, type OngDetails } from "@/src/services/ongService";
import { accessFrom } from "@/src/lib/access";
import { OngContext, type OngContextValue } from "@/src/hooks/useOng";
import "@/src/app/globals.css";

export default function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();
  const pathname = usePathname();
  const [ong, setOng] = useState<OngDetails | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Páginas que não precisam de organização selecionada
  const noOngRequiredPaths = ["/organizacoes"];
  const isSeletorPage = noOngRequiredPaths.includes(pathname);

  useEffect(() => {
    // O seletor não usa a organização. Ao sair dele ela é buscada de novo, porque pode ter sido trocada
    if (isSeletorPage) {
      setOng(null);
      return;
    }

    const ongId = localStorage.getItem("selectedOngId");
    if (!ongId) {
      router.push("/organizacoes");
      return;
    }

    // Já carregada: navegar entre as páginas não busca de novo
    if (ong?.id === ongId) return;

    let cancelled = false;
    getOngApi(ongId)
      .then((ongData) => {
        if (!cancelled) setOng(ongData);
      })
      .catch(() => {
        localStorage.removeItem("selectedOngId");
        router.push("/organizacoes");
      });
    return () => {
      cancelled = true;
    };
  }, [router, isSeletorPage, ong?.id]);

  const ongContext = useMemo<OngContextValue | null>(
    () => (ong ? { ong, access: accessFrom(ong) } : null),
    [ong],
  );
  const access = ongContext?.access;

  // Página que o cargo não acessa (ex.: digitou a URL): volta para o dashboard
  const blocked =
    !!access &&
    ((pathname.startsWith("/bill") && access.permissions.finance === "none") ||
      (pathname.startsWith("/events") && access.permissions.events === "none") ||
      (pathname.startsWith("/donations") && access.permissions.donations === "none") ||
      (pathname.startsWith("/members") && !access.isManager));

  useEffect(() => {
    if (blocked) router.replace("/dashboard");
  }, [blocked, router]);

  // O seletor de organização é mostrado sem sidebar
  if (isSeletorPage) {
    return <>{children}</>;
  }

  // Sem organização carregada (buscando ou redirecionando) ou página bloqueada
  if (!ongContext || blocked) {
    return <LoadingScreen text="Carregando informações da organização..." />;
  }

  // Com organização selecionada, mostra com sidebar
  return (
    <OngContext.Provider value={ongContext}>
      <div className="min-h-screen flex bg-[var(--bg)] overflow-x-hidden">
        <Sidebar
          access={ongContext.access}
          ongName={ongContext.ong.name}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />
        <div className="flex-1 min-w-0 flex flex-col md:pl-[272px]">
          {/* Barra só no celular: abre o menu lateral */}
          <div className="md:hidden sticky top-0 z-30 h-14 px-4 flex items-center gap-3 bg-[var(--sidebar-bg)]">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--sidebar-icon)] hover:bg-[var(--sidebar-hover)] cursor-pointer"
              aria-label="Abrir menu"
            >
              <IconMenu className="w-5 h-5" />
            </button>
            <LogoSocialElo size={26} tone="onDark" />
            <span className="font-extrabold text-[var(--sidebar-text)] tracking-tight">
              Social<span className="text-coral-400">Elo</span>
            </span>
          </div>
          <main className="px-4 py-6 md:px-10 md:py-8 flex-1">{children}</main>
        </div>
      </div>
    </OngContext.Provider>
  );
}
