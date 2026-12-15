import { useState } from 'react';
import { UpdatePrompt } from './components/UpdatePrompt';
import { useHashRoute } from './hooks/useHashRoute';
import { Medicoes } from './pages/Medicoes';
import { Trens } from './pages/Trens';
import { VisaoTrem } from './pages/VisaoTrem';
import { ApiContexto, type ApiTrem } from './trem/api';
import { criarApiSimulada } from './trem/apiSimulada';

/** "/trem/T01/medicoes" => { id: "T01", secao: "medicoes" }. O que vem depois de "?" fica para a própria tela. */
function rotaDoTrem(rota: string): { id: string; secao: string } | undefined {
  const m = /^\/trem\/([^/?]+)(?:\/([a-z]+))?(?:\?.*)?$/.exec(rota);
  return m ? { id: decodeURIComponent(m[1]), secao: m[2] ?? '' } : undefined;
}

function Pagina({ rota }: { rota: string }) {
  const t = rotaDoTrem(rota);
  if (t) {
    // key: ao trocar de trem, a tela começa do zero (sem medidas digitadas de outro trem).
    const props = { tremId: t.id, key: t.id };
    if (t.secao === '') return <VisaoTrem {...props} />;
    if (t.secao === 'medicoes') return <Medicoes {...props} />;
  }
  return <Trens />;
}

/** `api` só é passada nos testes; no app, enquanto o backend do trem não existe, usa a simulada. */
export default function App({ api }: { api?: ApiTrem }) {
  const [apiPadrao] = useState(() => api ?? criarApiSimulada());
  const rota = useHashRoute();
  return (
    <ApiContexto.Provider value={apiPadrao}>
      <Pagina rota={rota} />
      <UpdatePrompt />
    </ApiContexto.Provider>
  );
}
