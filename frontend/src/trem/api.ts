import { createContext, useContext } from 'react';
import type {
  ArquivoExportado,
  Calculo,
  EventoTrem,
  MedicaoRoda,
  MedidaPosUsinagem,
  OpcoesExportacao,
  PreviaImportacao,
  RegistroRoda,
  ResultadoImportacao,
  TipoImportacao,
  Trem,
  TremResumo,
  Usinagem,
  VersaoParametros,
} from './tipos';

/**
 * O que as telas precisam do backend. Hoje há só a implementação simulada (apiSimulada.ts);
 * quando os endpoints existirem, uma implementação com fetch entra no lugar sem mudar as telas.
 */
export interface ApiTrem {
  listarTrens(): Promise<TremResumo[]>;
  buscarTrem(id: string): Promise<Trem>;
  salvarMedicoes(tremId: string, data: string, medicoes: MedicaoRoda[]): Promise<void>;
  /** Pede ao backend o cálculo do perfil com as últimas medições. */
  calcular(tremId: string): Promise<Calculo>;
  /** Último cálculo do trem, se houver. */
  ultimoCalculo(tremId: string): Promise<Calculo | undefined>;
  escolherPerfil(calculoId: string, perfil: number, motivo?: string): Promise<Calculo>;
  registrarUsinagem(tremId: string, data: string, rodas: MedidaPosUsinagem[]): Promise<Usinagem>;
  historicoTrem(tremId: string): Promise<EventoTrem[]>;
  historicoRoda(rodaId: string): Promise<RegistroRoda[]>;
  lerParametros(): Promise<VersaoParametros>;
  /** Cria uma nova versão; cálculos antigos continuam com a versão da época. */
  salvarParametros(alteracao: Pick<VersaoParametros, 'limites' | 'perfis'>): Promise<VersaoParametros>;
  previaImportacao(tipo: TipoImportacao, arquivo: File): Promise<PreviaImportacao>;
  confirmarImportacao(previaId: string): Promise<ResultadoImportacao>;
  exportar(opcoes: OpcoesExportacao): Promise<ArquivoExportado>;
}

/** Erro com mensagem pronta para mostrar ao usuário. */
export class ErroApi extends Error {}

export const ApiContexto = createContext<ApiTrem | null>(null);

export function useApi(): ApiTrem {
  const api = useContext(ApiContexto);
  if (!api) throw new Error('ApiContexto sem provedor');
  return api;
}
