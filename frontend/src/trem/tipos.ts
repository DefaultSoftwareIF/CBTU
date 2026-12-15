/**
 * Contrato entre as telas e a API do trem (proposta, segue docs/modelo-dominio.md).
 * O cálculo, a conferência dos limites e a situação de cada roda são responsabilidade do backend:
 * o front só mostra o que a API devolve.
 * Medidas em mm. Datas em ISO-8601 (data simples: "2026-12-08").
 */

/** Situação que o backend atribui a cada roda a partir dos limites em vigor. */
export type SituacaoRoda = 'OK' | 'ATENCAO' | 'SUBSTITUIR';

export type SituacaoTrem = 'AGUARDANDO_MEDICAO' | 'PRONTO_PARA_CALCULO' | 'PERFIL_ESCOLHIDO' | 'USINADO';

export type Lado = 'E' | 'D';

export interface PosicaoRoda {
  carro: number;
  truque: string;
  eixo: number;
  lado: Lado;
}

export interface MedidasRoda {
  diametro: number;
  /** Altura do flange. */
  sh?: number;
  /** Espessura do flange. */
  sd?: number;
  /** Inclinação do flange. */
  qr?: number;
}

export interface Roda extends MedidasRoda {
  id: string;
  posicao: PosicaoRoda;
  situacao: SituacaoRoda;
}

export interface Eixo {
  numero: number;
  /** Diferença de diâmetro entre as duas rodas, calculada pelo backend. */
  diferenca: number;
  rodas: [Roda, Roda];
}

export interface Truque {
  nome: string;
  eixos: Eixo[];
}

export interface Carro {
  numero: number;
  truques: Truque[];
}

export interface TremResumo {
  id: string;
  nome: string;
  situacao: SituacaoTrem;
  perfilEmUso?: number;
  menorDiametro: number;
  rodasAtencao: number;
  rodasSubstituir: number;
  ultimaMedicao?: string;
}

export interface Trem extends TremResumo {
  carros: Carro[];
}

/** Medidas novas de uma roda, enviadas pela tela de medições. */
export interface MedicaoRoda extends MedidasRoda {
  rodaId: string;
}

export interface Bloqueio {
  rodaId: string;
  motivo: string;
}

export interface ResultadoPerfil {
  perfil: number;
  viavel: boolean;
  /** Custo segundo a métrica do backend (em aberto na #33). */
  custo?: number;
  menorDiametroDepois: number;
  bloqueios: Bloqueio[];
}

export interface DiametroPrevisto {
  rodaId: string;
  antes: number;
  depois: number;
}

export interface Calculo {
  id: string;
  tremId: string;
  calculadoEm: string;
  versaoParametros: number;
  versaoRegra: string;
  recomendado?: number;
  ranking: ResultadoPerfil[];
  /** Diâmetro previsto de cada roda para cada perfil viável, para a ficha. */
  previstos: Record<number, DiametroPrevisto[]>;
  escolha?: EscolhaPerfil;
}

export interface EscolhaPerfil {
  perfil: number;
  motivo?: string;
  escolhidoEm: string;
  escolhidoPor: string;
}

export interface MedidaPosUsinagem extends MedidasRoda {
  rodaId: string;
  rodaNova: boolean;
}

export interface Usinagem {
  id: string;
  tremId: string;
  data: string;
  perfil: number;
  registradaPor: string;
  rodas: (MedidaPosUsinagem & { diametroAntes: number })[];
}

/** Uma linha do histórico do trem. */
export interface EventoTrem {
  data: string;
  tipo: 'MEDICAO' | 'CALCULO' | 'ESCOLHA' | 'USINAGEM';
  titulo: string;
  detalhe: string;
}

/** Uma linha do histórico de uma roda. */
export interface RegistroRoda extends MedidasRoda {
  data: string;
  origem: 'MEDICAO' | 'USINAGEM';
  perfil?: number;
}

export interface Limite {
  codigo: string;
  descricao: string;
  /** Texto livre, porque alguns limites são faixas ("27,50 a 36,00") ou ainda estão "a definir". */
  valor: string;
  nominal?: string;
  fonte: string;
}

export interface PerfilUsinagem {
  numero: number;
  economico: boolean;
  /** Figura do manual; ausente enquanto não confirmada. */
  figura?: string;
  /** Falso enquanto a geometria não estiver cadastrada (formato em aberto na #33). */
  geometriaCadastrada: boolean;
}

export interface VersaoParametros {
  numero: number;
  criadaEm: string;
  limites: Limite[];
  perfis: PerfilUsinagem[];
}

export type TipoImportacao = 'PLANILHA_RODAS' | 'MINIPROF';

export interface LinhaConferencia {
  linha: number;
  rodaId: string;
  descricao: string;
  erro?: string;
}

/** Prévia de um arquivo importado: nada é gravado antes de confirmar. */
export interface PreviaImportacao {
  id: string;
  tipo: TipoImportacao;
  nomeArquivo: string;
  linhas: LinhaConferencia[];
}

export interface ResultadoImportacao {
  importadas: number;
  ignoradas: number;
}

export interface OpcoesExportacao {
  /** Ausente = todos os trens. */
  tremId?: string;
  /** Ausentes = todo o histórico. Datas simples (aaaa-mm-dd). */
  de?: string;
  ate?: string;
  formato: 'XLSX' | 'CSV';
}

export interface ArquivoExportado {
  nome: string;
  conteudo: Blob;
}
