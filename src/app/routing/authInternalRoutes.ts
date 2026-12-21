const AUTH_INTERNAL_ROUTES = new Set([
  '/dashboard',
  '/rastreador',
  '/habitos',
  '/evolucao',
  '/exercicios',
  '/calculadora',
  '/alimentos',
  '/configuracoes',
  '/perfil',
  '/perfil/editar',
  '/meu-vix',
  '/streaks',
  '/sobre',
  '/termos',
  '/privacidade',
]);

export function isAuthInternalRoute(pathname: string): boolean {
  return AUTH_INTERNAL_ROUTES.has(pathname);
}
