import { ErroApi, type ApiTrem } from './api';
import { hojeLocal } from './apresentacao';
import type {
  Calculo,
  Carro,
  DiametroPrevisto,
  EventoTrem,
  Lado,
  MedicaoRoda,
  OpcoesExportacao,
  PreviaImportacao,
  RegistroRoda,
  Roda,
  SituacaoRoda,
  SituacaoTrem,
  Trem,
  TremResumo,
  Usinagem,
  VersaoParametros,
} from './tipos';

/*
 * API SIMULADA, só para as telas funcionarem enquanto o backend do trem não existe.
 * Tudo fica em memória e some ao recarregar a página.
 * Os números (diâmetros, remoção por perfil, faixa de atenção) são de EXEMPLO, iguais aos do protótipo:
 * não são a regra de cálculo, que fica no backend e ainda tem pontos em aberto na #33.
 */

const USUARIO = 'Coordenação (simulado)';
const DIAMETRO_MINIMO_EXEMPLO = 825;
const FAIXA_ATENCAO_EXEMPLO = 5;
/** Material removido por perfil, em mm de diâmetro. Exemplo do protótipo, não é dado do manual. */
const REMOCAO_EXEMPLO: Record<number, number> = { 1: 3.4, 2: 4.15, 3: 5.3, 4: 6.1 };
const CARROS = 4;
const TRUQUES = ['A', 'B'];
const EIXOS = 2;

const arred = (n: number) => Math.round(n * 100) / 100;

function situacaoExemplo(diametro: number): SituacaoRoda {
  if (diametro < DIAMETRO_MINIMO_EXEMPLO) return 'SUBSTITUIR';
  if (diametro <= DIAMETRO_MINIMO_EXEMPLO + FAIXA_ATENCAO_EXEMPLO) return 'ATENCAO';
  return 'OK';
}

interface RodaGuardada {
  id: string;
  carro: number;
  truque: string;
  eixo: number;
  lado: Lado;
  diametro: number;
  sh?: number;
  sd?: number;
  qr?: number;
}

interface TremGuardado {
  id: string;
  nome: string;
  situacao: SituacaoTrem;
  perfilEmUso?: number;
  ultimaMedicao?: string;
  rodas: RodaGuardada[];
}

/** 32 rodas de exemplo; `base` desloca os diâmetros de cada trem. */
function gerarRodas(prefixo: string, base: number[], especiais: Record<string, [number, number]> = {}): RodaGuardada[] {
  const rodas: RodaGuardada[] = [];
  for (let c = 1; c <= CARROS; c++) {
    TRUQUES.forEach((t, ti) => {
      for (let e = 1; e <= EIXOS; e++) {
        let dE = base[c - 1] - ti * 2.1 - e * 0.6;
        let dD = dE + ((c + e + ti) % 3) * 0.15;
        const chave = `${c}${t}${e}`;
        if (especiais[chave]) [dE, dD] = especiais[chave];
        const medidas = { sh: 30.4, sd: 29.85, qr: 9.6 };
        rodas.push({ id: `${prefixo}-${chave}E`, carro: c, truque: t, eixo: e, lado: 'E', diametro: arred(dE), ...medidas });
        rodas.push({ id: `${prefixo}-${chave}D`, carro: c, truque: t, eixo: e, lado: 'D', diametro: arred(dD), ...medidas });
      }
    });
  }
  return rodas;
}

function tremInicial(): TremGuardado[] {
  return [
    {
      id: 'T01',
      nome: 'Trem 01',
      situacao: 'PRONTO_PARA_CALCULO',
      perfilEmUso: 1,
      ultimaMedicao: '2026-12-08',
      rodas: gerarRodas('RD', [861.42, 846.1, 852.75, 858.3], { '2A1': [829.6, 829.8], '3B2': [833.1, 833.3] }),
    },
    {
      id: 'T02',
      nome: 'Trem 02',
      situacao: 'USINADO',
      perfilEmUso: 2,
      ultimaMedicao: '2026-11-27',
      rodas: gerarRodas('T02', [889.2, 884.6, 891.05, 886.4]),
    },
    {
      id: 'T03',
      nome: 'Trem 03',
      situacao: 'AGUARDANDO_MEDICAO',
      perfilEmUso: 1,
      ultimaMedicao: '2026-10-14',
      rodas: gerarRodas('T03', [842.3, 838.9, 836.2, 840.75], { '1B2': [824.6, 824.9] }),
    },
    {
      id: 'T04',
      nome: 'Trem 04',
      situacao: 'PERFIL_ESCOLHIDO',
      perfilEmUso: 3,
      ultimaMedicao: '2026-12-02',
      rodas: gerarRodas('T04', [902.5, 899.8, 905.1, 900.3]),
    },
  ];
}

function montarTrem(t: TremGuardado): Trem {
  const rodaVista = (r: RodaGuardada): Roda => ({
    id: r.id,
    posicao: { carro: r.carro, truque: r.truque, eixo: r.eixo, lado: r.lado },
    situacao: situacaoExemplo(r.diametro),
    diametro: r.diametro,
    sh: r.sh,
    sd: r.sd,
    qr: r.qr,
  });
  const carros: Carro[] = [];
  for (let c = 1; c <= CARROS; c++) {
    carros.push({
      numero: c,
      truques: TRUQUES.map((nome) => ({
        nome,
        eixos: Array.from({ length: EIXOS }, (_, i) => {
          const doEixo = t.rodas.filter((r) => r.carro === c && r.truque === nome && r.eixo === i + 1);
          const e = rodaVista(doEixo.find((r) => r.lado === 'E')!);
          const d = rodaVista(doEixo.find((r) => r.lado === 'D')!);
          return { numero: i + 1, diferenca: arred(Math.abs(e.diametro - d.diametro)), rodas: [e, d] as [Roda, Roda] };
        }),
      })),
    });
  }
  return { ...resumir(t), carros };
}

function resumir(t: TremGuardado): TremResumo {
  const situacoes = t.rodas.map((r) => situacaoExemplo(r.diametro));
  return {
    id: t.id,
    nome: t.nome,
    situacao: t.situacao,
    perfilEmUso: t.perfilEmUso,
    ultimaMedicao: t.ultimaMedicao,
    menorDiametro: Math.min(...t.rodas.map((r) => r.diametro)),
    rodasAtencao: situacoes.filter((s) => s === 'ATENCAO').length,
    rodasSubstituir: situacoes.filter((s) => s === 'SUBSTITUIR').length,
  };
}

function parametrosIniciais(): VersaoParametros {
  const l = (codigo: string, descricao: string, valor: string, nominal: string | undefined, fonte: string) => ({
    codigo,
    descricao,
    valor,
    nominal,
    fonte,
  });
  return {
    numero: 3,
    criadaEm: '2026-12-02',
    limites: [
      l('DIAMETRO_MINIMO', 'Diâmetro mínimo (descarte)', '825,00', undefined, 'A.1.3, D.6'),
      l('DIAMETRO_NOVA', 'Diâmetro da roda nova', '915,00 ± 0,50', '915,00', 'A.1.3'),
      l('ALERTA', 'Alerta: distância do mínimo', 'a definir', undefined, 'Proposta (#33)'),
      l('DIF_EIXO_SERVICO', 'Diferença no eixo, em serviço', '1,50', undefined, 'A.1.1, D.6'),
      l('DIF_EIXO_NOVA', 'Diferença no eixo, nova ou reperfilada', '0,30', undefined, 'D.6'),
      l('DIF_TRUQUE', 'Diferença no truque', '3,00 (0,50 se novo)', undefined, 'A.1.1'),
      l('DIF_VEICULO', 'Diferença no veículo', '10,00', undefined, 'A.1.1'),
      l('DIF_CARROS', 'Diferença entre carros vizinhos e no trem', 'a definir', undefined, 'FTT (#33)'),
      l('SH', 'Sh, altura do flange', '27,50 a 36,00', '26,50 (a confirmar)', 'Tabela D-1'),
      l('SD', 'Sd, espessura do flange', '25,00 a 33,00', '32,55', 'Tabela D-1'),
      l('QR', 'Qr, inclinação do flange', 'mínimo 6,50', '11,50', 'Tabela D-1'),
      l('FACES', 'Distância entre faces internas', '1521,00 ± 1,00', '1521,00', 'F.1'),
    ],
    perfis: [1, 2, 3, 4].map((numero) => ({ numero, economico: numero === 4, geometriaCadastrada: false })),
  };
}

const copia = <T>(v: T): T => structuredClone(v);

export interface OpcoesSimulacao {
  /** Data de hoje (aaaa-mm-dd); os testes fixam para não depender do relógio. */
  hoje?: () => string;
}

export function criarApiSimulada(opcoes: OpcoesSimulacao = {}): ApiTrem {
  const hoje = opcoes.hoje ?? (() => hojeLocal());
  const trens = tremInicial();
  const calculos = new Map<string, Calculo>();
  const eventos = new Map<string, EventoTrem[]>();
  const registros = new Map<string, RegistroRoda[]>();
  const previas = new Map<string, PreviaImportacao>();
  let parametros = parametrosIniciais();
  let sequencia = 0;
  const novoId = (p: string) => `${p}-${++sequencia}`;

  const acharTrem = (id: string) => {
    const t = trens.find((x) => x.id === id);
    if (!t) throw new ErroApi(`Trem ${id} não encontrado.`);
    return t;
  };
  const registrarEvento = (tremId: string, e: EventoTrem) => eventos.set(tremId, [e, ...(eventos.get(tremId) ?? [])]);
  const registrarRoda = (rodaId: string, r: RegistroRoda) => registros.set(rodaId, [r, ...(registros.get(rodaId) ?? [])]);

  // Uma medição anterior em cada roda, para o histórico não começar vazio.
  for (const t of trens) {
    for (const r of t.rodas) {
      registrarRoda(r.id, { data: t.ultimaMedicao ?? '2026-10-01', origem: 'MEDICAO', diametro: r.diametro, sh: r.sh, sd: r.sd, qr: r.qr });
    }
    registrarEvento(t.id, {
      data: t.ultimaMedicao ?? '2026-10-01',
      tipo: 'MEDICAO',
      titulo: 'Medição das 32 rodas',
      detalhe: 'Carga inicial (dados simulados).',
    });
  }

  return {
    async listarTrens() {
      return trens.map(resumir);
    },

    async buscarTrem(id) {
      return montarTrem(acharTrem(id));
    },

    async salvarMedicoes(tremId, data, medicoes: MedicaoRoda[]) {
      const t = acharTrem(tremId);
      for (const m of medicoes) {
        const r = t.rodas.find((x) => x.id === m.rodaId);
        if (!r) throw new ErroApi(`Roda ${m.rodaId} não pertence ao ${t.nome}.`);
        Object.assign(r, { diametro: m.diametro, sh: m.sh, sd: m.sd, qr: m.qr });
        registrarRoda(r.id, { data, origem: 'MEDICAO', diametro: m.diametro, sh: m.sh, sd: m.sd, qr: m.qr });
      }
      t.ultimaMedicao = data;
      t.situacao = 'PRONTO_PARA_CALCULO';
      registrarEvento(tremId, { data, tipo: 'MEDICAO', titulo: 'Medição das 32 rodas', detalhe: `Registrada por ${USUARIO}.` });
    },

    async calcular(tremId) {
      const t = acharTrem(tremId);
      const ranking = [1, 2, 3, 4].map((perfil) => {
        const bloqueios = t.rodas
          .filter((r) => r.diametro - REMOCAO_EXEMPLO[perfil] < DIAMETRO_MINIMO_EXEMPLO)
          .map((r) => ({ rodaId: r.id, motivo: `Ficaria com ${arred(r.diametro - REMOCAO_EXEMPLO[perfil])} mm, abaixo de 825 mm.` }));
        return {
          perfil,
          viavel: bloqueios.length === 0,
          custo: bloqueios.length === 0 ? arred(REMOCAO_EXEMPLO[perfil] * t.rodas.length) : undefined,
          menorDiametroDepois: arred(Math.min(...t.rodas.map((r) => r.diametro)) - REMOCAO_EXEMPLO[perfil]),
          bloqueios,
        };
      });
      ranking.sort((a, b) => Number(b.viavel) - Number(a.viavel) || (a.custo ?? 0) - (b.custo ?? 0) || a.perfil - b.perfil);
      const previstos: Record<number, DiametroPrevisto[]> = {};
      for (const p of ranking.filter((x) => x.viavel)) {
        previstos[p.perfil] = t.rodas.map((r) => ({ rodaId: r.id, antes: r.diametro, depois: arred(r.diametro - REMOCAO_EXEMPLO[p.perfil]) }));
      }
      const calculo: Calculo = {
        id: novoId('CALC'),
        tremId,
        calculadoEm: hoje(),
        versaoParametros: parametros.numero,
        versaoRegra: '0.1.0-simulado',
        recomendado: ranking.find((x) => x.viavel)?.perfil,
        ranking,
        previstos,
      };
      calculos.set(tremId, calculo);
      registrarEvento(tremId, {
        data: calculo.calculadoEm,
        tipo: 'CALCULO',
        titulo: 'Cálculo do perfil',
        detalhe: calculo.recomendado ? `Recomendado: Perfil ${calculo.recomendado}.` : 'Nenhum perfil viável.',
      });
      return copia(calculo);
    },

    async ultimoCalculo(tremId) {
      acharTrem(tremId);
      const c = calculos.get(tremId);
      return c && copia(c);
    },

    async escolherPerfil(calculoId, perfil, motivo) {
      const calculo = [...calculos.values()].find((c) => c.id === calculoId);
      if (!calculo) throw new ErroApi('Cálculo não encontrado. Calcule de novo.');
      if (!calculo.ranking.find((r) => r.perfil === perfil)?.viavel) throw new ErroApi(`O Perfil ${perfil} não é viável neste cálculo.`);
      calculo.escolha = { perfil, motivo, escolhidoEm: hoje(), escolhidoPor: USUARIO };
      const t = acharTrem(calculo.tremId);
      t.situacao = 'PERFIL_ESCOLHIDO';
      registrarEvento(t.id, {
        data: hoje(),
        tipo: 'ESCOLHA',
        titulo: `Perfil ${perfil} escolhido`,
        detalhe: motivo ? `Motivo: ${motivo}` : 'Seguiu a recomendação.',
      });
      return copia(calculo);
    },

    async registrarUsinagem(tremId, data, rodas) {
      const t = acharTrem(tremId);
      const escolha = calculos.get(tremId)?.escolha;
      if (!escolha) throw new ErroApi('Escolha o perfil antes de registrar a usinagem.');
      const usinagem: Usinagem = {
        id: novoId('USI'),
        tremId,
        data,
        perfil: escolha.perfil,
        registradaPor: USUARIO,
        rodas: rodas.map((m) => {
          const r = t.rodas.find((x) => x.id === m.rodaId);
          if (!r) throw new ErroApi(`Roda ${m.rodaId} não pertence ao ${t.nome}.`);
          return { ...m, diametroAntes: r.diametro };
        }),
      };
      for (const m of rodas) {
        const r = t.rodas.find((x) => x.id === m.rodaId)!;
        Object.assign(r, { diametro: m.diametro, sh: m.sh, sd: m.sd, qr: m.qr });
        registrarRoda(r.id, { data, origem: 'USINAGEM', perfil: escolha.perfil, diametro: m.diametro, sh: m.sh, sd: m.sd, qr: m.qr });
      }
      t.situacao = 'USINADO';
      t.perfilEmUso = escolha.perfil;
      const novas = rodas.filter((r) => r.rodaNova).length;
      registrarEvento(tremId, {
        data,
        tipo: 'USINAGEM',
        titulo: `Usinagem com o Perfil ${escolha.perfil}`,
        detalhe: novas ? `${rodas.length} rodas registradas, ${novas} novas.` : `${rodas.length} rodas registradas.`,
      });
      return copia(usinagem);
    },

    async historicoTrem(tremId) {
      acharTrem(tremId);
      return copia(eventos.get(tremId) ?? []);
    },

    async historicoRoda(rodaId) {
      return copia(registros.get(rodaId) ?? []);
    },

    async lerParametros() {
      return copia(parametros);
    },

    async salvarParametros(alteracao) {
      parametros = { numero: parametros.numero + 1, criadaEm: hoje(), limites: copia(alteracao.limites), perfis: copia(alteracao.perfis) };
      return copia(parametros);
    },

    async previaImportacao(tipo, arquivo) {
      if (!/\.(csv|xlsx|txt|xml)$/i.test(arquivo.name)) {
        throw new ErroApi('Formato não aceito. Envie CSV, XLSX, TXT ou XML.');
      }
      const previa: PreviaImportacao = {
        id: novoId('IMP'),
        tipo,
        nomeArquivo: arquivo.name,
        linhas: [
          { linha: 2, rodaId: 'RD-1A1E', descricao: 'Trem 01 · Carro 1 · Truque A · Eixo 1 · E · 860,22 mm' },
          { linha: 3, rodaId: 'RD-1A1D', descricao: 'Trem 01 · Carro 1 · Truque A · Eixo 1 · D · 860,37 mm' },
          { linha: 4, rodaId: 'RD-1A2E', descricao: 'Trem 01 · Carro 1 · Truque A · Eixo 2 · E · 859,62 mm' },
          { linha: 5, rodaId: 'RD-9Z9E', descricao: 'Trem 01 · posição desconhecida', erro: 'Posição fora do trem (Carro 9).' },
        ],
      };
      previas.set(previa.id, previa);
      return copia(previa);
    },

    async confirmarImportacao(previaId) {
      const previa = previas.get(previaId);
      if (!previa) throw new ErroApi('Prévia expirada. Envie o arquivo de novo.');
      previas.delete(previaId);
      const ignoradas = previa.linhas.filter((l) => l.erro).length;
      return { importadas: previa.linhas.length - ignoradas, ignoradas };
    },

    async exportar(o: OpcoesExportacao) {
      const escolhidos = o.tremId ? [acharTrem(o.tremId)] : trens;
      const linhas = ['trem;roda;carro;truque;eixo;lado;diametro'];
      for (const t of escolhidos) {
        for (const r of t.rodas) {
          linhas.push([t.nome, r.id, r.carro, r.truque, r.eixo, r.lado, String(r.diametro).replace('.', ',')].join(';'));
        }
      }
      const escopo = o.tremId ? `trem-${o.tremId.toLowerCase()}` : 'todos-os-trens';
      // A simulação só sabe gerar CSV; o XLSX virá do backend.
      return { nome: `rodatrack-${escopo}-${hoje()}-simulado.csv`, conteudo: new Blob([linhas.join('\n')], { type: 'text/csv' }) };
    },
  };
}
