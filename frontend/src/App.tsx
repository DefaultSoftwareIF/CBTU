import { useState } from 'react';
import { UpdatePrompt } from './components/UpdatePrompt';
import { useHashRoute } from './hooks/useHashRoute';
import { Arquivos } from './pages/Arquivos';
import { Ficha } from './pages/Ficha';
import { HistoricoTrem } from './pages/HistoricoTrem';
import { LimitesPerfis } from './pages/LimitesPerfis';
import { Medicoes } from './pages/Medicoes';
import { PosUsinagem } from './pages/PosUsinagem';
import { ResultadoCalculo } from './pages/ResultadoCalculo';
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
  if (rota === '/limites') return <LimitesPerfis />;
  if (rota === '/arquivos') return <Arquivos />;
  const t = rotaDoTrem(rota);
  if (t) {
    // key: ao trocar de trem, a tela começa do zero (sem medidas digitadas de outro trem).
    const props = { tremId: t.id, key: t.id };
    if (t.secao === '') return <VisaoTrem {...props} />;
    if (t.secao === 'medicoes') return <Medicoes {...props} />;
    if (t.secao === 'resultado') return <ResultadoCalculo {...props} />;
    if (t.secao === 'ficha') return <Ficha {...props} />;
    if (t.secao === 'usinagem') return <PosUsinagem {...props} />;
    if (t.secao === 'historico') return <HistoricoTrem {...props} />;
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
