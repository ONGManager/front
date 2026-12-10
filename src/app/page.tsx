"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell from "../components/AuthShell";
import LogoSocialElo from "../components/LogoSocialElo";
import { IconBuilding, IconLock, IconMail } from "../components/icons";
import LoadingScreen from "@/src/components/LoadingScreen";
import { loginApi, getMeApi } from "../services/authService";
import { toast } from "sonner";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect");

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      try {
        const user = await getMeApi();
        if (user) {
          router.push(redirectUrl || "/OngSelector");
        }
      } catch {
        // Not logged in, stay on login page
      } finally {
        setCheckingAuth(false);
      }
    }
    checkAuth();
  }, [router, redirectUrl]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      await loginApi(email, password);
      toast.success("Login realizado com sucesso!");
      router.push(redirectUrl || "/OngSelector");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "E-mail ou senha inválidos.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checkingAuth) {
    return <LoadingScreen text="Verificando seus dados..." />;
  }

  return (
    <AuthShell>
      <div className="w-full max-w-[420px]">
        {/* Logo só no celular (no desktop está no painel da esquerda) */}
        <div className="lg:hidden flex justify-center mb-6">
          <LogoSocialElo size={44} withWordmark className="text-[var(--text)]" />
        </div>

        <form onSubmit={handleSubmit} className="card p-8 md:p-10 shadow-[0_12px_40px_rgba(15,61,58,0.08)] flex flex-col gap-5">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-[var(--text)]">Bem-vindo de volta</h2>
            <p className="text-[15px] text-[var(--muted)] mt-1">Entre para acessar a sua organização.</p>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-[var(--text)]">E-mail</span>
            <span className="relative">
              <IconMail className="w-[18px] h-[18px] absolute left-4 top-1/2 -translate-y-1/2 text-brand-600 dark:text-brand-400" />
              <input
                type="email"
                placeholder="voce@organizacao.org.br"
                className="input has-icon"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </span>
          </label>

          <label className="flex flex-col gap-2">
            <span className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--text)]">Senha</span>
              <Link href="/forgot-password" className="text-sm font-semibold text-[var(--accent)] hover:opacity-80">
                Esqueci a senha
              </Link>
            </span>
            <span className="relative">
              <IconLock className="w-[18px] h-[18px] absolute left-4 top-1/2 -translate-y-1/2 text-brand-600 dark:text-brand-400" />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Sua senha"
                className="input has-icon pr-12"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M3 3l18 18" />
                    <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                    <path d="M9.88 5.09A10.94 10.94 0 0 1 12 5c5 0 9.27 3.11 11 7-0.72 1.62-1.83 3.06-3.2 4.2" />
                    <path d="M6.1 6.1C4.05 7.44 2.48 9.5 1 12c1.73 3.89 6 7 11 7 1.14 0 2.25-0.16 3.3-0.45" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </span>
          </label>

          <button type="submit" className="btn-primary w-full h-[50px] text-base mt-1" disabled={isSubmitting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>

          <div className="flex items-center gap-3 text-[13px] text-[var(--muted)]">
            <span className="flex-1 h-px bg-[var(--card-border)]" />
            ou
            <span className="flex-1 h-px bg-[var(--card-border)]" />
          </div>

          <Link
            href={redirectUrl ? `/register?redirect=${encodeURIComponent(redirectUrl)}` : "/register"}
            className="btn-secondary w-full h-[50px] text-[15px]"
          >
            <IconBuilding className="w-[18px] h-[18px] text-coral-600" />
            Cadastrar minha organização
          </Link>

          <p className="text-center text-[13px] text-[var(--muted)] leading-snug">
            Recebeu um convite? Use o link enviado por e-mail para entrar na equipe.
          </p>
        </form>
      </div>
    </AuthShell>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingScreen text="Carregando..." />}>
      <HomeContent />
    </Suspense>
  );
}
