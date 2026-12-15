import { BotaoImprimir, CabecalhoTrem, Carregado, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { useTrem } from '../hooks/useTrem';
import { useApi } from '../trem/api';
import { fmt2, fmtDia } from '../trem/apresentacao';
import type { Calculo, Trem } from '../trem/tipos';

/** Folha A4 deitada que vai para o operador do torno, que trabalha só com papel. */
function Folha({ trem, calculo }: { trem: Trem; calculo: Calculo }) {
  const escolha = calculo.escolha!;
  const previstos = new Map((calculo.previstos[escolha.perfil] ?? []).map((p) => [p.rodaId, p]));
  return (
    <article className="folha" aria-label="Ficha de usinagem">
      <header className="folha-topo">
        <div>
          <h2 className="folha-titulo">Ficha de usinagem · {trem.nome}</h2>
          <p>
            Perfil <strong data-testid="ficha-perfil">{escolha.perfil}</strong> para as 32 rodas · escolhido em {fmtDia(escolha.escolhidoEm)} por{' '}
            {escolha.escolhidoPor}
          </p>
        </div>
        <dl className="folha-dados">
          <div>
            <dt>Cálculo</dt>
            <dd>{fmtDia(calculo.calculadoEm)}</dd>
          </div>
          <div>
            <dt>Limites</dt>
            <dd>versão {calculo.versaoParametros}</dd>
          </div>
          <div>
            <dt>Data da usinagem</dt>
            <dd className="em-branco">____/____/________</dd>
          </div>
        </dl>
      </header>
      <div className="folha-carros">
        {trem.carros.map((c) => (
          <table key={c.numero} className="folha-tabela">
            <caption>Carro {c.numero}</caption>
            <thead>
              <tr>
                <th scope="col">Posição</th>
                <th scope="col">Roda</th>
                <th scope="col">Antes</th>
                <th scope="col">Previsto</th>
                <th scope="col">Medido depois</th>
              </tr>
            </thead>
            <tbody>
              {c.truques.flatMap((t) =>
                t.eixos.flatMap((e) =>
                  e.rodas.map((r) => {
                    const p = previstos.get(r.id);
                    return (
                      <tr key={r.id}>
                        <td>
                          {t.nome}
                          {e.numero} {r.posicao.lado}
                        </td>
                        <td className="mono">{r.id}</td>
                        <td className="mono">{fmt2(p?.antes ?? r.diametro)}</td>
                        <td className="mono">{p ? fmt2(p.depois) : '—'}</td>
                        <td className="em-branco" />
                      </tr>
                    );
                  }),
                ),
              )}
            </tbody>
          </table>
        ))}
      </div>
      <footer className="folha-rodape">
        <span>Medidas em mm. Usinar o eixo inteiro: as duas rodas de cada eixo com o mesmo perfil.</span>
        <span>Operador: ______________________________</span>
        <span>Conferido por: ______________________________</span>
      </footer>
    </article>
  );
}

export function Ficha({ tremId }: { tremId: string }) {
  const api = useApi();
  const [cargaTrem] = useTrem(tremId);
  const [cargaCalculo] = useCarregar(() => api.ultimoCalculo(tremId), [api, tremId]);
  return (
    <Tela menu="trens">
      <Carregado carga={cargaTrem}>
        {(trem) => (
          <>
            <CabecalhoTrem trem={trem} ativa="ficha" />
            <Carregado carga={cargaCalculo}>
              {(calculo) =>
                calculo?.escolha ? (
                  <>
                    <BotaoImprimir rotulo="Imprimir a ficha" />
                    <Folha trem={trem} calculo={calculo} />
                  </>
                ) : (
                  <p className="aviso-info" role="status">
                    A ficha sai depois que a coordenação escolhe o perfil.{' '}
                    <a className="link-forte" href={rotaTrem(trem.id, 'resultado')}>
                      Ir para o resultado do cálculo →
                    </a>
                  </p>
                )
              }
            </Carregado>
          </>
        )}
      </Carregado>
    </Tela>
  );
}
