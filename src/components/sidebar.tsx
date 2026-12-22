"use client";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getMeApi, logoutApi } from "../services/authService";
import LogoSocialElo from "./LogoSocialElo";
import { useTheme } from "../hooks/useTheme";
import { NO_ACCESS, roleLabel, type OngAccess } from "../lib/access";
import {
  IconCalendar,
  IconClose,
  IconDashboard,
  IconHeart,
  IconLogout,
  IconMoon,
  IconSelector,
  IconSun,
  IconTasks,
  IconUsers,
  IconWallet,
} from "./icons";

interface SidebarProps {
  access?: OngAccess;
  ongName?: string;
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Aparece só para quem tem acesso (permissões do cargo). */
  visible: (a: OngAccess) => boolean;
}

const always = () => true;

// Módulos futuros (beneficiários, documentos...) entram aqui quando existirem
const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "Gestão",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: IconDashboard, visible: always },
      { href: "/kanban", label: "Tarefas", icon: IconTasks, visible: always },
      { href: "/bill", label: "Financeiro", icon: IconWallet, visible: (a) => a.permissions.finance !== "none" },
      { href: "/events", label: "Eventos", icon: IconCalendar, visible: (a) => a.permissions.events !== "none" },
      { href: "/donations", label: "Doações", icon: IconHeart, visible: (a) => a.permissions.donations !== "none" },
    ],
  },
  {
    title: "Pessoas",
    items: [{ href: "/members", label: "Membros", icon: IconUsers, visible: (a) => a.isManager }],
  },
];

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

export default function Sidebar({ access = NO_ACCESS, ongName = "", isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [userName, setUserName] = useState("");
  const isAdmin = access.isManager;

  useEffect(() => {
    getMeApi()
      .then((user) => setUserName(user?.name ?? ""))
      .catch(() => setUserName(""));
  }, []);

  const handleLogout = async () => {
    await logoutApi();
    localStorage.removeItem("selectedOngId");
    onClose?.();
    router.push("/");
  };

  return (
    <>
      {/* Backdrop para mobile */}
      {isOpen && (
        <div onClick={onClose} className="fixed inset-0 bg-black/40 z-40 md:hidden transition-opacity duration-300" />
      )}

      <nav
        aria-label="Menu principal"
        className={`fixed inset-y-0 left-0 z-50 w-[272px] h-dvh bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)] flex flex-col gap-[clamp(10px,2.2vh,22px)] px-4 py-[clamp(12px,2.6vh,24px)] overflow-y-auto transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" onClick={onClose} className="flex items-center gap-2.5">
            <LogoSocialElo size={34} tone="onDark" />
            <span className="text-[21px] font-extrabold tracking-tight text-[var(--sidebar-text)]">
              Social<span className="text-coral-400">Elo</span>
            </span>
          </Link>
          {onClose && (
            <button
              onClick={onClose}
              className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--sidebar-hover)] text-[var(--sidebar-icon)] cursor-pointer"
              aria-label="Fechar menu"
            >
              <IconClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Organização atual (troca de organização) */}
        <Link
          href="/organizacoes"
          onClick={onClose}
          className="flex items-center gap-3 p-[clamp(8px,1.4vh,12px)] rounded-[14px] border border-[var(--sidebar-border)] bg-[var(--sidebar-card)] hover:brightness-110 transition"
          title="Trocar organização"
        >
          <span className="w-[38px] h-[38px] rounded-[10px] bg-gradient-to-br from-coral-500 to-coral-600 text-[#3b1408] font-extrabold text-[15px] flex items-center justify-center shrink-0">
            {initialsOf(ongName) || "SE"}
          </span>
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-sm font-bold text-[var(--sidebar-text)] truncate">{ongName || "Organização"}</span>
            <span className="text-xs text-[var(--sidebar-sub)] flex items-center gap-1.5">
              {access.isSuperAdmin ? "Admin do sistema" : roleLabel(access.role)}
            </span>
          </span>
          <IconSelector className="w-4 h-4 text-[var(--sidebar-sub)] shrink-0" />
        </Link>

        {/* Navegação */}
        {navSections.map((section) => {
          const items = section.items.filter((item) => item.visible(access));
          if (!items.length) return null;
          return (
            <div key={section.title} className="flex flex-col gap-0.5">
              <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--sidebar-label)] px-3 pb-1.5">
                {section.title}
              </span>
              {items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-3 px-3 py-[clamp(6px,1.15vh,10px)] rounded-[10px] text-[15px] transition-colors
                      ${
                        active
                          ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-text)] font-bold"
                          : "text-[var(--sidebar-item)] font-medium hover:bg-[var(--sidebar-hover)]"
                      }`}
                  >
                    {active && (
                      <span className="absolute -left-4 top-2 bottom-2 w-1 rounded-r bg-coral-500" aria-hidden="true" />
                    )}
                    <Icon
                      className={`w-5 h-5 ${active ? "text-[var(--sidebar-icon-active)]" : "text-[var(--sidebar-icon)]"}`}
                    />
                    <span className="flex-1">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}

        {/* Rodapé */}
        <div className="mt-auto flex flex-col gap-[clamp(8px,1.4vh,12px)]">
          {isAdmin && (
            <div className="bg-[var(--sidebar-card)] rounded-[14px] p-4 flex flex-col gap-2 [@media(max-height:820px)]:hidden">
              <span className="text-sm font-bold text-[var(--sidebar-text)]">Convide sua equipe</span>
              <span className="text-[13px] leading-snug text-[var(--sidebar-card-text)]">
                Voluntários e colaboradores entram com um link.
              </span>
              <Link
                href="/members"
                onClick={onClose}
                className="self-start text-[13px] font-bold text-[#3b1408] bg-gradient-to-br from-coral-400 via-coral-500 to-coral-600 px-3 py-2 rounded-lg hover:brightness-105"
              >
                Gerar convite
              </Link>
            </div>
          )}

          <div className="flex items-center gap-2.5 px-2 py-1">
            <span className="w-9 h-9 rounded-full bg-brand-100 text-brand-900 font-bold text-sm flex items-center justify-center shrink-0">
              {initialsOf(userName) || "?"}
            </span>
            <Link href="/profile" onClick={onClose} className="flex-1 min-w-0 flex flex-col">
              <span className="text-sm font-semibold text-[var(--sidebar-text)] truncate">{userName || "Meu perfil"}</span>
              <span className="text-xs text-[var(--sidebar-sub)]">Ver perfil</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
              title={theme === "dark" ? "Tema claro" : "Tema escuro"}
              className="w-9 h-9 rounded-[10px] border border-[var(--sidebar-border)] flex items-center justify-center text-[var(--sidebar-icon-active)] hover:bg-[var(--sidebar-hover)] cursor-pointer"
            >
              {theme === "dark" ? <IconSun className="w-[18px] h-[18px]" /> : <IconMoon className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair"
              title="Sair"
              className="w-9 h-9 rounded-[10px] border border-[var(--sidebar-border)] flex items-center justify-center text-[var(--sidebar-icon)] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
            >
              <IconLogout className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
