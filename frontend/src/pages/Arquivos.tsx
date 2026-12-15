import { useState, type ChangeEvent } from 'react';
import { Carregado } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { useApi } from '../trem/api';
import { lerDia } from '../trem/apresentacao';
import type { OpcoesExportacao, PreviaImportacao, TipoImportacao, TremResumo } from '../trem/tipos';

type Mensagem = { tipo: 'ok' | 'erro'; texto: string };

function CartaoImportacao({ tipo, titulo, descricao }: { tipo: TipoImportacao; titulo: string; descricao: string }) {
  const api = useApi();
  const [previa, setPrevia] = useState<PreviaImportacao>();
  const [mensagem, setMensagem] = useState<Mensagem>();
  const [ocupado, setOcupado] = useState(false);
  const id = `arquivo-${tipo.toLowerCase()}`;

  const escolher = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    setOcupado(true);
    setMensagem(undefined);
    try {
      setPrevia(await api.previaImportacao(tipo, arquivo));
    } catch (err) {
      setPrevia(undefined);
      setMensagem({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível ler o arquivo.' });
    } finally {
      setOcupado(false);
    }
  };

  const confirmar = async () => {
    if (!previa) return;
    setOcupado(true);
    try {
      const r = await api.confirmarImportacao(previa.id);
      setPrevia(undefined);
      setMensagem({
        tipo: 'ok',
        texto: `${r.importadas} linha(s) importada(s).${r.ignoradas ? ` ${r.ignoradas} com erro ficaram de fora; corrija no arquivo e envie de novo.` : ''}`,
      });
    } catch (err) {
      setMensagem({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível importar.' });
    } finally {
      setOcupado(false);
    }
  };

  const erros = previa?.linhas.filter((l) => l.erro).length ?? 0;
  return (
    <section className="card">
      <h2 className="card-titulo">{titulo}</h2>
      <p className="sub">{descricao}</p>
      <div>
        {/* O input fica antes do rótulo para o contorno de foco do teclado aparecer no botão visível. */}
        <input id={id} type="file" className="sr-only" accept=".csv,.xlsx,.txt,.xml" disabled={ocupado} onChange={escolher} />
        <label htmlFor={id} className="btn btn-secundario-auto botao-arquivo">
          Escolher arquivo
        </label>
      </div>
      {previa && (
        <div className="conferencia">
          <p role="status">
            <span className="mono">{previa.nomeArquivo}</span>: {previa.linhas.length} linha(s) lida(s)
            {erros > 0 && `, ${erros} com erro`}. Confira antes de importar; nada foi gravado ainda.
          </p>
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Linha</th>
                <th scope="col">Roda</th>
                <th scope="col">Conteúdo</th>
              </tr>
            </thead>
            <tbody>
              {previa.linhas.map((l) => (
                <tr key={l.linha} className={l.erro ? 'linha-erro' : ''}>
                  <td className="mono">{l.linha}</td>
                  <td className="mono">{l.rodaId}</td>
                  <td>{l.erro ? <span className="erro">{l.erro}</span> : l.descricao}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="acoes">
            <button type="button" className="btn btn-primario-auto" disabled={ocupado} onClick={confirmar}>
              {erros > 0 ? `Importar as ${previa.linhas.length - erros} linhas sem erro` : 'Importar'}
            </button>
            <button type="button" className="btn btn-secundario-auto" disabled={ocupado} onClick={() => setPrevia(undefined)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'aviso-ok' : 'aviso-erro'} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
        </p>
      )}
    </section>
  );
}

/** Baixa o arquivo pelo navegador. */
function baixar(nome: string, conteudo: Blob) {
  const url = URL.createObjectURL(conteudo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function CartaoExportacao({ trens }: { trens: TremResumo[] }) {
  const api = useApi();
  const [escopo, setEscopo] = useState<'todos' | 'um'>('todos');
  const [tremId, setTremId] = useState(trens[0]?.id ?? '');
  const [periodo, setPeriodo] = useState<'tudo' | 'intervalo'>('tudo');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [formato, setFormato] = useState<OpcoesExportacao['formato']>('XLSX');
  const [mensagem, setMensagem] = useState<Mensagem>();
  const [ocupado, setOcupado] = useState(false);

  const deIso = lerDia(de);
  const ateIso = lerDia(ate);
  let erroPeriodo: string | undefined;
  if (periodo === 'intervalo') {
    if (!deIso || !ateIso) erroPeriodo = 'Informe as duas datas no formato dd/mm/aaaa.';
    else if (deIso > ateIso) erroPeriodo = 'A data inicial é depois da final.';
  }

  const nomeTrem = trens.find((t) => t.id === tremId)?.nome ?? '';
  const resumo = [
    escopo === 'todos' ? `${trens.length} trens` : nomeTrem,
    periodo === 'tudo' ? 'todo o histórico' : `de ${de} até ${ate}`,
    formato,
  ].join(' · ');

  const exportar = async () => {
    if (erroPeriodo) return;
    setOcupado(true);
    setMensagem(undefined);
    try {
      const arquivo = await api.exportar({
        tremId: escopo === 'um' ? tremId : undefined,
        de: periodo === 'intervalo' ? deIso : undefined,
        ate: periodo === 'intervalo' ? ateIso : undefined,
        formato,
      });
      baixar(arquivo.nome, arquivo.conteudo);
      setMensagem({ tipo: 'ok', texto: `Arquivo ${arquivo.nome} gerado.` });
    } catch (err) {
      setMensagem({ tipo: 'erro', texto: err instanceof Error ? err.message : 'Não foi possível exportar.' });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="card">
      <h2 className="card-titulo">Exportar dados</h2>
      <p className="sub">Rodas, medições, cálculos e usinagens, para análise em planilha ou para levar a outro computador.</p>
      <fieldset className="opcoes">
        <legend>Trens</legend>
        <label className="radio">
          <input type="radio" name="escopo" checked={escopo === 'todos'} onChange={() => setEscopo('todos')} />
          Todos os trens
        </label>
        <label className="radio">
          <input type="radio" name="escopo" checked={escopo === 'um'} onChange={() => setEscopo('um')} />
          Um trem
        </label>
        {escopo === 'um' && (
          <div className="campo campo-select">
            <label htmlFor="trem-exportar">Trem</label>
            <select id="trem-exportar" value={tremId} onChange={(e) => setTremId(e.target.value)}>
              {trens.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>
        )}
      </fieldset>
      <fieldset className="opcoes">
        <legend>Período</legend>
        <label className="radio">
          <input type="radio" name="periodo" checked={periodo === 'tudo'} onChange={() => setPeriodo('tudo')} />
          Todo o histórico
        </label>
        <label className="radio">
          <input type="radio" name="periodo" checked={periodo === 'intervalo'} onChange={() => setPeriodo('intervalo')} />
          Intervalo de datas
        </label>
        {periodo === 'intervalo' && (
          <div className="grade-2">
            <div className="campo">
              <label htmlFor="exp-de">De</label>
              <input id="exp-de" className="mono" placeholder="dd/mm/aaaa" value={de} onChange={(e) => setDe(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="exp-ate">Até</label>
              <input id="exp-ate" className="mono" placeholder="dd/mm/aaaa" value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
          </div>
        )}
      </fieldset>
      <fieldset className="opcoes">
        <legend>Formato</legend>
        <label className="radio">
          <input type="radio" name="formato" checked={formato === 'XLSX'} onChange={() => setFormato('XLSX')} />
          XLSX (Excel)
        </label>
        <label className="radio">
          <input type="radio" name="formato" checked={formato === 'CSV'} onChange={() => setFormato('CSV')} />
          CSV
        </label>
      </fieldset>
      <p className="sub" data-testid="resumo-exportacao">
        {erroPeriodo ? (
          <span className="erro">Falta o período: {erroPeriodo}</span>
        ) : (
          <>
            Vai no arquivo: <strong>{resumo}</strong>
          </>
        )}
      </p>
      <div className="acoes">
        <button type="button" className="btn btn-primario-auto" disabled={!!erroPeriodo || ocupado} onClick={exportar}>
          {ocupado ? 'Gerando…' : 'Exportar'}
        </button>
      </div>
      {mensagem && (
        <p className={mensagem.tipo === 'ok' ? 'aviso-ok' : 'aviso-erro'} role={mensagem.tipo === 'ok' ? 'status' : 'alert'}>
          {mensagem.texto}
        </p>
      )}
    </section>
  );
}

export function Arquivos() {
  const api = useApi();
  const [carga] = useCarregar(() => api.listarTrens(), [api]);
  return (
    <Tela menu="arquivos">
      <div className="titulo-bloco">
        <h1>Importar e exportar</h1>
        <p>Carga inicial, medições do Miniprof e troca de dados por arquivo. Nada é gravado antes da conferência.</p>
      </div>
      <div className="grade-2 grade-cartoes">
        <CartaoImportacao
          tipo="PLANILHA_RODAS"
          titulo="Planilha de rodas e FTT"
          descricao="Cria os trens com a posição e o diâmetro de cada roda. Usado na carga inicial."
        />
        <CartaoImportacao
          tipo="MINIPROF"
          titulo="Arquivo do Miniprof"
          descricao="Preenche Sh, Sd, Qr e o perfil medido das rodas de um trem. Formato do arquivo a confirmar."
        />
      </div>
      <Carregado carga={carga}>{(trens) => <CartaoExportacao trens={trens} />}</Carregado>
    </Tela>
  );
}
