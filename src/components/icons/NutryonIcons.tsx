import type { SVGProps } from 'react';

export interface NutryonIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** Casa limpa (Painel) */
export function HomeNavIcon({ size = 21, ...props }: NutryonIconProps) {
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
        d="M3.5 10.6 12 3.5l8.5 7.1a1 1 0 0 1-.64 1.77H18.5v7.13a1.5 1.5 0 0 1-1.5 1.5h-3.25v-5.25h-3.5V21H7a1.5 1.5 0 0 1-1.5-1.5v-7.13H4.14a1 1 0 0 1-.64-1.77Z"
        fill="currentColor"
      />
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

/** Coração com selo de check (Hábitos) */
export function HabitsHeartCheckIcon({ size = 21, ...props }: NutryonIconProps) {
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
        d="M11.65 19.65a.75.75 0 0 1-.82-.06C6.4 16.02 3.5 13.06 3.5 9.45 3.5 6.66 5.64 4.5 8.35 4.5c1.56 0 3.04.75 3.65 1.94.61-1.19 2.09-1.94 3.65-1.94 2.71 0 4.85 2.16 4.85 4.95 0 .74-.14 1.46-.4 2.13a5.1 5.1 0 0 0-3.1-1.08 5.25 5.25 0 0 0-5.25 5.25c0 1.44.58 2.75 1.52 3.7l-1.62.2Z"
        fill="currentColor"
      />
      <circle cx="17" cy="15.75" r="4" fill="currentColor" />
      <path
        d="m15.35 15.75 1.15 1.15 2.25-2.3"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
