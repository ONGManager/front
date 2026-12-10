// O seletor de organização não precisa de layout próprio - usa apenas o conteúdo
// O sidebar só aparece após selecionar uma organização
export default function SeletorOrganizacaoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
