"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/src/components/sidebar";
import LogoSocialElo from "@/src/components/LogoSocialElo";
import { IconMenu } from "@/src/components/icons";
import LoadingScreen from "@/src/components/LoadingScreen";
import { getOngApi } from "@/src/services/ongService";
import { accessFrom, NO_ACCESS, type OngAccess } from "@/src/lib/access";
import "@/src/app/globals.css";

export default function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();
  const pathname = usePathname();
  const [access, setAccess] = useState<OngAccess>(NO_ACCESS);
  const [ongName, setOngName] = useState("");
  const [loading, setLoading] = useState(true);
  const [hasOngSelected, setHasOngSelected] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Páginas que não precisam de organização selecionada
  const noOngRequiredPaths = ["/organizacoes"];
  const isSeletorPage = noOngRequiredPaths.includes(pathname);

  useEffect(() => {
    const ongId = localStorage.getItem("selectedOngId");

    if (!ongId) {
      setHasOngSelected(false);
      setLoading(false);

      // Se não está no seletor de organização e não tem organização, redireciona
      if (!isSeletorPage) {
        router.push("/organizacoes");
      }
      return;
    }

    setHasOngSelected(true);

    async function loadOngRole() {
      try {
        const ongData = await getOngApi(ongId!);
        setAccess(accessFrom(ongData));
        setOngName(ongData.name ?? "");
      } catch (err) {
        localStorage.removeItem("selectedOngId");
        router.push("/organizacoes");
      } finally {
        setLoading(false);
      }
    }
    loadOngRole();
  }, [router, pathname, isSeletorPage]);

  // Página que o cargo não acessa (ex.: digitou a URL): volta para o dashboard
  const blocked =
    !loading &&
    hasOngSelected &&
    ((pathname.startsWith("/bill") && access.permissions.finance === "none") ||
      (pathname.startsWith("/events") && access.permissions.events === "none") ||
      (pathname.startsWith("/members") && !access.isManager));

  useEffect(() => {
    if (blocked) router.replace("/dashboard");
  }, [blocked, router]);

  if (loading || blocked) {
    return <LoadingScreen text="Carregando informações da organização..." />;
  }

  // Se está no seletor de organização OU não tem organização selecionada, mostra sem sidebar
  if (isSeletorPage || !hasOngSelected) {
    return <>{children}</>;
  }

  // Com organização selecionada, mostra com sidebar
  return (
    <div className="min-h-screen flex bg-[var(--bg)] overflow-x-hidden">
      <Sidebar
        access={access}
        ongName={ongName}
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
  );
}
