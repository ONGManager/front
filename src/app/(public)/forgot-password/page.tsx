"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AuthCard } from "@/src/components/AuthShell";
import { IconMail } from "@/src/components/icons";
import { forgotPasswordApi } from "../../../services/authService";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !email.includes("@")) {
      toast.error("Por favor, informe um endereço de e-mail válido.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await forgotPasswordApi(email.trim());
      toast.success(response.message || "Link de recuperação enviado com sucesso!");
      setIsSubmitted(true);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao solicitar recuperação de senha. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard
      title={isSubmitted ? "Confira seu e-mail" : "Esqueceu sua senha?"}
      subtitle={
        isSubmitted
          ? undefined
          : "Informe o e-mail cadastrado e enviaremos um link para você criar uma nova senha."
      }
      footer={
        <>
          Lembrou sua senha?{" "}
          <Link href="/" className="font-bold text-[var(--accent)] hover:opacity-80">
            Entrar na conta
          </Link>
        </>
      }
    >
      {isSubmitted ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-3.5 rounded-2xl bg-brand-50 dark:bg-brand-950/30 border border-brand-200/60 dark:border-brand-800/40 p-4">
            <span className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
              <IconMail className="w-5 h-5" />
            </span>
            <p className="text-sm text-[var(--text)] leading-relaxed">
              Se <strong>{email}</strong> estiver cadastrado, você receberá um link válido por 1 hora para cadastrar
              uma nova senha.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              setEmail("");
            }}
            className="btn-secondary w-full h-[50px] text-[15px]"
          >
            Tentar com outro e-mail
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-[var(--text)]">E-mail cadastrado</span>
            <span className="relative">
              <IconMail className="w-[18px] h-[18px] absolute left-4 top-1/2 -translate-y-1/2 text-brand-600 dark:text-brand-400" />
              <input
                type="email"
                placeholder="voce@organizacao.org.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubmitting}
                autoComplete="email"
                className="input has-icon"
              />
            </span>
          </label>
          <button type="submit" disabled={isSubmitting} className="btn-primary w-full h-[50px] text-base">
            {isSubmitting ? "Enviando link..." : "Enviar link de recuperação"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
