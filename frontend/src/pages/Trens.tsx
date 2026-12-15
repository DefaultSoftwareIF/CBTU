import { useState } from 'react';
import { Carregado, Selo, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { useApi } from '../trem/api';
import { CLASSE_SITUACAO_TREM, ROTULO_SITUACAO_TREM, fmtDia, fmtMm2 } from '../trem/apresentacao';
import type { TremResumo } from '../trem/tipos';

type Filtro = 'todos' | 'alerta' | 'calculo' | 'medicao';

const FILTROS: { filtro: Filtro; rotulo: string; passa: (t: TremResumo) => boolean }[] = [
  { filtro: 'todos', rotulo: 'Todos', passa: () => true },
  { filtro: 'alerta', rotulo: 'Com alerta', passa: (t) => t.rodasAtencao + t.rodasSubstituir > 0 },
  { filtro: 'calculo', rotulo: 'Pronto para cálculo', passa: (t) => t.situacao === 'PRONTO_PARA_CALCULO' },
  { filtro: 'medicao', rotulo: 'Aguardando medição', passa: (t) => t.situacao === 'AGUARDANDO_MEDICAO' },
];

function Alertas({ t }: { t: TremResumo }) {
  if (t.rodasAtencao + t.rodasSubstituir === 0) return <span className="sub">Nenhum</span>;
  return (
    <span className="selos">
      {t.rodasSubstituir > 0 && <Selo tipo="erro">{t.rodasSubstituir} substituir</Selo>}
      {t.rodasAtencao > 0 && <Selo tipo="atencao">{t.rodasAtencao} atenção</Selo>}
    </span>
  );
}

export function Trens() {
  const api = useApi();
  const [carga] = useCarregar(() => api.listarTrens(), [api]);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busca, setBusca] = useState('');

  return (
    <Tela menu="trens">
      <div className="titulo-bloco">
        <h1>Trens</h1>
        <p>Escolha um trem para ver as 32 rodas, registrar medições e calcular o perfil de usinagem.</p>
      </div>
      <Carregado carga={carga}>
        {(trens) => {
          const termo = busca.trim().toLowerCase();
          const regra = FILTROS.find((f) => f.filtro === filtro)!;
          const visiveis = trens.filter((t) => regra.passa(t) && t.nome.toLowerCase().includes(termo));
          return (
            <>
              <div className="filtros">
                <div className="chips" role="group" aria-label="Filtrar trens">
                  {FILTROS.map((f) => (
                    <button
                      key={f.filtro}
                      type="button"
                      className={`chip ${f.filtro === filtro ? 'ativo' : ''}`}
                      aria-pressed={f.filtro === filtro}
                      onClick={() => setFiltro(f.filtro)}
                    >
                      {f.rotulo} · {trens.filter(f.passa).length}
                    </button>
                  ))}
                </div>
                <div className="campo campo-busca">
                  <label htmlFor="busca-trem">Buscar trem</label>
                  <input id="busca-trem" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: 04" />
                </div>
              </div>
              <div className="card tabela-card">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Trem</th>
                      <th scope="col">Situação</th>
                      <th scope="col">Perfil em uso</th>
                      <th scope="col">Menor diâmetro</th>
                      <th scope="col">Alertas</th>
                      <th scope="col">Última medição</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <a className="link-forte" href={rotaTrem(t.id)}>
                            {t.nome}
                          </a>
                        </td>
                        <td>
                          <Selo tipo={CLASSE_SITUACAO_TREM[t.situacao]}>{ROTULO_SITUACAO_TREM[t.situacao]}</Selo>
                        </td>
                        <td>{t.perfilEmUso ? `Perfil ${t.perfilEmUso}` : '—'}</td>
                        <td className="mono">{fmtMm2(t.menorDiametro)}</td>
                        <td>
                          <Alertas t={t} />
                        </td>
                        <td>{t.ultimaMedicao ? fmtDia(t.ultimaMedicao) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visiveis.length === 0 && <p className="vazio">Nenhum trem encontrado.</p>}
              </div>
            </>
          );
        }}
      </Carregado>
    </Tela>
  );
}
