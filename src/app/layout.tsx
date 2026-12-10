import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SocialElo",
  description: "Gestão que fortalece quem transforma. Plataforma para o terceiro setor com gerenciamento de membros, tarefas, finanças e eventos em um ambiente seguro e intuitivo.",
  keywords: ["SocialElo", "Gestão do terceiro setor", "Gestão de organizações", "Organizações sociais", "Associações", "Finanças", "Eventos", "Membros", "Tarefas", "Voluntários", "Doações"]
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-br" suppressHydrationWarning>
      <head>
        {/* Aplica o tema salvo antes da pintura (evita piscar claro→escuro) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}`,
          }}
        />
      </head>
      <body
        className={`${figtree.variable} font-sans antialiased bg-[var(--bg)] text-[var(--text)]`}
      >
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
