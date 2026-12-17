import { useCallback, useEffect, useState } from 'react';

export type Carga<T> =
  | { estado: 'carregando' }
  | { estado: 'erro'; mensagem: string }
  | { estado: 'pronto'; dados: T };

/**
 * Busca dados assíncronos e guarda o estado da busca.
 * `recarregar` refaz a busca (por exemplo, depois de salvar algo).
 */
export function useCarregar<T>(buscar: () => Promise<T>, deps: unknown[]): [Carga<T>, () => void] {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'carregando' });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    buscar().then(
      (dados) => ativo && setCarga({ estado: 'pronto', dados }),
      (e: unknown) => ativo && setCarga({ estado: 'erro', mensagem: e instanceof Error ? e.message : 'Erro inesperado.' }),
    );
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return [carga, recarregar];
}
