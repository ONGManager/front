import { useId } from "react";

interface LogoSocialEloProps {
  /** Altura do símbolo em px */
  size?: number;
  /** "onDark" clareia o elo petróleo para fundos escuros (sidebar, tema escuro) */
  tone?: "default" | "onDark";
  /** Mostra o nome "SocialElo" ao lado do símbolo */
  withWordmark?: boolean;
  className?: string;
}

/**
 * Logo "Corrente": dois elos ovais entrelaçados, inclinados -30°.
 * Os masks abrem um vão onde um elo passa por cima do outro.
 */
export default function LogoSocialElo({
  size = 32,
  tone = "default",
  withWordmark = false,
  className = "",
}: LogoSocialEloProps) {
  const id = useId().replace(/:/g, "");
  const petroleo = tone === "onDark" ? "#2DD4BF" : "#0F766E";

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="SocialElo"
      >
        <defs>
          <clipPath id={`${id}-top`}>
            <rect x="0" y="0" width="64" height="32" />
          </clipPath>
          <clipPath id={`${id}-bot`}>
            <rect x="0" y="32" width="64" height="32" />
          </clipPath>
          <mask id={`${id}-cut-b`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <rect width="64" height="64" fill="#fff" />
            <ellipse cx="22" cy="32" rx="15" ry="10" stroke="#000" strokeWidth="10" clipPath={`url(#${id}-top)`} />
          </mask>
          <mask id={`${id}-cut-a`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <rect width="64" height="64" fill="#fff" />
            <ellipse cx="42" cy="32" rx="15" ry="10" stroke="#000" strokeWidth="10" clipPath={`url(#${id}-bot)`} />
          </mask>
        </defs>
        <g transform="rotate(-30 32 32)" strokeWidth="5.5">
          <g mask={`url(#${id}-cut-a)`}>
            <ellipse cx="22" cy="32" rx="15" ry="10" stroke={petroleo} />
          </g>
          <g mask={`url(#${id}-cut-b)`}>
            <ellipse cx="42" cy="32" rx="15" ry="10" stroke="#F2734F" />
          </g>
        </g>
      </svg>
      {withWordmark && (
        <span className="font-bold tracking-tight" style={{ fontSize: size * 0.62 }}>
          Social<span className="text-coral-500">Elo</span>
        </span>
      )}
    </span>
  );
}
