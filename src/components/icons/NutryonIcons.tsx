import type { SVGProps } from 'react';
import type { ExerciseCategory, MealSection } from '@/domain/types';

export interface NutryonIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** Casa duotone com preenchimento suave (Painel) */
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
      <path
        d="M5.75 9.25 12 4l6.25 5.25V19a1.5 1.5 0 0 1-1.5 1.5h-9.5a1.5 1.5 0 0 1-1.5-1.5V9.25Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="none"
      />
      <path d="M3.75 10.5 12 3.75l8.25 6.75" />
      <path d="M5.75 9.25V19a1.5 1.5 0 0 0 1.5 1.5h9.5a1.5 1.5 0 0 0 1.5-1.5V9.25" />
      <path d="M9.75 20.5v-5.75a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v5.75" />
    </svg>
  );
}

/** Prato duotone com garfo e faca (Refeições / Almoço) */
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
      <circle cx="12.5" cy="12" r="4.5" fill="currentColor" fillOpacity="0.18" stroke="none" />
      <path d="M3.5 4.5v4a2 2 0 0 0 2 2v0a2 2 0 0 0 2-2v-4" />
      <path d="M5.5 4.5v15" />
      <circle cx="12.5" cy="12" r="4.5" />
      <circle cx="12.5" cy="12" r="2.1" strokeWidth="1.4" opacity="0.7" />
      <path d="M20.5 4.5c0 4.5-1.5 6.8-1.5 8.5v6.5" />
      <path d="M20.5 4.5v15" />
    </svg>
  );
}

/** Coração duotone com check interno (Hábitos) */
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
      <path
        d="M19.5 12.6C20.55 11.2 21 9.75 21 8.5 21 5.95 19.05 4 16.55 4c-1.55 0-2.95.75-3.8 1.95L12 7l-.75-1.05C10.4 4.75 9 4 7.45 4 4.95 4 3 5.95 3 8.5c0 4.35 4.2 7.55 8.3 10.8a1.1 1.1 0 0 0 1.4 0c2.25-1.8 4.95-4.15 6.8-6.7Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="none"
      />
      <path d="M19.5 12.6C20.55 11.2 21 9.75 21 8.5 21 5.95 19.05 4 16.55 4c-1.55 0-2.95.75-3.8 1.95L12 7l-.75-1.05C10.4 4.75 9 4 7.45 4 4.95 4 3 5.95 3 8.5c0 4.35 4.2 7.55 8.3 10.8a1.1 1.1 0 0 0 1.4 0c1.05-.84 2.1-1.68 3.05-2.55" />
      <path d="m14.75 16.25 1.75 1.75 3.75-3.9" />
    </svg>
  );
}

/** Haltere duotone com anilhas suaves (Exercícios / Musculação) */
export function ExerciseDumbbellIcon({ size = 21, ...props }: NutryonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="4.5" y="6.5" width="3" height="11" rx="1.2" fill="currentColor" fillOpacity="0.2" stroke="none" />
      <rect x="16.5" y="6.5" width="3" height="11" rx="1.2" fill="currentColor" fillOpacity="0.2" stroke="none" />
      <path d="M6.5 6.5v11" />
      <path d="M17.5 6.5v11" />
      <path d="M3.5 9v6" />
      <path d="M20.5 9v6" />
      <path d="M6.5 12h11" />
    </svg>
  );
}

/** Gráfico ascendente duotone (Evolução) */
export function EvolutionNavIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <path
        d="M4 18.5 9.2 13l3.4 2.8L20 7.5V19H4v-.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="none"
      />
      <path d="M4 19h16" opacity="0.55" />
      <path d="m4.5 16.5 4.7-4.8 3.4 2.8L19.5 7" />
      <path d="M15.5 7h4v4" />
    </svg>
  );
}

/** Perfil duotone em medalhão limpo (Perfil / Editar Perfil) */
export function ProfileNavIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.14" stroke="none" />
      <circle cx="12" cy="12" r="8.75" />
      <circle cx="12" cy="9.5" r="2.65" fill="currentColor" fillOpacity="0.22" />
      <path d="M7.15 18.6a5.45 5.45 0 0 1 9.7 0" />
    </svg>
  );
}

/** Medalha com fita e estrela duotone (Medalhas) */
export function MedalDuotoneIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <circle cx="12" cy="14.5" r="5.75" fill="currentColor" fillOpacity="0.18" stroke="none" />
      <path d="M8.5 3.5h7l-1.8 5.2h-3.4L8.5 3.5Z" fill="currentColor" fillOpacity="0.14" />
      <circle cx="12" cy="14.5" r="5.75" />
      <path d="m12 11.7.85 1.75 1.9.28-1.38 1.34.33 1.9L12 16.05l-1.7.92.33-1.9-1.38-1.34 1.9-.28L12 11.7Z" />
    </svg>
  );
}

/** Sacola / vitrine duotone (Lojinha) */
export function ShopStoreDuotoneIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <path
        d="M5.5 8.5h13l1.1 10.2a1.8 1.8 0 0 1-1.8 1.8H6.2a1.8 1.8 0 0 1-1.8-1.8L5.5 8.5Z"
        fill="currentColor"
        fillOpacity="0.17"
      />
      <path d="M8.75 8.5V7a3.25 3.25 0 0 1 6.5 0v1.5" />
      <path d="M9.5 13.2a2.5 2.5 0 0 0 5 0" />
    </svg>
  );
}

/** Amigos duotone (Perfil -> Amigos) */
export function FriendsDuotoneIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <circle cx="9.2" cy="8.5" r="3.2" fill="currentColor" fillOpacity="0.18" />
      <path
        d="M3.5 18.8a5.8 5.8 0 0 1 11.4 0"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <circle cx="16.5" cy="9.5" r="2.35" fill="currentColor" fillOpacity="0.14" />
      <path d="M16.2 14.3a4.5 4.5 0 0 1 4.3 4.5" />
    </svg>
  );
}

/** Cabide duotone (Personalizar VIX) */
export function VixHangerDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M12 9.4 4.1 14.6a1.75 1.75 0 0 0 1 3.2h13.8a1.75 1.75 0 0 0 1-3.2L12 9.4Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M12 9.4V8a2 2 0 1 0-2-2" />
    </svg>
  );
}

/** Gota d'água duotone (Água em Hábitos) */
export function WaterDropDuotoneIcon({ size = 21, ...props }: NutryonIconProps) {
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
      <path
        d="M12 3.5S6 10.2 6 14.4a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M9.4 14.6a2.6 2.6 0 0 0 2.6 2.6" />
    </svg>
  );
}

/** Lua crescente com estrela duotone (Sono / Descanso) */
export function SleepMoonDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M18.6 15.2A7.4 7.4 0 0 1 8.8 5.4a7.6 7.6 0 1 0 9.8 9.8Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M16.5 5.2v3M15 6.7h3" />
    </svg>
  );
}

/** Balança duotone (Peso Corporal) */
export function WeightScaleDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <rect
        x="4"
        y="4"
        width="16"
        height="16"
        rx="4"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M8.5 11.2a3.5 3.5 0 0 1 7 0H8.5Z" fill="currentColor" fillOpacity="0.18" />
      <path d="m12 11.2 1.7-2.6" />
      <path d="M8 16.2h8" opacity="0.6" />
    </svg>
  );
}

/** Ampulheta duotone (Jejum Intermitente) */
export function FastingHourglassDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path d="M6.5 3.75h11M6.5 20.25h11" />
      <path
        d="M8 3.75v3c0 2.2 1.7 3.9 4 5.25-2.3 1.35-4 3.05-4 5.25v3h8v-3c0-2.2-1.7-3.9-4-5.25 2.3-1.35 4-3.05 4-5.25v-3"
        fill="currentColor"
        fillOpacity="0.16"
      />
    </svg>
  );
}

/** Calendário com check duotone (Rotina semanal) */
export function RoutineCalendarDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <rect x="4" y="5.5" width="16" height="14.5" rx="3" fill="currentColor" fillOpacity="0.14" />
      <path d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5" />
      <path d="m9.2 15 2 2 4-4.2" />
    </svg>
  );
}

/** Tênis / velocidade duotone (Corrida) */
export function RunningShoeDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <path
        d="M5.5 14.5 8 7.5l3 2c1.2.8 2.8 1 4.2.5l1.3 2.5 3.2 1.2a1.7 1.7 0 0 1 1 1.6v1.2a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5v-2Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M3 12.5h2.5M3.5 16h1.5" />
    </svg>
  );
}

/** Caminhada duotone (Passos leves / Caminhada) */
export function WalkingTrailDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <circle cx="13" cy="5.5" r="2" fill="currentColor" fillOpacity="0.22" />
      <path d="m9.5 19.5 1.8-5.2 2.4-2.1 1.8 2.8 1.5 4.5" />
      <path d="m8.2 11.5 3.1-2.5 2.5 1.8 3.2-.8" />
    </svg>
  );
}

/** Bicicleta duotone (Ciclismo) */
export function CyclingBikeDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <circle cx="6.5" cy="16" r="3.2" fill="currentColor" fillOpacity="0.16" />
      <circle cx="17.5" cy="16" r="3.2" fill="currentColor" fillOpacity="0.16" />
      <path d="M6.5 16 10.5 9.5h4.5l2.5 6.5M10.5 9.5l2 6.5h-6M9 7.5h2.5M15 7.5h2.2" />
    </svg>
  );
}

/** Tapete / Treino em Casa duotone */
export function HomeWorkoutDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <rect
        x="4.5"
        y="7.5"
        width="15"
        height="9"
        rx="4.5"
        transform="rotate(-24 12 12)"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <circle cx="7.4" cy="14" r="2.2" />
      <path d="M18.2 15.8v2.4M17 17h2.4" />
    </svg>
  );
}

/** Coração pulso duotone (Cardio / Esportes) */
export function CardioHeartDuotoneIcon({ size = 19, ...props }: NutryonIconProps) {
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
      <path
        d="M12 20s-7.5-4.6-8.4-9.8A4.8 4.8 0 0 1 12 6.8a4.8 4.8 0 0 1 8.4 3.4C19.5 15.4 12 20 12 20Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M7.5 12.2h2.2l1.3-2.4 2 4.4 1.3-2h2.2" />
    </svg>
  );
}

/** Xícara de café duotone (Café da manhã) */
export function BreakfastCupDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M4.5 10h11v4.8a4.7 4.7 0 0 1-4.7 4.7H9.2a4.7 4.7 0 0 1-4.7-4.7V10Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M15.5 11.2h1.9a2.4 2.4 0 0 1 0 4.8h-1.9" />
      <path d="M7.5 6.8c0-1 .8-1.4.8-2.3M11.5 6.8c0-1 .8-1.4.8-2.3" />
    </svg>
  );
}

/** Maçã duotone (Lanche / Alimento) */
export function SnackAppleDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M12 8.2c-2.2-1.4-6.2-.8-6.8 3.6-.5 3.6 1.7 8.2 4.6 8.2 1.1 0 1.6-.6 2.2-.6s1.1.6 2.2.6c2.9 0 5.1-4.6 4.6-8.2-.6-4.4-4.6-5-6.8-3.6Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M12 8.2c0-2 .8-3.5 2.4-4.2" />
      <path d="M12.2 6.2c2.2-.2 3.8.5 4.3 2" />
    </svg>
  );
}

/** Tigela com lua duotone (Jantar) */
export function DinnerBowlDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M4 12.2h16a8 8 0 0 1-16 0Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M9 20h6" />
      <path d="M14.4 5.2a2.8 2.8 0 1 1-3.2 3.6 2.2 2.2 0 0 0 3.2-3.6Z" />
    </svg>
  );
}

/** Chapéu de chef duotone (Receitas) */
export function ChefHatDuotoneIcon({ size = 20, ...props }: NutryonIconProps) {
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
      <path
        d="M6.5 14a3.8 3.8 0 0 1 1.3-7.4 4.5 4.5 0 0 1 8.4 0A3.8 3.8 0 0 1 17.5 14v3.2h-11V14Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M6.5 19.5h11M9.2 14.5v2.7M14.8 14.5v2.7" />
    </svg>
  );
}

/** Resolve o ícone Duotone de refeição para o Rastreador */
export function MealSlotDuotoneIcon({
  slot,
  size = 19,
  ...props
}: NutryonIconProps & { slot: MealSection['slot'] }) {
  if (slot === 'breakfast') return <BreakfastCupDuotoneIcon size={size} {...props} />;
  if (slot === 'dinner') return <DinnerBowlDuotoneIcon size={size} {...props} />;
  if (slot === 'snack') return <SnackAppleDuotoneIcon size={size} {...props} />;
  return <MealsPlateIcon size={size} {...props} />;
}

/** Resolve o ícone Duotone por categoria de exercício */
export function ExerciseCategoryDuotoneIcon({
  category,
  size = 19,
  ...props
}: NutryonIconProps & {
  category:
    | ExerciseCategory
    | 'all'
    | 'favorites'
    | 'walking'
    | 'running'
    | 'cycling'
    | 'strength'
    | 'other'
    | string;
}) {
  switch (category) {
    case 'strength':
      return <ExerciseDumbbellIcon size={size} {...props} />;
    case 'running':
      return <RunningShoeDuotoneIcon size={size} {...props} />;
    case 'walking':
      return <WalkingTrailDuotoneIcon size={size} {...props} />;
    case 'cycling':
      return <CyclingBikeDuotoneIcon size={size} {...props} />;
    case 'home':
    case 'flexibility':
    case 'mobility':
    case 'other':
      return <HomeWorkoutDuotoneIcon size={size} {...props} />;
    default:
      return <CardioHeartDuotoneIcon size={size} {...props} />;
  }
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

/** Copo d'água com nível de líquido (Água — Dashboard) */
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
      <path d="M8.1 3.2c-1.7 0-3 1.7-3 4.1 0 1.9.7 3.7 1.3 5 .5 1 1.5 1.4 2.4 1.1 1-.3 1.4-1.3 1.4-2.5 0-1.6.6-2.9.6-4.4 0-2-1.1-3.3-2.7-3.3Z" />
      <ellipse cx="7.9" cy="16.1" rx="1.7" ry="1.9" />
      <path d="M15.9 7.8c1.7 0 3 1.7 3 4.1 0 1.9-.7 3.7-1.3 5-.5 1-1.5 1.4-2.4 1.1-1-.3-1.4-1.3-1.4-2.5 0-1.6-.6-2.9-.6-4.4 0-2 1.1-3.3 2.7-3.3Z" />
      <ellipse cx="16.1" cy="20.4" rx="1.65" ry="1.8" />
    </svg>
  );
}
