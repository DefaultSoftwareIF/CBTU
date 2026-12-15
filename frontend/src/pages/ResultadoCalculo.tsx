import { useState } from 'react';
import { BotaoImprimir, CabecalhoTrem, Carregado, Selo, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { useTrem } from '../hooks/useTrem';
import { useApi } from '../trem/api';
import { fmt2, fmtDia, fmtMm2 } from '../trem/apresentacao';
import type { Calculo, ResultadoPerfil, Trem } from '../trem/tipos';

function LinhaRanking({ r, calculo, escolhido, onEscolher }: {
  r: ResultadoPerfil;
  calculo: Calculo;
  escolhido?: number;
  onEscolher: (perfil: number) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const travado = !!calculo.escolha;
  return (
    <>
      <tr className={r.viavel ? '' : 'linha-inviavel'}>
        <td>
          <label className="radio">
            <input
              type="radio"
              name="perfil"
              value={r.perfil}
              disabled={!r.viavel || travado}
              checked={escolhido === r.perfil}
              onChange={() => onEscolher(r.perfil)}
            />
            Perfil {r.perfil}
          </label>
        </td>
        <td>
          {r.viavel ? <Selo tipo="ok">Viável</Selo> : <Selo tipo="erro">Inviável</Selo>}
          {calculo.recomendado === r.perfil && (
            <>
              {' '}
              <Selo tipo="info">Recomendado</Selo>
            </>
          )}
        </td>
        <td className="mono">{r.custo === undefined ? '—' : fmt2(r.custo)}</td>
        <td className="mono">{fmtMm2(r.menorDiametroDepois)}</td>
        <td>
          {r.bloqueios.length === 0 ? (
            <span className="sub">Nenhuma</span>
          ) : (
            <button type="button" className="link-btn" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
              {r.bloqueios.length} roda(s) {aberto ? '▲' : '▼'}
            </button>
          )}
        </td>
      </tr>
      {aberto && (
        <tr className="linha-detalhe">
          <td colSpan={5}>
            <ul className="bloqueios">
              {r.bloqueios.map((b) => (
                <li key={b.rodaId}>
                  <span className="mono">{b.rodaId}</span>: {b.motivo}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}

function Resultado({ trem, calculo, onCalculo }: { trem: Trem; calculo: Calculo; onCalculo: (c: Calculo) => void }) {
  const api = useApi();
  const [escolhido, setEscolhido] = useState<number | undefined>(calculo.escolha?.perfil ?? calculo.recomendado);
  const [motivo, setMotivo] = useState(calculo.escolha?.motivo ?? '');
  const [conferir, setConferir] = useState(false);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  const precisaMotivo = escolhido !== undefined && escolhido !== calculo.recomendado;
  const faltaMotivo = precisaMotivo && motivo.trim() === '';

  const confirmar = async () => {
    setConferir(true);
    if (escolhido === undefined || faltaMotivo) return;
    setEnviando(true);
    setErro(undefined);
    try {
      onCalculo(await api.escolherPerfil(calculo.id, escolhido, precisaMotivo ? motivo.trim() : undefined));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar a escolha.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <section className="hero">
        <span className="hero-rotulo">Perfil recomendado</span>
        <span className="hero-valor" data-testid="perfil-recomendado">
          {calculo.recomendado ? `Perfil ${calculo.recomendado}` : 'Nenhum viável'}
        </span>
        <p>
          {calculo.recomendado
            ? 'O de menor custo entre os perfis que deixam as 32 rodas dentro dos limites.'
            : 'Nenhum dos 4 perfis deixa todas as rodas dentro dos limites. Veja as rodas que bloqueiam e decida a troca.'}
        </p>
        <p className="dica">
          Calculado em {fmtDia(calculo.calculadoEm)} com os limites da versão {calculo.versaoParametros} (regra {calculo.versaoRegra}).
        </p>
      </section>

      <div className="card tabela-card">
        <h2 className="card-titulo">Ranking dos perfis</h2>
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Perfil</th>
              <th scope="col">Situação</th>
              <th scope="col">Custo</th>
              <th scope="col">Menor diâmetro depois</th>
              <th scope="col">Rodas que bloqueiam</th>
            </tr>
          </thead>
          <tbody>
            {calculo.ranking.map((r) => (
              <LinhaRanking key={r.perfil} r={r} calculo={calculo} escolhido={escolhido} onEscolher={setEscolhido} />
            ))}
          </tbody>
        </table>
        <p className="nota">Custo segundo a métrica do servidor (material removido, a confirmar na #33).</p>
      </div>

      {calculo.escolha ? (
        <section className="aviso-ok" role="status" data-testid="escolha-registrada">
          <strong>Perfil {calculo.escolha.perfil} escolhido</strong> em {fmtDia(calculo.escolha.escolhidoEm)} por {calculo.escolha.escolhidoPor}.
          {calculo.escolha.motivo && <> Motivo: {calculo.escolha.motivo}</>}{' '}
          <a className="link-forte" href={rotaTrem(trem.id, 'ficha')}>
            Abrir a ficha de usinagem →
          </a>
        </section>
      ) : (
        calculo.recomendado !== undefined && (
          <section className="card nao-imprimir">
            <h2 className="card-titulo">Escolha da coordenação</h2>
            <p className="sub">Marque o perfil no ranking. Se for diferente do recomendado, explique o motivo.</p>
            {precisaMotivo && (
              <div className="campo">
                <label htmlFor="motivo">Motivo da escolha (obrigatório)</label>
                <textarea
                  id="motivo"
                  rows={3}
                  value={motivo}
                  aria-invalid={conferir && faltaMotivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
                {conferir && faltaMotivo && <span className="erro">Explique por que não seguir a recomendação.</span>}
              </div>
            )}
            {erro && (
              <p className="aviso-erro" role="alert">
                {erro}
              </p>
            )}
            <div className="acoes">
              <button type="button" className="btn btn-primario-auto" disabled={enviando} onClick={confirmar}>
                {enviando ? 'Registrando…' : `Confirmar Perfil ${escolhido ?? ''}`}
              </button>
            </div>
          </section>
        )
      )}
    </>
  );
}

export function ResultadoCalculo({ tremId }: { tremId: string }) {
  const api = useApi();
  const [cargaTrem] = useTrem(tremId);
  const [cargaCalculo] = useCarregar(() => api.ultimoCalculo(tremId), [api, tremId]);
  const [atual, setAtual] = useState<Calculo>();
  const [calculando, setCalculando] = useState(false);
  const [erro, setErro] = useState<string>();

  const calcular = async () => {
    setCalculando(true);
    setErro(undefined);
    try {
      setAtual(await api.calcular(tremId));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível calcular.');
    } finally {
      setCalculando(false);
    }
  };

  return (
    <Tela menu="trens">
      <Carregado carga={cargaTrem}>
        {(trem) => (
          <>
            <CabecalhoTrem trem={trem} ativa="resultado" />
            <Carregado carga={cargaCalculo}>
              {(ultimo) => {
                const calculo = atual ?? ultimo;
                return (
                  <>
                    <div className="linha-acoes nao-imprimir">
                      <p className="sub">
                        {calculo
                          ? 'Calcular de novo usa as últimas medições e os limites em vigor.'
                          : 'Ainda não há cálculo para este trem. O cálculo usa as últimas medições das 32 rodas.'}
                      </p>
                      <button type="button" className="btn btn-primario-auto" disabled={calculando} onClick={calcular}>
                        {calculando ? 'Calculando…' : calculo ? 'Calcular de novo' : 'Calcular perfil'}
                      </button>
                    </div>
                    {erro && (
                      <p className="aviso-erro" role="alert">
                        {erro}
                      </p>
                    )}
                    {calculo && (
                      <>
                        <BotaoImprimir />
                        <Resultado key={calculo.id} trem={trem} calculo={calculo} onCalculo={setAtual} />
                      </>
                    )}
                  </>
                );
              }}
            </Carregado>
          </>
        )}
      </Carregado>
    </Tela>
  );
}
