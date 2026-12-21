export interface VixSpeechContext {
  userName?: string | null;
  streakDays?: number;
  waterMl?: number;
  waterGoalMl?: number | null;
  kcalRemaining?: number | null;
  hasLoggedToday?: boolean;
}

const LIGHT_RANDOM_PHRASES = [
  'Consistência vence intensidade. Um passo de cada vez!',
  'Pequenos hábitos diários constroem grandes resultados.',
  'Tudo salvo com segurança por aqui. Vamos pra cima!',
  'Hidratação e foco: sua melhor dupla do dia.',
  'Mesmo nos dias corridos, registrar já mantém o ritmo!',
] as const;

/**
 * Gera falas curtas e contextuais para o balão do VIX ao tocar no mascote.
 */
export function buildVixSpeechPool(ctx: VixSpeechContext): string[] {
  const pool: string[] = [];
  const firstName = ctx.userName?.trim().split(/\s+/)[0] || '';
  const greetingPrefix = firstName ? `${firstName}, ` : '';

  if (typeof ctx.streakDays === 'number' && ctx.streakDays > 0) {
    pool.push(
      `${ctx.streakDays} ${ctx.streakDays === 1 ? 'dia seguido' : 'dias seguidos'} no foco!`,
    );
  }

  if (
    typeof ctx.waterMl === 'number' &&
    typeof ctx.waterGoalMl === 'number' &&
    ctx.waterGoalMl > 0
  ) {
    if (ctx.waterMl >= ctx.waterGoalMl) {
      pool.push('Meta de água batida hoje! Hidratação em dia.');
    } else {
      const missing = Math.round(ctx.waterGoalMl - ctx.waterMl);
      pool.push(`${greetingPrefix}faltam ${missing} ml para sua meta de água hoje!`);
    }
  }

  if (typeof ctx.kcalRemaining === 'number') {
    if (ctx.kcalRemaining > 120) {
      pool.push(`Ainda restam ${Math.round(ctx.kcalRemaining)} kcal disponíveis hoje.`);
    } else if (ctx.kcalRemaining >= -80) {
      pool.push('Você está bem perto da sua meta calórica do dia!');
    }
  }

  if (ctx.hasLoggedToday === false) {
    pool.push('Que tal registrar sua primeira refeição ou hábito de hoje?');
  }

  for (const phrase of LIGHT_RANDOM_PHRASES) {
    pool.push(phrase);
  }

  return pool;
}

export function pickNextVixPhrase(pool: readonly string[], currentIndex: number): {
  phrase: string;
  nextIndex: number;
} {
  if (pool.length === 0) {
    return { phrase: LIGHT_RANDOM_PHRASES[0], nextIndex: 0 };
  }
  const safeIndex = ((currentIndex % pool.length) + pool.length) % pool.length;
  return {
    phrase: pool[safeIndex],
    nextIndex: (safeIndex + 1) % pool.length,
  };
}
