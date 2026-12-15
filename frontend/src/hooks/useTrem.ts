import { useApi } from '../trem/api';
import { useCarregar } from './useCarregar';

/** Carrega o trem da rota; `recarregar` busca de novo depois de salvar medições ou usinagem. */
export function useTrem(tremId: string) {
  const api = useApi();
  return useCarregar(() => api.buscarTrem(tremId), [api, tremId]);
}

/** Lê um parâmetro depois do "?" no hash: "#/trem/T01/historico?roda=RD-1" => "RD-1". */
export function parametroDaRota(nome: string): string | undefined {
  const i = window.location.hash.indexOf('?');
  if (i < 0) return undefined;
  return new URLSearchParams(window.location.hash.slice(i + 1)).get(nome) ?? undefined;
}
