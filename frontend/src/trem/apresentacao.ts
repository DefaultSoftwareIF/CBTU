import type { PosicaoRoda, SituacaoRoda, SituacaoTrem } from './tipos';

export type TipoSelo = 'ok' | 'atencao' | 'erro' | 'neutro' | 'info';

/** Diâmetro e demais medidas com 2 casas, como na FTT: 861.4 => "861,40". */
export function fmt2(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
}

export const fmtMm2 = (n: number) => `${fmt2(n)} mm`;

/** "2026-12-08" => "08/12/2026", sem passar por Date (evita trocar o dia pelo fuso). */
export function fmtDia(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** "08/12/2026" => "2026-12-08"; undefined se a data não existe. */
export function lerDia(texto: string): string | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!m) return undefined;
  const [, d, mes, a] = m;
  const data = new Date(Date.UTC(Number(a), Number(mes) - 1, Number(d)));
  if (data.getUTCDate() !== Number(d) || data.getUTCMonth() !== Number(mes) - 1) return undefined;
  return `${a}-${mes}-${d}`;
}

export function rotuloPosicao(p: PosicaoRoda): string {
  return `Carro ${p.carro} · Truque ${p.truque} · Eixo ${p.eixo} · ${p.lado === 'E' ? 'Esquerda' : 'Direita'}`;
}

export const ROTULO_SITUACAO_RODA: Record<SituacaoRoda, string> = {
  OK: 'OK',
  ATENCAO: 'Atenção',
  SUBSTITUIR: 'Substituir',
};

export const CLASSE_SITUACAO_RODA: Record<SituacaoRoda, TipoSelo> = {
  OK: 'ok',
  ATENCAO: 'atencao',
  SUBSTITUIR: 'erro',
};

export const ROTULO_SITUACAO_TREM: Record<SituacaoTrem, string> = {
  AGUARDANDO_MEDICAO: 'Aguardando medição',
  PRONTO_PARA_CALCULO: 'Pronto para cálculo',
  PERFIL_ESCOLHIDO: 'Perfil escolhido',
  USINADO: 'Usinado',
};

export const CLASSE_SITUACAO_TREM: Record<SituacaoTrem, TipoSelo> = {
  AGUARDANDO_MEDICAO: 'neutro',
  PRONTO_PARA_CALCULO: 'atencao',
  PERFIL_ESCOLHIDO: 'info',
  USINADO: 'ok',
};

/** Data de hoje no fuso do computador (aaaa-mm-dd). toISOString usaria UTC e viraria o dia às 21h em Recife. */
export function hojeLocal(agora = new Date()): string {
  const d2 = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${d2(agora.getMonth() + 1)}-${d2(agora.getDate())}`;
}
