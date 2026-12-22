/**
 * Determina se o horário local atual está na janela noturna de exibição
 * do card de Resumo Diário/Semanal no Painel (21:00 às 23:59).
 */
export function isNightlySummaryWindow(now: Date = new Date()): boolean {
  const hour = now.getHours();
  return hour >= 21 && hour <= 23;
}
