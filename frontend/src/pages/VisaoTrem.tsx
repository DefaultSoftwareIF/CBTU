import { useState } from 'react';
import { CabecalhoTrem, Carregado, Selo, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useTrem } from '../hooks/useTrem';
import { CLASSE_SITUACAO_RODA, ROTULO_SITUACAO_RODA, fmt2, fmtMm2, rotuloPosicao } from '../trem/apresentacao';
import type { Roda, Trem } from '../trem/tipos';

function DetalheRoda({ trem, roda }: { trem: Trem; roda?: Roda }) {
  if (!roda) {
    return (
      <aside className="card detalhe-roda" aria-label="Detalhe da roda">
        <h2 className="card-titulo">Roda</h2>
        <p className="vazio">Clique em uma roda para ver as medidas.</p>
      </aside>
    );
  }
  const medida = (n?: number) => (n === undefined ? '—' : fmtMm2(n));
  return (
    <aside className="card detalhe-roda" aria-label="Detalhe da roda">
      <h2 className="card-titulo">Roda</h2>
      <div className="detalhe-topo">
        <span className="codigo-grande">{roda.id}</span>
        <Selo tipo={CLASSE_SITUACAO_RODA[roda.situacao]}>{ROTULO_SITUACAO_RODA[roda.situacao]}</Selo>
      </div>
      <p className="sub">{rotuloPosicao(roda.posicao)}</p>
      <dl className="parametros parametros-1">
        <div>
          <dt>Diâmetro</dt>
          <dd>{medida(roda.diametro)}</dd>
        </div>
        <div>
          <dt>Sh, altura do flange</dt>
          <dd>{medida(roda.sh)}</dd>
        </div>
        <div>
          <dt>Sd, espessura do flange</dt>
          <dd>{medida(roda.sd)}</dd>
        </div>
        <div>
          <dt>Qr, inclinação do flange</dt>
          <dd>{medida(roda.qr)}</dd>
        </div>
      </dl>
      <a className="link-forte" href={`${rotaTrem(trem.id, 'historico')}?roda=${encodeURIComponent(roda.id)}`}>
        Histórico desta roda →
      </a>
    </aside>
  );
}

function MapaRodas({ trem, selecionada, soAlertas, onSelecionar }: {
  trem: Trem;
  selecionada?: string;
  soAlertas: boolean;
  onSelecionar: (id: string) => void;
}) {
  return (
    <div className="mapa-carros">
      {trem.carros.map((c) => (
        <section key={c.numero} className="card carro" aria-label={`Carro ${c.numero}`}>
          <h2 className="card-titulo">Carro {c.numero}</h2>
          <div className="truques">
            {c.truques.map((t) => (
              <div key={t.nome} className="truque">
                <span className="truque-nome">Truque {t.nome}</span>
                {t.eixos.map((e) => (
                  <div key={e.numero} className="eixo">
                    <span className="eixo-nome">Eixo {e.numero}</span>
                    <div className="eixo-rodas">
                      {e.rodas.map((r) => {
                        const apagada = soAlertas && r.situacao === 'OK';
                        return (
                          <button
                            key={r.id}
                            type="button"
                            className={`roda-btn ${r.situacao.toLowerCase()} ${apagada ? 'apagada' : ''}`}
                            aria-pressed={selecionada === r.id}
                            aria-label={`${r.id}, ${rotuloPosicao(r.posicao)}, ${fmtMm2(r.diametro)}, ${ROTULO_SITUACAO_RODA[r.situacao]}`}
                            onClick={() => onSelecionar(r.id)}
                          >
                            <span className="roda-lado">{r.posicao.lado}</span>
                            <span className="mono">{fmt2(r.diametro)}</span>
                          </button>
                        );
                      })}
                    </div>
                    <span className="eixo-dif" title="Diferença entre as duas rodas do eixo">
                      Δ <span className="mono">{fmt2(e.diferenca)}</span>
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function VisaoTrem({ tremId }: { tremId: string }) {
  const [carga] = useTrem(tremId);
  const [selecionada, setSelecionada] = useState<string>();
  const [soAlertas, setSoAlertas] = useState(false);

  return (
    <Tela menu="trens">
      <Carregado carga={carga}>
        {(trem) => {
          const rodas = trem.carros.flatMap((c) => c.truques.flatMap((t) => t.eixos.flatMap((e) => e.rodas)));
          return (
            <>
              <CabecalhoTrem trem={trem} ativa="visao" />
              <div className="resumo-linha">
                <div className="mini claro">
                  <div className="mini-rotulo">Menor diâmetro</div>
                  <div className="mini-valor" data-testid="menor-diametro">{fmtMm2(trem.menorDiametro)}</div>
                </div>
                <div className="mini claro">
                  <div className="mini-rotulo">Substituir</div>
                  <div className="mini-valor">{trem.rodasSubstituir}</div>
                </div>
                <div className="mini claro">
                  <div className="mini-rotulo">Atenção</div>
                  <div className="mini-valor">{trem.rodasAtencao}</div>
                </div>
                <div className="acoes">
                  <a className="btn btn-primario-auto" href={rotaTrem(trem.id, 'medicoes')}>
                    Registrar medições
                  </a>
                  <a className="btn btn-secundario-auto" href={rotaTrem(trem.id, 'resultado')}>
                    Calcular perfil
                  </a>
                </div>
              </div>
              <label className="check check-linha">
                <input type="checkbox" checked={soAlertas} onChange={(e) => setSoAlertas(e.target.checked)} />
                Destacar só as rodas com alerta
              </label>
              <div className="visao-grade">
                <MapaRodas trem={trem} selecionada={selecionada} soAlertas={soAlertas} onSelecionar={setSelecionada} />
                <DetalheRoda trem={trem} roda={rodas.find((r) => r.id === selecionada)} />
              </div>
              <p className="nota">
                A situação de cada roda (OK, Atenção, Substituir) vem do servidor, conforme os limites em vigor. Δ é a diferença de
                diâmetro entre as rodas do eixo.
              </p>
            </>
          );
        }}
      </Carregado>
    </Tela>
  );
}
