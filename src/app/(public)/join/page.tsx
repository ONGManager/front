"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AuthCard } from "@/src/components/AuthShell";
import LoadingScreen from "@/src/components/LoadingScreen";
import { toast } from "sonner";
import { getInviteDetailsApi, acceptInviteApi } from "@/src/services/ongService";
import { getMeApi } from "@/src/services/authService";

interface InviteData {
  ong: {
    id: string;
    name: string;
    description?: string;
  };
  token: string;
}

interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

function JoinContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(true);
  const [inviteData, setInviteData] = useState<InviteData | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) {
      setErrorMessage("Link de convite inválido ou ausente.");
      setLoading(false);
      return;
    }

    async function loadData() {
      try {
        const [invite, user] = await Promise.all([
          getInviteDetailsApi(token!),
          getMeApi(),
        ]);
        setInviteData(invite);
        if (user?.id) {
          setCurrentUser(user);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Não foi possível validar este link de convite.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [token]);

  const handleAcceptInvite = async () => {
    if (!token) return;

    setAccepting(true);
    try {
      const res = await acceptInviteApi(token);
      toast.success(res.message || "Convite aceito com sucesso!");
      localStorage.setItem("selectedOngId", res.ongId);
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao aceitar convite",
      );
      setAccepting(false);
    }
  };

  if (loading) {
    return <LoadingScreen text="Verificando convite..." />;
  }

  if (errorMessage || !inviteData) {
    return (
      <AuthCard
        title="Convite inválido"
        subtitle={errorMessage || "O link acessado é inválido ou expirou. Peça um novo convite à organização."}
      >
        <button type="button" onClick={() => router.push("/")} className="btn-primary w-full h-[50px] text-base">
          Ir para o login
        </button>
      </AuthCard>
    );
  }

  const initials = inviteData.ong.name
    .split(" ")
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  const redirect = encodeURIComponent(`/join?token=${token}`);

  return (
    <AuthCard
      title="Você foi convidado!"
      subtitle="Faça parte da equipe e colabore com quem transforma."
      maxWidth={460}
    >
      <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--table-head)] p-5 flex items-start gap-4">
        <span className="w-12 h-12 rounded-xl bg-coral-500 text-white font-extrabold flex items-center justify-center shrink-0">
          {initials || inviteData.ong.name.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="font-bold text-[17px] text-[var(--text)]">{inviteData.ong.name}</p>
          <p className="text-[13px] text-[var(--muted)] mt-0.5 line-clamp-3">
            {inviteData.ong.description || "Organização do terceiro setor"}
          </p>
          <span className="inline-flex mt-3 text-[12px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/40 border border-brand-200/70 dark:border-brand-800/50 px-2.5 py-1 rounded-full">
            Função: Voluntário
          </span>
        </div>
      </div>

      {currentUser ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] text-center text-[var(--muted)]">
            Conectado como <strong className="text-[var(--text)]">{currentUser.name}</strong> ({currentUser.email})
          </p>
          <button
            type="button"
            onClick={handleAcceptInvite}
            disabled={accepting}
            className="btn-primary w-full h-[50px] text-base"
          >
            {accepting ? "Aceitando convite..." : "Aceitar convite e entrar"}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] text-center text-[var(--muted)]">
            Para aceitar, entre com sua conta ou crie uma conta gratuita.
          </p>
          <button type="button" onClick={() => router.push(`/?redirect=${redirect}`)} className="btn-primary w-full h-[50px] text-base">
            Entrar na minha conta
          </button>
          <button
            type="button"
            onClick={() => router.push(`/register?redirect=${redirect}`)}
            className="btn-secondary w-full h-[50px] text-[15px]"
          >
            Criar conta
          </button>
        </div>
      )}
    </AuthCard>
  );
}

export default function JoinPage() {
  return (
    <Suspense
fallback={<LoadingScreen text="Verificando convite..." />}
    >
      <JoinContent />
    </Suspense>
  );
}
