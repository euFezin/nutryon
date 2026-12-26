import type { SVGProps } from 'react';

export interface NutryonIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** Casa limpa em traço (Painel) */
export function HomeNavIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3.75 10.5 12 3.75l8.25 6.75" />
      <path d="M5.75 9.25V19a1.5 1.5 0 0 0 1.5 1.5h9.5a1.5 1.5 0 0 0 1.5-1.5V9.25" />
      <path d="M9.75 20.5v-5.75a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v5.75" />
    </svg>
  );
}

/** Prato com garfo e faca (Refeições) */
export function MealsPlateIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* Garfo à esquerda */}
      <path d="M3.5 4.5v4a2 2 0 0 0 2 2v0a2 2 0 0 0 2-2v-4" />
      <path d="M5.5 4.5v15" />
      {/* Prato central */}
      <circle cx="12.5" cy="12" r="4.5" />
      <circle cx="12.5" cy="12" r="2.1" strokeWidth="1.4" opacity="0.7" />
      {/* Faca à direita */}
      <path d="M20.5 4.5c0 4.5-1.5 6.8-1.5 8.5v6.5" />
      <path d="M20.5 4.5v15" />
    </svg>
  );
}

/** Coração em traço com check interno (Hábitos) */
export function HabitsHeartCheckIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M19.5 12.6C20.55 11.2 21 9.75 21 8.5 21 5.95 19.05 4 16.55 4c-1.55 0-2.95.75-3.8 1.95L12 7l-.75-1.05C10.4 4.75 9 4 7.45 4 4.95 4 3 5.95 3 8.5c0 4.35 4.2 7.55 8.3 10.8a1.1 1.1 0 0 0 1.4 0c1.05-.84 2.1-1.68 3.05-2.55" />
      <path d="m14.75 16.25 1.75 1.75 3.75-3.9" />
    </svg>
  );
}

/** Haltere limpo (Exercícios) */
export function ExerciseDumbbellIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6.5 6.5v11" />
      <path d="M17.5 6.5v11" />
      <path d="M3.5 9v6" />
      <path d="M20.5 9v6" />
      <path d="M6.5 12h11" />
    </svg>
  );
}

/** Três pontos horizontais (Mais) */
export function MoreDotsIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <circle cx="5.5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="18.5" cy="12" r="2" />
    </svg>
  );
}

/** Copo d'água com nível de líquido (Água) */
export function WaterGlassIcon({ size = 20, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5.5 3.5h13l-1.45 15.2A2.2 2.2 0 0 1 14.86 20.7H9.14a2.2 2.2 0 0 1-2.19-2L5.5 3.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M6.7 10.5c1.7-.9 3.5-.9 5.3 0s3.6.9 5.3 0l-.72 7.5a1.2 1.2 0 0 1-1.2 1.1H8.62a1.2 1.2 0 0 1-1.2-1.1L6.7 10.5Z"
        fill="currentColor"
        opacity="0.88"
      />
    </svg>
  );
}

/** Par de pegadas (Passos) */
export function FootprintsPairIcon({ size = 20, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      {/* Pegada esquerda */}
      <path d="M8.1 3.2c-1.7 0-3 1.7-3 4.1 0 1.9.7 3.7 1.3 5 .5 1 1.5 1.4 2.4 1.1 1-.3 1.4-1.3 1.4-2.5 0-1.6.6-2.9.6-4.4 0-2-1.1-3.3-2.7-3.3Z" />
      <ellipse cx="7.9" cy="16.1" rx="1.7" ry="1.9" />
      {/* Pegada direita */}
      <path d="M15.9 7.8c1.7 0 3 1.7 3 4.1 0 1.9-.7 3.7-1.3 5-.5 1-1.5 1.4-2.4 1.1-1-.3-1.4-1.3-1.4-2.5 0-1.6-.6-2.9-.6-4.4 0-2 1.1-3.3 2.7-3.3Z" />
      <ellipse cx="16.1" cy="20.4" rx="1.65" ry="1.8" />
    </svg>
  );
}
