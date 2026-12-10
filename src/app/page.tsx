"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@mui/material";
import LoginPadrao from "../components/Login";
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
    <main className="min-h-screen align-middle flex flex-col justify-center items-center px-4 py-8">
      <div className="flex flex-col items-center justify-center w-full max-w-[400px]">
        <LoginPadrao
          Titulo="Bem-vindo de volta!"
          Subtitulo="Entre na sua conta para gerenciar sua organização"
        />
        <form
          className="flex flex-col items-center justify-center mt-4 mb-4 mx-auto w-full h-auto bg-[var(--surface)] border border-[var(--card-border)] rounded-2xl shadow-2xl p-6 md:p-8"
          onSubmit={handleSubmit}
        >
          <div className="w-full">
            <span className="block text-start text-[var(--text)]">E-mail</span>
            <div className="flex flex-col my-2 mb-6">
              <input
                type="email"
                placeholder="Digite seu e-mail"
                className="w-full h-10 bg-[var(--input)] border-2 border-[var(--input-border)] text-[var(--text)] rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--input-ring)] focus:border-transparent hover:border-[var(--input-hover)]"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </div>
          <div className="w-full">
            <span className="block text-start text-[var(--text)]">Senha</span>
            <div className="flex flex-col my-2 mb-8">
              <div className="relative w-full">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Digite sua senha"
                  className="w-full h-10 bg-[var(--input)] border-2 border-[var(--input-border)] text-[var(--text)] rounded-md pl-3 pr-10 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--input-ring)] focus:border-transparent hover:border-[var(--input-hover)]"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2 text-[var(--muted)] hover:text-[var(--text)] text-sm cursor-pointer"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 3l18 18" />
                      <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                      <path d="M9.88 5.09A10.94 10.94 0 0 1 12 5c5 0 9.27 3.11 11 7-0.72 1.62-1.83 3.06-3.2 4.2" />
                      <path d="M6.1 6.1C4.05 7.44 2.48 9.5 1 12c1.73 3.89 6 7 11 7 1.14 0 2.25-0.16 3.3-0.45" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <a
                href="/forgot-password"
                className="text-[var(--accent)] font-bold hover:opacity-80 cursor-pointer block text-right mt-2 text-sm"
              >
                Esqueceu a senha?
              </a>
            </div>
          </div>
          <div className="w-full">
            <Button
              variant="contained"
              color="primary"
              type="submit"
              className="w-full h-10 bg-purple-600! hover:bg-purple-700! text-white cursor-pointer"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Entrando..." : "Entrar"}
            </Button>
          </div>
        </form>
        <div className="flex flex-wrap items-center justify-center gap-1 mt-2">
          <p className="SubTitulo mb-0!">Ainda não tem uma conta?</p>
          <a
            href={redirectUrl ? `/register?redirect=${encodeURIComponent(redirectUrl)}` : "/register"}
            className="text-base md:text-xl text-[var(--accent)] font-bold hover:opacity-80"
          >
            Criar minha organização
          </a>
        </div>
      </div>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingScreen text="Carregando..." />}>
      <HomeContent />
    </Suspense>
  );
}
