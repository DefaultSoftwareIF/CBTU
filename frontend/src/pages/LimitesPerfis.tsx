import { useState } from 'react';
import { Carregado } from '../components/Comuns';
import { Tela } from '../components/Layout';
import { useCarregar } from '../hooks/useCarregar';
import { useApi } from '../trem/api';
import { fmtDia } from '../trem/apresentacao';
import type { VersaoParametros } from '../trem/tipos';

function Editor({ inicial }: { inicial: VersaoParametros }) {
  const api = useApi();
  const [base, setBase] = useState(inicial);
  const [valores, setValores] = useState(() => inicial.limites.map((l) => l.valor));
  const [economicos, setEconomicos] = useState(() => inicial.perfis.map((p) => p.economico));
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string }>();

  const mudados =
    valores.filter((v, i) => v !== base.limites[i].valor).length + economicos.filter((e, i) => e !== base.perfis[i].economico).length;
  const vazio = valores.findIndex((v) => v.trim() === '');

  const descartar = () => {
    setValores(base.limites.map((l) => l.valor));
    setEconomicos(base.perfis.map((p) => p.economico));
    setAviso(undefined);
  };

  const salvar = async () => {
    if (vazio >= 0) {
      setAviso({ tipo: 'erro', texto: `Preencha “${base.limites[vazio].descricao}”. Se ainda não há valor, escreva “a definir”.` });
      return;
    }
    setSalvando(true);
    try {
      const nova = await api.salvarParametros({
        limites: base.limites.map((l, i) => ({ ...l, valor: valores[i].trim() })),
        perfis: base.perfis.map((p, i) => ({ ...p, economico: economicos[i] })),
      });
      setBase(nova);
      setValores(nova.limites.map((l) => l.valor));
      setEconomicos(nova.perfis.map((p) => p.economico));
      setAviso({ tipo: 'ok', texto: `Versão ${nova.numero} salva. Os próximos cálculos usam esses valores; os anteriores continuam com a versão da época.` });
    } catch (e) {
      setAviso({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <div className="linha-acoes">
        <div className="titulo-bloco">
          <h1>Limites e perfis</h1>
          <p>Valores usados no cálculo. Salvar cria uma nova versão; cálculos antigos continuam com a versão da época.</p>
        </div>
        <span className="sub" data-testid="versao-em-uso">
          Em uso: <strong>versão {base.numero}</strong>, de {fmtDia(base.criadaEm)}
        </span>
      </div>

      {mudados > 0 && (
        <p className="aviso-info" role="status">
          {mudados} alteração(ões) não salva(s). Os cálculos continuam usando a versão {base.numero} até salvar.
        </p>
      )}
      {aviso && (
        <p className={aviso.tipo === 'ok' ? 'aviso-ok' : 'aviso-erro'} role={aviso.tipo === 'ok' ? 'status' : 'alert'}>
          {aviso.texto}
        </p>
      )}

      <section className="card tabela-card">
        <h2 className="card-titulo">Limites do manual</h2>
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Limite</th>
              <th scope="col">Valor</th>
              <th scope="col">Nominal</th>
              <th scope="col">Fonte no manual</th>
            </tr>
          </thead>
          <tbody>
            {base.limites.map((l, i) => (
              <tr key={l.codigo} className={valores[i] !== l.valor ? 'linha-alterada' : ''}>
                <td>{l.descricao}</td>
                <td>
                  <input
                    className="campo-tabela mono"
                    aria-label={l.descricao}
                    value={valores[i]}
                    aria-invalid={valores[i].trim() === ''}
                    onChange={(e) => {
                      const nv = [...valores];
                      nv[i] = e.target.value;
                      setValores(nv);
                      setAviso(undefined);
                    }}
                  />
                </td>
                <td className="mono sub">{l.nominal ?? '—'}</td>
                <td className="sub">{l.fonte}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">“A definir” e “a confirmar” vêm do levantamento de requisitos (issue #33). O manual é a Rev. 3, ainda em rascunho.</p>
      </section>

      <section className="card">
        <h2 className="card-titulo">Perfis de usinagem</h2>
        <p className="sub">Os 4 perfis do manual (figuras A-6, A-7, D-27 e D-28). O cálculo compara os 4 e o trem recebe um só.</p>
        {base.perfis.some((p) => !p.geometriaCadastrada) && (
          <p className="aviso-info" role="note">
            <strong>Geometria pendente.</strong> O manual traz os perfis só como figuras, e ainda não foi definido como cadastrá-los
            (pontos, arquivo do Miniprof ou medidas principais; issue #33). Até lá, o resultado do cálculo não serve para usinar.
          </p>
        )}
        <div className="perfis-grade">
          {base.perfis.map((p, i) => (
            <div key={p.numero} className={`perfil-card ${economicos[i] !== p.economico ? 'linha-alterada' : ''}`}>
              <span className="perfil-nome">Perfil {p.numero}</span>
              <dl className="perfil-dados">
                <dt>Figura</dt>
                <dd>{p.figura ?? 'a confirmar'}</dd>
                <dt>Geometria</dt>
                <dd className={p.geometriaCadastrada ? '' : 'pendente'}>{p.geometriaCadastrada ? 'cadastrada' : 'pendente'}</dd>
              </dl>
              <label className="perfil-eco">
                <input
                  type="checkbox"
                  checked={economicos[i]}
                  onChange={(e) => {
                    const ne = [...economicos];
                    ne[i] = e.target.checked;
                    setEconomicos(ne);
                    setAviso(undefined);
                  }}
                />
                <span>
                  <strong>Perfil econômico</strong>
                  <span className="sub">Pode ser usado em rodas novas (915 mm). Regra de uso em aberto (#33).</span>
                </span>
              </label>
            </div>
          ))}
        </div>
      </section>

      <div className="acoes">
        <button type="button" className="btn btn-primario-auto" disabled={mudados === 0 || salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : `Salvar como versão ${base.numero + 1}`}
        </button>
        <button type="button" className="btn btn-secundario-auto" disabled={mudados === 0 || salvando} onClick={descartar}>
          Descartar alterações
        </button>
      </div>
    </>
  );
}

export function LimitesPerfis() {
  const api = useApi();
  const [carga] = useCarregar(() => api.lerParametros(), [api]);
  return (
    <Tela menu="limites">
      <Carregado carga={carga}>{(p) => <Editor inicial={p} />}</Carregado>
    </Tela>
  );
}
