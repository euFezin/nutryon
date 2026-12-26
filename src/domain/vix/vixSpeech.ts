export interface VixSpeechContext {
  userName?: string | null;
  avatarId?: string | null;
  streakDays?: number;
  isTodayStreakCompleted?: boolean;
  waterMl?: number;
  waterGoalMl?: number | null;
  kcalRemaining?: number | null;
  hasLoggedToday?: boolean;
  workoutsTodayCount?: number;
  stepsToday?: number;
  stepsGoal?: number | null;
  sleepHours?: number | null;
  sleepGoalHours?: number | null;
  isFastingActive?: boolean;
  fastingRemainingLabel?: string | null;
  closestUnlockHint?: { name: string; progressLabel: string } | null;
  hourOfDay?: number;
}

export interface VixSpeechEntry {
  text: string;
  actionLabel?: string;
  actionTo?: string;
}

const AVATAR_PERSONALITY_PHRASES: Readonly<Record<string, readonly string[]>> = {
  vix_aqua: [
    'Modo Aqua ativado! Garrafinha cheia deixa tudo mais leve.',
    'Ondas de consistência hoje — bora manter a hidratação lá em cima!',
  ],
  vix_terrestre: [
    'Pé firme no chão e ritmo constante. Cada passo conta!',
    'Caminhada de hoje tá te esperando lá fora!',
  ],
  vix_sonolento: [
    'Dormir bem também faz parte do treino… já organizou seu descanso?',
    'Energia boa começa numa noite de sono bem cuidada.',
  ],
  vix_exercicios: [
    'Bora movimentar o corpo? Disciplina hoje, orgulho amanhã!',
    'Mais um treino na conta deixa sua semana imbatível.',
  ],
  vix_ligeirinho: [
    'Pace firme e respiração alinhada! Vamos acelerar?',
    'Um quilômetro de cada vez — consistência é velocidade.',
  ],
  vix_lutador: [
    'Guarda alta e foco total! Nenhum hábito fica pra trás hoje.',
    'Round por round, sua rotina fica mais forte.',
  ],
  vix_fogo: [
    'Chama acesa, ritmo lá no alto! Não deixe o fogo apagar.',
    '30+ dias de foco não é sorte — é constância pura.',
  ],
  lendario_super_vix: [
    'Energia lendária! Você já provou que disciplina é seu forte.',
    'Nível máximo de dedicação. Bora manter o padrão lá em cima!',
  ],
  vix_freaky: [
    'Dias perfeitos viraram marca registrada por aqui!',
    'Modo foco absoluto: calorias, água e rotina em sintonia.',
  ],
  vix_divino: [
    '100 dias de sequência… pouca gente chega nesse patamar!',
    'Sua constância virou referência. Continue brilhando!',
  ],
  vix_sombrio: [
    'Silencioso, focado e constante. Os resultados falam por você.',
    'Na calma da madrugada ou no corre do dia, o plano segue firme.',
  ],
  vix_natalino: [
    'Clima festivo o ano inteiro — dá pra curtir com equilíbrio!',
    'Seu melhor presente é cuidar bem de você todos os dias.',
  ],
};

const LIGHT_RANDOM_PHRASES: readonly string[] = [
  'Consistência vence intensidade. Um passo de cada vez!',
  'Pequenos hábitos diários constroem grandes resultados.',
  'Tudo salvo com segurança por aqui. Vamos pra cima!',
  'Hidratação e foco: sua melhor dupla do dia.',
  'Mesmo nos dias corridos, registrar já mantém o ritmo!',
];

function getTimeOfDayGreeting(hour?: number): string | null {
  if (typeof hour !== 'number' || !Number.isFinite(hour)) return null;
  if (hour >= 5 && hour < 12) return 'Bom dia! Começar registrando já coloca o dia nos trilhos.';
  if (hour >= 12 && hour < 18) return 'Boa tarde! Como está o equilíbrio do seu dia até agora?';
  if (hour >= 18 && hour < 23) return 'Boa noite! Que tal fechar o dia com seus registros em dia?';
  return 'Acordado tarde? Lembre-se de cuidar do seu descanso também!';
}

/**
 * Gera entradas contextuais e com personalidade para o balão do VIX ao tocar no mascote.
 */
export function buildVixSpeechEntries(ctx: VixSpeechContext): VixSpeechEntry[] {
  const entries: VixSpeechEntry[] = [];
  const firstName = ctx.userName?.trim().split(/\s+/)[0] || '';
  const greetingPrefix = firstName ? `${firstName}, ` : '';

  // 1. Sequência e chama do dia
  if (ctx.isTodayStreakCompleted === false && typeof ctx.streakDays === 'number' && ctx.streakDays > 0) {
    entries.push({
      text: `${greetingPrefix}sua chama ainda não acendeu hoje! Faça um registro para proteger ${ctx.streakDays} ${ctx.streakDays === 1 ? 'dia' : 'dias'}.`,
      actionLabel: 'Ver sequência',
      actionTo: '/streaks',
    });
  } else if (typeof ctx.streakDays === 'number' && ctx.streakDays > 0) {
    entries.push({
      text: `${ctx.streakDays} ${ctx.streakDays === 1 ? 'dia seguido' : 'dias seguidos'} no foco!`,
    });
  }

  // 2. Jejum ativo
  if (ctx.isFastingActive && ctx.fastingRemainingLabel) {
    entries.push({
      text: `Jejum firme! Faltam ${ctx.fastingRemainingLabel} para a sua janela alimentar.`,
      actionLabel: 'Ver jejum',
      actionTo: '/jejum',
    });
  }

  // 3. Água
  if (
    typeof ctx.waterMl === 'number' &&
    typeof ctx.waterGoalMl === 'number' &&
    ctx.waterGoalMl > 0
  ) {
    if (ctx.waterMl >= ctx.waterGoalMl) {
      entries.push({ text: 'Meta de água batida hoje! Hidratação em dia.' });
    } else {
      const missing = Math.round(ctx.waterGoalMl - ctx.waterMl);
      entries.push({
        text: `${greetingPrefix}faltam ${missing.toLocaleString('pt-BR')} ml para sua meta de água hoje!`,
        actionLabel: 'Registrar água',
        actionTo: '/habitos',
      });
    }
  }

  // 4. Calorias (incluindo apoio empático quando excedeu a meta)
  if (typeof ctx.kcalRemaining === 'number') {
    if (ctx.kcalRemaining > 120) {
      entries.push({
        text: `Ainda restam ${Math.round(ctx.kcalRemaining).toLocaleString('pt-BR')} kcal disponíveis hoje.`,
      });
    } else if (ctx.kcalRemaining >= -80) {
      entries.push({
        text: 'Você está bem perto da sua meta calórica do dia!',
      });
    } else {
      entries.push({
        text: 'Passou um pouco da meta hoje? Tudo bem — constância é sobre a semana inteira!',
      });
    }
  }

  // 5. Treino hoje
  if (typeof ctx.workoutsTodayCount === 'number' && ctx.workoutsTodayCount > 0) {
    entries.push({
      text:
        ctx.workoutsTodayCount === 1
          ? 'Treino de hoje já está pago! Excelente ritmo.'
          : `${ctx.workoutsTodayCount} treinos registrados hoje — energia lá em cima!`,
    });
  }

  // 6. Passos hoje
  if (
    typeof ctx.stepsToday === 'number' &&
    typeof ctx.stepsGoal === 'number' &&
    ctx.stepsGoal > 0 &&
    ctx.stepsToday >= ctx.stepsGoal
  ) {
    entries.push({
      text: `Meta de passos batida (${ctx.stepsToday.toLocaleString('pt-BR')})! Mandou bem!`,
    });
  }

  // 7. Primeiro registro do dia
  if (ctx.hasLoggedToday === false) {
    entries.push({
      text: 'Que tal registrar sua primeira refeição ou hábito de hoje?',
      actionLabel: 'Registrar agora',
      actionTo: '/rastreador',
    });
  }

  // 8. Radar de próximo VIX perto de desbloquear
  if (ctx.closestUnlockHint) {
    entries.push({
      text: `${ctx.closestUnlockHint.name} está quase liberado (${ctx.closestUnlockHint.progressLabel})!`,
      actionLabel: 'Ver no Meu VIX',
      actionTo: '/meu-vix',
    });
  }

  // 9. Personalidade da skin equipada
  const skinPhrases = ctx.avatarId ? AVATAR_PERSONALITY_PHRASES[ctx.avatarId] : undefined;
  if (skinPhrases) {
    for (const phrase of skinPhrases) {
      entries.push({ text: phrase });
    }
  }

  // 10. Saudação por período do dia
  const timeGreeting = getTimeOfDayGreeting(ctx.hourOfDay);
  if (timeGreeting) {
    entries.push({ text: timeGreeting });
  }

  // 11. Frases leves de fallback
  for (const phrase of LIGHT_RANDOM_PHRASES) {
    entries.push({ text: phrase });
  }

  return entries;
}

/**
 * Compatibilidade retroativa: retorna apenas os textos das falas.
 */
export function buildVixSpeechPool(ctx: VixSpeechContext): string[] {
  return buildVixSpeechEntries(ctx).map((entry) => entry.text);
}

export function pickNextVixSpeech(
  entries: readonly VixSpeechEntry[],
  currentIndex: number,
): {
  entry: VixSpeechEntry;
  nextIndex: number;
} {
  if (entries.length === 0) {
    return { entry: { text: LIGHT_RANDOM_PHRASES[0] }, nextIndex: 0 };
  }
  const safeIndex = ((currentIndex % entries.length) + entries.length) % entries.length;
  return {
    entry: entries[safeIndex],
    nextIndex: (safeIndex + 1) % entries.length,
  };
}

export function pickNextVixPhrase(
  pool: readonly string[],
  currentIndex: number,
): {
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
