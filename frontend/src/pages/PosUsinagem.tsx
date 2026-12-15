import { useState, type FormEvent } from 'react';
import { CabecalhoTrem, Carregado, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { parseNum } from '../format';
import { useCarregar } from '../hooks/useCarregar';
import { useTrem } from '../hooks/useTrem';
import { useApi } from '../trem/api';
import { fmt2, fmtDia, hojeLocal, lerDia } from '../trem/apresentacao';
import type { Calculo, MedidaPosUsinagem, Roda, Trem } from '../trem/tipos';
import { erroDeMedida } from './Medicoes';

type Campo = 'diametro' | 'sh' | 'sd' | 'qr';
interface Linha {
  diametro: string;
  sh: string;
  sd: string;
  qr: string;
  rodaNova: boolean;
}

const CAMPOS: { campo: Campo; rotulo: string; obrigatorio: boolean }[] = [
  { campo: 'diametro', rotulo: 'Diâmetro', obrigatorio: true },
  { campo: 'sh', rotulo: 'Sh', obrigatorio: false },
  { campo: 'sd', rotulo: 'Sd', obrigatorio: false },
  { campo: 'qr', rotulo: 'Qr', obrigatorio: false },
];
const VAZIA: Linha = { diametro: '', sh: '', sd: '', qr: '', rodaNova: false };

const rodasDoCarro = (trem: Trem, carro: number) =>
  trem.carros.find((c) => c.numero === carro)!.truques.flatMap((t) => t.eixos.flatMap((e) => e.rodas));

function Formulario({ trem, calculo, onSalvo }: { trem: Trem; calculo: Calculo; onSalvo: () => void }) {
  const api = useApi();
  const perfil = calculo.escolha!.perfil;
  const previstos = new Map((calculo.previstos[perfil] ?? []).map((p) => [p.rodaId, p.depois]));
  const todas = trem.carros.flatMap((c) => rodasDoCarro(trem, c.numero));
  const [linhas, setLinhas] = useState<Record<string, Linha>>({});
  const [data, setData] = useState(fmtDia(hojeLocal()));
  const [carro, setCarro] = useState(1);
  const [conferir, setConferir] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string }>();

  const linha = (id: string) => linhas[id] ?? VAZIA;
  const erroCampo = (r: Roda, c: (typeof CAMPOS)[number]) => erroDeMedida(linha(r.id)[c.campo], c.obrigatorio);
  const temErro = (r: Roda) => CAMPOS.some((c) => erroCampo(r, c));
  const comErro = todas.filter(temErro);
  const dataIso = lerDia(data);
  const preenchidas = todas.filter((r) => linha(r.id).diametro.trim() !== '').length;

  const mudar = (id: string, parcial: Partial<Linha>) => {
    setMensagem(undefined);
    setLinhas((ls) => ({ ...ls, [id]: { ...(ls[id] ?? VAZIA), ...parcial } }));
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setConferir(true);
    if (comErro.length > 0 || !dataIso) {
      if (comErro[0]) setCarro(comErro[0].posicao.carro);
      setMensagem({ tipo: 'erro', texto: !dataIso ? 'Informe a data no formato dd/mm/aaaa.' : `Confira ${comErro.length} roda(s) marcada(s) em vermelho.` });
      return;
    }
    setSalvando(true);
    try {
      const num = (t: string) => (t.trim() === '' ? undefined : parseNum(t));
      const rodas: MedidaPosUsinagem[] = todas.map((r) => {
        const l = linha(r.id);
        return { rodaId: r.id, diametro: parseNum(l.diametro), sh: num(l.sh), sd: num(l.sd), qr: num(l.qr), rodaNova: l.rodaNova };
      });
      await api.registrarUsinagem(trem.id, dataIso, rodas);
      setLinhas({});
      setConferir(false);
      setMensagem({ tipo: 'ok', texto: `Usinagem de ${data} registrada com o Perfil ${perfil}.` });
      onSalvo();
    } catch (err) {
      setMensagem({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível registrar.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form className="form-colunas" onSubmit={salvar} noValidate>
      <p className="sub">
        Copie da ficha preenchida pelo operador as medidas depois da usinagem com o <strong>Perfil {perfil}</strong>. Marque “Roda
        nova” quando a roda foi trocada.
      </p>
      <div className="linha-acoes">
        <div className="campo campo-data">
          <label htmlFor="data-usinagem">Data da usinagem</label>
          <input
            id="data-usinagem"
            className="mono"
            value={data}
            onChange={(e) => setData(e.target.value)}
            aria-invalid={conferir && !dataIso}
            placeholder="dd/mm/aaaa"
          />
        </div>
        <p className="sub" data-testid="progresso">
          {preenchidas} de 32 rodas com diâmetro
        </p>
      </div>
      <nav className="abas abas-carro" aria-label="Carros">
        {trem.carros.map((c) => {
          const errosNoCarro = conferir && rodasDoCarro(trem, c.numero).some(temErro);
          return (
            <button
              key={c.numero}
              type="button"
              aria-current={c.numero === carro ? 'page' : undefined}
              className={errosNoCarro ? 'com-erro' : ''}
              onClick={() => setCarro(c.numero)}
            >
              Carro {c.numero}
              {errosNoCarro && <span className="sr-only"> (com erros)</span>}
            </button>
          );
        })}
      </nav>
      <div className="card tabela-card">
        <table className="tabela tabela-medicoes">
          <caption className="sr-only">Medidas depois da usinagem do Carro {carro}, em mm</caption>
          <thead>
            <tr>
              <th scope="col">Roda</th>
              <th scope="col">Antes</th>
              <th scope="col">Previsto</th>
              {CAMPOS.map((c) => (
                <th key={c.campo} scope="col">
                  {c.rotulo} (mm){c.obrigatorio ? ' *' : ''}
                </th>
              ))}
              <th scope="col">Roda nova</th>
            </tr>
          </thead>
          <tbody>
            {rodasDoCarro(trem, carro).map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td>
                <td className="mono sub">{fmt2(r.diametro)}</td>
                <td className="mono sub">{previstos.has(r.id) ? fmt2(previstos.get(r.id)!) : '—'}</td>
                {CAMPOS.map((c) => {
                  const erro = conferir ? erroCampo(r, c) : undefined;
                  return (
                    <td key={c.campo}>
                      <input
                        className="campo-tabela mono"
                        inputMode="decimal"
                        aria-label={`${c.rotulo} depois, roda ${r.id}`}
                        aria-invalid={!!erro}
                        title={erro}
                        value={linha(r.id)[c.campo]}
                        onChange={(e) => mudar(r.id, { [c.campo]: e.target.value })}
                      />
                      {erro && <span className="erro erro-celula">{erro}</span>}
                    </td>
                  );
                })}
                <td>
                  <input
                    type="checkbox"
                    className="check-tabela"
                    aria-label={`Roda ${r.id} é nova`}
                    checked={linha(r.id).rodaNova}
                    onChange={(e) => mudar(r.id, { rodaNova: e.target.checked })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">* Diâmetro obrigatório nas 32 rodas. O servidor confere os limites depois da usinagem (diferença no eixo até 0,30 mm).</p>
      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'aviso-ok' : 'aviso-erro'} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
          {mensagem.tipo === 'ok' && (
            <>
              {' '}
              <a className="link-forte" href={rotaTrem(trem.id, 'historico')}>
                Ver o histórico →
              </a>
            </>
          )}
        </p>
      )}
      <div className="acoes">
        <button type="submit" className="btn btn-primario-auto" disabled={salvando}>
          {salvando ? 'Registrando…' : 'Registrar usinagem'}
        </button>
      </div>
    </form>
  );
}

export function PosUsinagem({ tremId }: { tremId: string }) {
  const api = useApi();
  const [cargaTrem, recarregar] = useTrem(tremId);
  const [cargaCalculo] = useCarregar(() => api.ultimoCalculo(tremId), [api, tremId]);
  return (
    <Tela menu="trens">
      <Carregado carga={cargaTrem}>
        {(trem) => (
          <>
            <CabecalhoTrem trem={trem} ativa="usinagem" />
            <Carregado carga={cargaCalculo}>
              {(calculo) =>
                calculo?.escolha ? (
                  <Formulario trem={trem} calculo={calculo} onSalvo={recarregar} />
                ) : (
                  <p className="aviso-info" role="status">
                    Para registrar a usinagem, a coordenação precisa escolher o perfil antes.{' '}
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
