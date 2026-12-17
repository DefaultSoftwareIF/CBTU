import { useState } from 'react';
import { BotaoImprimir, CabecalhoTrem, Carregado, Selo } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { parametroDaRota, useTrem } from '../hooks/useTrem';
import { useApi } from '../trem/api';
import { fmt2, fmtDia, rotuloPosicao } from '../trem/apresentacao';
import type { EventoTrem, Trem } from '../trem/tipos';

const ROTULO_EVENTO: Record<EventoTrem['tipo'], string> = {
  MEDICAO: 'Medição',
  CALCULO: 'Cálculo',
  ESCOLHA: 'Escolha',
  USINAGEM: 'Usinagem',
};

function HistoricoDoTrem({ tremId }: { tremId: string }) {
  const api = useApi();
  const [carga] = useCarregar(() => api.historicoTrem(tremId), [api, tremId]);
  return (
    <Carregado carga={carga}>
      {(eventos) =>
        eventos.length === 0 ? (
          <p className="vazio">Nada registrado ainda.</p>
        ) : (
          <section className="card linha-tempo" aria-label="Histórico do trem">
            {eventos.map((e, i) => (
              <div key={i} className="evento">
                <div className="evento-topo">
                  <span className="evento-titulo">{e.titulo}</span>
                  <Selo tipo={e.tipo === 'USINAGEM' ? 'ok' : 'neutro'}>{ROTULO_EVENTO[e.tipo]}</Selo>
                </div>
                <span className="evento-detalhe">
                  {fmtDia(e.data)} · {e.detalhe}
                </span>
              </div>
            ))}
          </section>
        )
      }
    </Carregado>
  );
}

function HistoricoDaRoda({ trem, rodaId, onTrocar }: { trem: Trem; rodaId: string; onTrocar: (id: string) => void }) {
  const api = useApi();
  const [carga] = useCarregar(() => api.historicoRoda(rodaId), [api, rodaId]);
  const rodas = trem.carros.flatMap((c) => c.truques.flatMap((t) => t.eixos.flatMap((e) => e.rodas)));
  const roda = rodas.find((r) => r.id === rodaId);
  const medida = (n?: number) => (n === undefined ? '—' : fmt2(n));
  return (
    <>
      <div className="campo campo-select nao-imprimir">
        <label htmlFor="roda">Roda</label>
        <select id="roda" value={rodaId} onChange={(e) => onTrocar(e.target.value)}>
          {rodas.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} · {rotuloPosicao(r.posicao)}
            </option>
          ))}
        </select>
      </div>
      {roda && (
        <p className="sub">
          <span className="mono">{roda.id}</span> · {rotuloPosicao(roda.posicao)}
        </p>
      )}
      <Carregado carga={carga}>
        {(registros) => (
          <div className="card tabela-card">
            <table className="tabela" aria-label={`Histórico da roda ${rodaId}`}>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Diâmetro (mm)</th>
                  <th scope="col">Sh</th>
                  <th scope="col">Sd</th>
                  <th scope="col">Qr</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r, i) => (
                  <tr key={i}>
                    <td>{fmtDia(r.data)}</td>
                    <td>{r.origem === 'USINAGEM' ? `Usinagem · Perfil ${r.perfil}` : 'Medição'}</td>
                    <td className="mono">{fmt2(r.diametro)}</td>
                    <td className="mono">{medida(r.sh)}</td>
                    <td className="mono">{medida(r.sd)}</td>
                    <td className="mono">{medida(r.qr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {registros.length === 0 && <p className="vazio">Nada registrado para esta roda.</p>}
          </div>
        )}
      </Carregado>
    </>
  );
}

export function HistoricoTrem({ tremId }: { tremId: string }) {
  const [carga] = useTrem(tremId);
  const rodaDaRota = parametroDaRota('roda');
  const [modo, setModo] = useState<'trem' | 'roda'>(rodaDaRota ? 'roda' : 'trem');
  const [rodaId, setRodaId] = useState<string | undefined>(rodaDaRota);

  return (
    <Tela menu="trens">
      <Carregado carga={carga}>
        {(trem) => (
          <>
            <CabecalhoTrem trem={trem} ativa="historico" />
            <div className="linha-acoes nao-imprimir">
              <div className="chips" role="group" aria-label="Ver histórico de">
                <button type="button" className={`chip ${modo === 'trem' ? 'ativo' : ''}`} aria-pressed={modo === 'trem'} onClick={() => setModo('trem')}>
                  Trem inteiro
                </button>
                <button type="button" className={`chip ${modo === 'roda' ? 'ativo' : ''}`} aria-pressed={modo === 'roda'} onClick={() => setModo('roda')}>
                  Uma roda
                </button>
              </div>
            </div>
            <BotaoImprimir />
            {modo === 'trem' ? (
              <HistoricoDoTrem tremId={trem.id} />
            ) : (
              <HistoricoDaRoda trem={trem} rodaId={rodaId ?? trem.carros[0].truques[0].eixos[0].rodas[0].id} onTrocar={setRodaId} />
            )}
          </>
        )}
      </Carregado>
    </Tela>
  );
}
