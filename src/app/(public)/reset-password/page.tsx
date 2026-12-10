"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import LoadingScreen from "@/src/components/LoadingScreen";
import { toast } from "sonner";
import { AuthCard } from "@/src/components/AuthShell";
import PasswordInput from "@/src/components/PasswordInput";
import { resetPasswordApi } from "../../../services/authService";
import { validarSenhaForte } from "@/schema";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!token) {
    return (
      <AuthCard
        title="Link inválido"
        subtitle="O link de redefinição está incompleto ou expirou. Solicite um novo para continuar."
        footer={
          <Link href="/" className="font-bold text-[var(--accent)] hover:opacity-80">
            Voltar para o login
          </Link>
        }
      >
        <Link href="/forgot-password" className="btn-primary w-full h-[50px] text-base">
          Solicitar novo link
        </Link>
      </AuthCard>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8 || newPassword.length > 40 || !validarSenhaForte(newPassword)) {
      toast.error("A nova senha deve ter de 8 a 40 caracteres, com letra maiúscula, minúscula, número e caractere especial.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("As senhas informadas não conferem.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await resetPasswordApi(token, newPassword);
      toast.success(response.message || "Senha redefinida com sucesso!");
      router.push("/");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao redefinir a senha. O link pode ter expirado."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Redefinir senha"
      subtitle="Crie uma nova senha segura para acessar sua conta."
      footer={
        <>
          Lembrou a senha antiga?{" "}
          <Link href="/" className="font-bold text-[var(--accent)] hover:opacity-80">
            Entrar na conta
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-[var(--text)]">Nova senha</span>
          <PasswordInput
            placeholder="Mínimo 8 caracteres"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            disabled={isSubmitting}
            autoComplete="new-password"
          />
          <span className="text-[12.5px] text-[var(--muted)]">
            Use letras maiúsculas e minúsculas, número e caractere especial.
          </span>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-[var(--text)]">Confirmar nova senha</span>
          <PasswordInput
            placeholder="Repita a nova senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={isSubmitting}
            autoComplete="new-password"
          />
        </label>
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full h-[50px] text-base mt-1">
          {isSubmitting ? "Redefinindo senha..." : "Salvar nova senha"}
        </button>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
fallback={<LoadingScreen text="Carregando..." />}
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
