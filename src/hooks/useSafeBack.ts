import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Retorna para a rota anterior quando há histórico interno na sessão do router;
 * caso a subtela tenha sido aberta diretamente (link direto/reload), cai no fallback.
 */
export function useSafeBack(fallbackRoute: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(fallbackRoute);
    }
  }, [fallbackRoute, location.key, navigate]);
}
