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
  '/amigos',
  '/scores',
  '/streaks',
  '/loja',
  '/sobre',
  '/termos',
  '/privacidade',
]);

const IMMERSIVE_SUB_ROUTE_PREFIXES = [
  '/jejum',
  '/streaks',
  '/loja',
  '/configuracoes',
  '/scores',
  '/medalhas',
  '/amigos',
  '/evolucao',
  '/perfil/editar',
  '/meu-vix',
  '/calculadora',
] as const;

export function isAuthInternalRoute(pathname: string): boolean {
  if (pathname === '/loja' || pathname.startsWith('/loja/')) {
    return true;
  }
  return AUTH_INTERNAL_ROUTES.has(pathname);
}

export function isImmersiveSubRoutePath(pathname: string): boolean {
  return IMMERSIVE_SUB_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
