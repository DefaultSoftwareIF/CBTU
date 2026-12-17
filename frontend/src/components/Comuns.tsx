import type { ReactNode } from 'react';
import type { Carga } from '../hooks/useCarregar';
import { fmtDia, type TipoSelo } from '../trem/apresentacao';
import type { TremResumo } from '../trem/tipos';
import { IconeImprimir } from './icons';

export function Selo({ tipo, children, testid }: { tipo: TipoSelo; children: ReactNode; testid?: string }) {
  return (
    <span className={`selo ${tipo}`} data-testid={testid}>
      {children}
    </span>
  );
}

/** Mostra "Carregando…" ou o erro; só chama `children` quando os dados chegaram. */
export function Carregado<T>({ carga, children }: { carga: Carga<T>; children: (dados: T) => ReactNode }) {
  if (carga.estado === 'carregando') return <p className="vazio" role="status">Carregando…</p>;
  if (carga.estado === 'erro')
    return (
      <p className="aviso-erro" role="alert">
        Não foi possível carregar: {carga.mensagem}
      </p>
    );
  return <>{children(carga.dados)}</>;
}

export type AbaTrem = 'visao' | 'medicoes' | 'resultado' | 'ficha' | 'usinagem' | 'historico';

const ABAS: { aba: AbaTrem; rotulo: string; caminho: string }[] = [
  { aba: 'visao', rotulo: 'Visão do trem', caminho: '' },
  { aba: 'medicoes', rotulo: 'Medições', caminho: '/medicoes' },
  { aba: 'resultado', rotulo: 'Resultado', caminho: '/resultado' },
  { aba: 'ficha', rotulo: 'Ficha', caminho: '/ficha' },
  { aba: 'usinagem', rotulo: 'Pós-usinagem', caminho: '/usinagem' },
  { aba: 'historico', rotulo: 'Histórico', caminho: '/historico' },
];

export const rotaTrem = (id: string, aba: AbaTrem = 'visao') =>
  `#/trem/${encodeURIComponent(id)}${ABAS.find((a) => a.aba === aba)!.caminho}`;

/** Nome do trem, resumo e abas das seções. Não sai na impressão. */
export function CabecalhoTrem({ trem, ativa }: { trem: TremResumo; ativa: AbaTrem }) {
  const resumo = [
    '32 rodas',
    trem.perfilEmUso ? `Perfil em uso: Perfil ${trem.perfilEmUso}` : 'Sem perfil em uso',
    trem.ultimaMedicao ? `Última medição: ${fmtDia(trem.ultimaMedicao)}` : 'Sem medição',
  ].join(' · ');
  return (
    <div className="cabecalho-trem nao-imprimir">
      <a className="link-voltar" href="#/trens">
        ← Trens
      </a>
      <div className="titulo-trem">
        <h1>{trem.nome}</h1>
        <span className="sub">{resumo}</span>
      </div>
      <nav className="abas" aria-label="Seções do trem">
        {ABAS.map((a) => (
          <a key={a.aba} href={rotaTrem(trem.id, a.aba)} aria-current={a.aba === ativa ? 'page' : undefined}>
            {a.rotulo}
          </a>
        ))}
      </nav>
    </div>
  );
}

/** Abre a janela de impressão do navegador; lá dá para escolher "Salvar como PDF". */
export function BotaoImprimir({ rotulo = 'Imprimir ou salvar em PDF' }: { rotulo?: string }) {
  return (
    <div className="barra-impressao nao-imprimir">
      <button type="button" className="btn btn-secundario-auto" onClick={() => window.print()}>
        <IconeImprimir />
        {rotulo}
      </button>
      <span className="nota">Para gerar o PDF, escolha “Salvar como PDF” em Destino. Menu e botões não saem no papel.</span>
    </div>
  );
}
