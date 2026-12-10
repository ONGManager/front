import LogoSocialElo from "./LogoSocialElo";

interface LoginProps {
  Titulo: string;
  Subtitulo: string;
}

export default function LoginPadrao({ Titulo, Subtitulo }: LoginProps) {
  return (
    <div className="align-middle flex flex-col justify-center items-center">
        <LogoSocialElo size={64} withWordmark className="mb-4 text-[var(--text)]" />
        <h1 className="Titulo">{Titulo}</h1>
        <p className="SubTitulo">{Subtitulo}</p>
    </div>
  );
}