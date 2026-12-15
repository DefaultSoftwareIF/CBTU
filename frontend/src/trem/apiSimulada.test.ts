import { describe, expect, it } from 'vitest';
import { criarApiSimulada } from './apiSimulada';
import { fmt2, fmtDia, hojeLocal, lerDia, rotuloPosicao } from './apresentacao';

const api = () => criarApiSimulada({ hoje: () => '2026-12-14' });

describe('API simulada', () => {
  it('monta cada trem com 4 carros, 2 truques, 2 eixos e 32 rodas', async () => {
    const t = await api().buscarTrem('T01');
    const rodas = t.carros.flatMap((c) => c.truques.flatMap((tr) => tr.eixos.flatMap((e) => e.rodas)));
    expect(rodas).toHaveLength(32);
    expect(new Set(rodas.map((r) => r.id)).size).toBe(32);
    expect(t.rodasAtencao).toBe(2);
  });

  it('ordena viáveis por custo, depois os inviáveis com as rodas que bloqueiam', async () => {
    const c = await api().calcular('T01');
    expect(c.ranking.map((r) => [r.perfil, r.viavel])).toEqual([
      [1, true],
      [2, true],
      [3, false],
      [4, false],
    ]);
    expect(c.recomendado).toBe(1);
    expect(c.ranking[2].bloqueios.map((b) => b.rodaId)).toEqual(['RD-2A1E', 'RD-2A1D']);
    expect(Object.keys(c.previstos)).toEqual(['1', '2']);
  });

  it('não aceita escolher perfil inviável nem usinar sem escolha', async () => {
    const a = api();
    const c = await a.calcular('T01');
    await expect(a.escolherPerfil(c.id, 3)).rejects.toThrow('O Perfil 3 não é viável neste cálculo.');
    await expect(a.registrarUsinagem('T01', '2026-12-14', [])).rejects.toThrow('Escolha o perfil antes');
  });

  it('salvar parâmetros cria uma nova versão', async () => {
    const a = api();
    const p = await a.lerParametros();
    const nova = await a.salvarParametros({ limites: p.limites, perfis: p.perfis });
    expect([p.numero, nova.numero, nova.criadaEm]).toEqual([3, 4, '2026-12-14']);
  });

  it('exporta as rodas do trem em CSV', async () => {
    const arq = await api().exportar({ tremId: 'T02', formato: 'CSV' });
    const linhas = (await arq.conteudo.text()).split('\n');
    expect(arq.nome).toBe('rodatrack-trem-t02-2026-12-14-simulado.csv');
    expect(linhas).toHaveLength(33);
    expect(linhas[0]).toBe('trem;roda;carro;truque;eixo;lado;diametro');
  });
});

describe('apresentação', () => {
  it('formata e lê datas sem depender do fuso', () => {
    expect(fmtDia('2026-12-08')).toBe('08/12/2026');
    expect(lerDia('08/12/2026')).toBe('2026-12-08');
    expect(lerDia('31/02/2026')).toBeUndefined();
    expect(lerDia('2026-12-08')).toBeUndefined();
  });

  it('hoje é a data local, não a de UTC', () => {
    // 23h de 14/12 no horário local continua sendo dia 14.
    expect(hojeLocal(new Date(2026, 11, 14, 23, 30))).toBe('2026-12-14');
  });

  it('mostra medidas com 2 casas e a posição por extenso', () => {
    expect(fmt2(861.4)).toBe('861,40');
    expect(fmt2(1521)).toBe('1521,00');
    expect(rotuloPosicao({ carro: 2, truque: 'A', eixo: 1, lado: 'D' })).toBe('Carro 2 · Truque A · Eixo 1 · Direita');
  });
});
