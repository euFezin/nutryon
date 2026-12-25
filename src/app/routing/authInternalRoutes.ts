const AUTH_INTERNAL_ROUTES = new Set([
  '/dashboard',
  '/rastreador',
  '/habitos',
  '/jejum',
  '/jejum/configurar',
  '/evolucao',
  '/exercicios',
  '/calculadora',
  '/alimentos',
  '/configuracoes',
  '/perfil',
  '/perfil/editar',
  '/meu-vix',
  '/medalhas',
  '/scores',
  '/streaks',
  '/loja',
  '/sobre',
  '/termos',
  '/privacidade',
]);

export function isAuthInternalRoute(pathname: string): boolean {
  if (pathname === '/loja' || pathname.startsWith('/loja/')) {
    return true;
  }
  return AUTH_INTERNAL_ROUTES.has(pathname);
}
