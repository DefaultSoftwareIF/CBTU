import { useState, type FormEvent } from 'react';
import { CabecalhoTrem, Carregado, rotaTrem } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { parseNum } from '../format';
import { useTrem } from '../hooks/useTrem';
import { useApi } from '../trem/api';
import { fmt2, fmtDia, hojeLocal, lerDia, rotuloPosicao } from '../trem/apresentacao';
import type { MedicaoRoda, Roda, Trem } from '../trem/tipos';

type Campo = 'diametro' | 'sh' | 'sd' | 'qr';
type Linha = Record<Campo, string>;

const CAMPOS: { campo: Campo; rotulo: string; obrigatorio: boolean }[] = [
  { campo: 'diametro', rotulo: 'Diâmetro', obrigatorio: true },
  { campo: 'sh', rotulo: 'Sh', obrigatorio: false },
  { campo: 'sd', rotulo: 'Sd', obrigatorio: false },
  { campo: 'qr', rotulo: 'Qr', obrigatorio: false },
];

const VAZIA: Linha = { diametro: '', sh: '', sd: '', qr: '' };

/** Só confere o formato do número; se a medida está dentro dos limites, quem decide é o servidor. */
export function erroDeMedida(texto: string, obrigatorio: boolean): string | undefined {
  if (texto.trim() === '') return obrigatorio ? 'Obrigatório' : undefined;
  const n = parseNum(texto);
  if (Number.isNaN(n)) return 'Número inválido';
  if (n <= 0) return 'Deve ser maior que zero';
  if (n >= 10000 || Number(n.toFixed(3)) !== n) return 'Até 4 dígitos e 3 casas';
  return undefined;
}

const rodasDoCarro = (trem: Trem, carro: number) =>
  trem.carros.find((c) => c.numero === carro)!.truques.flatMap((t) => t.eixos.flatMap((e) => e.rodas));

function Formulario({ trem, onSalvo }: { trem: Trem; onSalvo: () => void }) {
  const api = useApi();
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
  const preenchidas = todas.filter((r) => linha(r.id).diametro.trim() !== '').length;
  const comErro = todas.filter(temErro);
  const dataIso = lerDia(data);

  const mudar = (id: string, campo: Campo, valor: string) => {
    setMensagem(undefined);
    setLinhas((ls) => ({ ...ls, [id]: { ...(ls[id] ?? VAZIA), [campo]: valor } }));
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setConferir(true);
    if (comErro.length > 0 || !dataIso) {
      const primeiro = comErro[0];
      if (primeiro) setCarro(primeiro.posicao.carro);
      setMensagem({ tipo: 'erro', texto: !dataIso ? 'Informe a data no formato dd/mm/aaaa.' : `Confira ${comErro.length} roda(s) marcada(s) em vermelho.` });
      return;
    }
    setSalvando(true);
    try {
      const num = (t: string) => (t.trim() === '' ? undefined : parseNum(t));
      const medicoes: MedicaoRoda[] = todas.map((r) => {
        const l = linha(r.id);
        return { rodaId: r.id, diametro: parseNum(l.diametro), sh: num(l.sh), sd: num(l.sd), qr: num(l.qr) };
      });
      await api.salvarMedicoes(trem.id, dataIso, medicoes);
      setLinhas({});
      setConferir(false);
      setMensagem({ tipo: 'ok', texto: `Medição de ${data} salva para as 32 rodas.` });
      onSalvo();
    } catch (err) {
      setMensagem({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form className="form-colunas" onSubmit={salvar} noValidate>
      <div className="linha-acoes">
        <div className="campo campo-data">
          <label htmlFor="data-medicao">Data da medição</label>
          <input
            id="data-medicao"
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
          <caption className="sr-only">Medidas do Carro {carro}, em mm</caption>
          <thead>
            <tr>
              <th scope="col">Roda</th>
              <th scope="col">Posição</th>
              <th scope="col">Anterior</th>
              {CAMPOS.map((c) => (
                <th key={c.campo} scope="col">
                  {c.rotulo} (mm){c.obrigatorio ? ' *' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rodasDoCarro(trem, carro).map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td>
                <td className="sub">{rotuloPosicao(r.posicao).replace(/^Carro \d+ · /, '')}</td>
                <td className="mono sub">{fmt2(r.diametro)}</td>
                {CAMPOS.map((c) => {
                  const erro = conferir ? erroCampo(r, c) : undefined;
                  return (
                    <td key={c.campo}>
                      <input
                        className="campo-tabela mono"
                        inputMode="decimal"
                        aria-label={`${c.rotulo} da roda ${r.id}`}
                        aria-invalid={!!erro}
                        title={erro}
                        value={linha(r.id)[c.campo]}
                        onChange={(e) => mudar(r.id, c.campo, e.target.value)}
                      />
                      {erro && <span className="erro erro-celula">{erro}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="nota">
        * Diâmetro obrigatório nas 32 rodas. Sh, Sd e Qr podem vir depois pelo arquivo do Miniprof. Aqui só se confere o formato; os
        limites são conferidos pelo servidor no cálculo.
      </p>

      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'aviso-ok' : 'aviso-erro'} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
          {mensagem.tipo === 'ok' && (
            <>
              {' '}
              <a className="link-forte" href={rotaTrem(trem.id, 'resultado')}>
                Calcular o perfil →
              </a>
            </>
          )}
        </p>
      )}
      <div className="acoes">
        <button type="submit" className="btn btn-primario-auto" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar medição'}
        </button>
      </div>
    </form>
  );
}

export function Medicoes({ tremId }: { tremId: string }) {
  const [carga, recarregar] = useTrem(tremId);
  return (
    <Tela menu="trens">
      <Carregado carga={carga}>
        {(trem) => (
          <>
            <CabecalhoTrem trem={trem} ativa="medicoes" />
            <Formulario trem={trem} onSalvo={recarregar} />
          </>
        )}
      </Carregado>
    </Tela>
  );
}
