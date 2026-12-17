// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { ApiTrem } from './trem/api';
import { criarApiSimulada } from './trem/apiSimulada';

// O service worker não existe no jsdom.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    offlineReady: [false, vi.fn()],
    needRefresh: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}));

const HOJE = '2026-12-14';
let api: ApiTrem;

function abrir(hash: string) {
  window.location.hash = hash;
  render(<App api={api} />);
  return userEvent.setup();
}

beforeEach(() => {
  api = criarApiSimulada({ hoje: () => HOJE });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${HOJE}T12:00:00Z`));
  // A fila offline consulta a API de sync ao abrir; aqui ela não tem nada a dizer.
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ rodas: [], usinagens: [], cursor: HOJE })));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Preenche o diâmetro das 32 rodas, carro a carro (fireEvent: 32 campos com userEvent deixariam o teste lento). */
async function preencherDiametros(user: ReturnType<typeof userEvent.setup>, rotulo = 'Diâmetro da roda') {
  for (let carro = 1; carro <= 4; carro++) {
    await user.click(screen.getByRole('button', { name: new RegExp(`^Carro ${carro}`) }));
    for (const campo of screen.getAllByLabelText(new RegExp(`^${rotulo}`))) {
      fireEvent.change(campo, { target: { value: '850,5' } });
    }
  }
}

describe('layout de desktop', () => {
  it.each([
    ['#/trens', 'Trens'],
    ['#/arquivos', 'Importar e exportar'],
    ['#/limites', 'Limites e perfis'],
  ])('em %s o menu vem antes do conteúdo e marca a tela atual', async (hash, rotulo) => {
    abrir(hash);
    const menu = await screen.findByRole('navigation', { name: 'Principal' });
    const conteudo = screen.getByRole('main');

    // Antes no HTML: quem navega pelo teclado chega ao menu sem passar pelo conteúdo inteiro.
    expect(menu.compareDocumentPosition(conteudo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const atual = within(menu).getByRole('link', { name: rotulo, current: 'page' });
    expect(atual.getAttribute('href')).toBe(hash);
    expect(within(menu).getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('sem rota, abre a lista de trens', async () => {
    abrir('');
    expect(await screen.findByRole('heading', { name: 'Trens', level: 1 })).toBeTruthy();
  });

  it('mostra o erro quando a API falha', async () => {
    api = { ...criarApiSimulada(), listarTrens: () => Promise.reject(new Error('Servidor fora do ar.')) };
    abrir('#/trens');
    expect((await screen.findByRole('alert')).textContent).toContain('Servidor fora do ar.');
  });
});

describe('lista de trens', () => {
  it('lista os trens, filtra por alerta e busca pelo nome', async () => {
    const user = abrir('#/trens');
    const tabela = await screen.findByRole('table');
    expect(within(tabela).getAllByRole('row')).toHaveLength(5); // cabeçalho + 4 trens

    await user.click(screen.getByRole('button', { name: 'Com alerta · 2' }));
    expect(within(tabela).getByRole('link', { name: 'Trem 01' })).toBeTruthy();
    expect(within(tabela).queryByRole('link', { name: 'Trem 02' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Todos · 4' }));
    await user.type(screen.getByLabelText('Buscar trem'), '04');
    expect(within(tabela).getAllByRole('link').map((l) => l.textContent)).toEqual(['Trem 04']);
  });

  it('o link leva à visão do trem', async () => {
    abrir('#/trens');
    const link = await screen.findByRole('link', { name: 'Trem 03' });
    expect(link.getAttribute('href')).toBe('#/trem/T03');
  });
});

describe('visão do trem', () => {
  it('mostra as 32 rodas e o detalhe da roda escolhida', async () => {
    const user = abrir('#/trem/T01');
    expect(await screen.findByRole('heading', { name: 'Trem 01' })).toBeTruthy();
    const rodas = screen.getAllByRole('button', { name: /^RD-/ });
    expect(rodas).toHaveLength(32);
    expect(screen.getByTestId('menor-diametro').textContent).toBe('829,60 mm');

    await user.click(screen.getByRole('button', { name: /^RD-2A1E,/ }));
    const detalhe = screen.getByRole('complementary', { name: 'Detalhe da roda' });
    expect(detalhe.textContent).toContain('RD-2A1E');
    expect(detalhe.textContent).toContain('Atenção');
    expect(within(detalhe).getByRole('link', { name: /Histórico desta roda/ }).getAttribute('href')).toBe('#/trem/T01/historico?roda=RD-2A1E');
  });

  it('marca a aba atual e destaca só as rodas com alerta', async () => {
    const user = abrir('#/trem/T01');
    const abas = await screen.findByRole('navigation', { name: 'Seções do trem' });
    expect(within(abas).getByRole('link', { current: 'page' }).textContent).toBe('Visão do trem');

    await user.click(screen.getByLabelText('Destacar só as rodas com alerta'));
    const apagadas = screen.getAllByRole('button', { name: /^RD-/ }).filter((b) => b.classList.contains('apagada'));
    expect(apagadas).toHaveLength(30); // só as 2 rodas em atenção continuam em destaque
  });
});

describe('medições', () => {
  it('não salva sem o diâmetro das 32 rodas e aponta o carro com erro', async () => {
    const salvar = vi.spyOn(api, 'salvarMedicoes');
    const user = abrir('#/trem/T01/medicoes');
    await user.click(await screen.findByRole('button', { name: 'Salvar medição' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Confira 32 roda(s)');
    expect(screen.getByLabelText('Diâmetro da roda RD-1A1E').getAttribute('aria-invalid')).toBe('true');
    expect(salvar).not.toHaveBeenCalled();
  });

  it('confere o formato do número', async () => {
    const user = abrir('#/trem/T01/medicoes');
    await screen.findByRole('button', { name: 'Salvar medição' });
    await preencherDiametros(user);
    await user.click(screen.getByRole('button', { name: /^Carro 1/ }));
    const sh = screen.getByLabelText('Sh da roda RD-1A1E');
    await user.type(sh, '30,1234');
    await user.click(screen.getByRole('button', { name: 'Salvar medição' }));
    expect(await screen.findByText('Até 4 dígitos e 3 casas')).toBeTruthy();
  });

  it('salva as 32 rodas com a data informada e atualiza o trem', async () => {
    const salvar = vi.spyOn(api, 'salvarMedicoes');
    const user = abrir('#/trem/T01/medicoes');
    await screen.findByRole('button', { name: 'Salvar medição' });
    await preencherDiametros(user);
    expect(screen.getByTestId('progresso').textContent).toBe('32 de 32 rodas com diâmetro');

    const data = screen.getByLabelText('Data da medição');
    await user.clear(data);
    await user.type(data, '10/12/2026');
    await user.click(screen.getByRole('button', { name: 'Salvar medição' }));

    expect((await screen.findByText(/salva para as 32 rodas/)).textContent).toContain('Medição de 10/12/2026 salva para as 32 rodas.');
    expect(salvar).toHaveBeenCalledTimes(1);
    const [tremId, dataIso, medicoes] = salvar.mock.calls[0];
    expect([tremId, dataIso, medicoes.length]).toEqual(['T01', '2026-12-10', 32]);
    expect(medicoes[0]).toEqual({ rodaId: 'RD-1A1E', diametro: 850.5, sh: undefined, sd: undefined, qr: undefined });
    await waitFor(() => expect(screen.getByText(/Última medição: 10\/12\/2026/)).toBeTruthy());
  });

  it('recusa data inexistente', async () => {
    const user = abrir('#/trem/T01/medicoes');
    await screen.findByRole('button', { name: 'Salvar medição' });
    await preencherDiametros(user);
    const data = screen.getByLabelText('Data da medição');
    await user.clear(data);
    await user.type(data, '31/02/2026');
    await user.click(screen.getByRole('button', { name: 'Salvar medição' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Informe a data no formato dd/mm/aaaa.');
  });
});

describe('resultado do cálculo e escolha do perfil', () => {
  it('calcula, mostra o ranking e registra a recomendação', async () => {
    const user = abrir('#/trem/T01/resultado');
    await user.click(await screen.findByRole('button', { name: 'Calcular perfil' }));

    expect((await screen.findByTestId('perfil-recomendado')).textContent).toBe('Perfil 1');
    const linhas = screen.getAllByRole('row').slice(1);
    expect(linhas.map((l) => (l as HTMLTableRowElement).cells[0].textContent)).toEqual(['Perfil 1', 'Perfil 2', 'Perfil 3', 'Perfil 4']);
    expect(screen.getByRole('radio', { name: 'Perfil 3' })).toHaveProperty('disabled', true);

    await user.click(screen.getByRole('button', { name: 'Confirmar Perfil 1' }));
    const escolha = await screen.findByTestId('escolha-registrada');
    expect(escolha.textContent).toContain('Perfil 1 escolhido em 14/12/2026');
    expect(within(escolha).getByRole('link').getAttribute('href')).toBe('#/trem/T01/ficha');
  });

  it('pede o motivo quando a escolha difere da recomendação', async () => {
    const escolher = vi.spyOn(api, 'escolherPerfil');
    const user = abrir('#/trem/T01/resultado');
    await user.click(await screen.findByRole('button', { name: 'Calcular perfil' }));
    await user.click(await screen.findByRole('radio', { name: 'Perfil 2' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar Perfil 2' }));
    expect(await screen.findByText('Explique por que não seguir a recomendação.')).toBeTruthy();
    expect(escolher).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Motivo da escolha (obrigatório)'), 'Torno com ferramenta do Perfil 2');
    await user.click(screen.getByRole('button', { name: 'Confirmar Perfil 2' }));
    expect((await screen.findByTestId('escolha-registrada')).textContent).toContain('Motivo: Torno com ferramenta do Perfil 2');
    expect(escolher).toHaveBeenCalledWith(expect.any(String), 2, 'Torno com ferramenta do Perfil 2');
  });

  it('mostra as rodas que bloqueiam um perfil', async () => {
    const user = abrir('#/trem/T03/resultado');
    await user.click(await screen.findByRole('button', { name: 'Calcular perfil' }));
    expect((await screen.findByTestId('perfil-recomendado')).textContent).toBe('Nenhum viável');
    await user.click(screen.getAllByRole('button', { name: /roda\(s\)/ })[0]);
    expect(screen.getByText('T03-1B2E', { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Confirmar/ })).toBeNull();
  });
});

describe('ficha, pós-usinagem e histórico', () => {
  async function escolherPerfil1() {
    const calculo = await api.calcular('T01');
    await api.escolherPerfil(calculo.id, 1);
  }

  it('ficha e pós-usinagem pedem a escolha do perfil antes', async () => {
    abrir('#/trem/T01/ficha');
    expect(await screen.findByText(/A ficha sai depois que a coordenação escolhe o perfil/)).toBeTruthy();
    cleanup();
    abrir('#/trem/T01/usinagem');
    expect(await screen.findByText(/a coordenação precisa escolher o perfil antes/)).toBeTruthy();
  });

  it('ficha mostra o perfil e o diâmetro previsto das 32 rodas e abre a impressão', async () => {
    await escolherPerfil1();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = abrir('#/trem/T01/ficha');

    const folha = await screen.findByRole('article', { name: 'Ficha de usinagem' });
    expect(within(folha).getByTestId('ficha-perfil').textContent).toBe('1');
    expect(within(folha).getAllByRole('table')).toHaveLength(4);
    const linhaRoda = within(folha).getByText('RD-1A1E').closest('tr') as HTMLTableRowElement;
    expect([...linhaRoda.cells].map((c) => c.textContent)).toEqual(['A1 E', 'RD-1A1E', '860,82', '857,42', '']);

    await user.click(screen.getByRole('button', { name: 'Imprimir a ficha' }));
    expect(imprimir).toHaveBeenCalled();
  });

  it('registra a usinagem e ela aparece no histórico do trem e da roda', async () => {
    await escolherPerfil1();
    const user = abrir('#/trem/T01/usinagem');
    await screen.findByRole('button', { name: 'Registrar usinagem' });
    await preencherDiametros(user, 'Diâmetro depois');
    await user.click(screen.getByRole('button', { name: /^Carro 1/ }));
    await user.click(screen.getByLabelText('Roda RD-1A1E é nova'));
    await user.click(screen.getByRole('button', { name: 'Registrar usinagem' }));
    expect(await screen.findByText(/Usinagem de 14\/12\/2026 registrada com o Perfil 1/)).toBeTruthy();
    cleanup();

    abrir('#/trem/T01/historico');
    const linhaTempo = await screen.findByRole('region', { name: 'Histórico do trem' });
    expect(linhaTempo.textContent).toContain('Usinagem com o Perfil 1');
    expect(linhaTempo.textContent).toContain('32 rodas registradas, 1 novas.');
    cleanup();

    abrir('#/trem/T01/historico?roda=RD-1A1E');
    const tabela = await screen.findByRole('table', { name: 'Histórico da roda RD-1A1E' });
    expect(within(tabela).getAllByRole('row')[1].textContent).toContain('Usinagem · Perfil 1');
    expect(within(tabela).getAllByRole('row')[1].textContent).toContain('850,50');
  });

  it('histórico troca de roda pelo seletor', async () => {
    const user = abrir('#/trem/T01/historico');
    await user.click(await screen.findByRole('button', { name: 'Uma roda' }));
    await user.selectOptions(screen.getByLabelText('Roda'), 'RD-4B2D');
    expect(await screen.findByRole('table', { name: 'Histórico da roda RD-4B2D' })).toBeTruthy();
  });
});

describe('limites e perfis', () => {
  it('avisa alterações não salvas, salva como nova versão e permite descartar', async () => {
    const user = abrir('#/limites');
    const campo = await screen.findByLabelText('Diferença no eixo, em serviço');
    expect((campo as HTMLInputElement).value).toBe('1,50');
    expect(screen.getByRole('button', { name: 'Salvar como versão 4' })).toHaveProperty('disabled', true);

    await user.clear(campo);
    await user.type(campo, '1,40');
    await user.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getByText(/2 alteração\(ões\) não salva\(s\)/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }));
    expect((campo as HTMLInputElement).value).toBe('1,50');

    await user.clear(campo);
    await user.type(campo, '1,40');
    await user.click(screen.getByRole('button', { name: 'Salvar como versão 4' }));
    expect((await screen.findByText(/Versão 4 salva/)).textContent).toContain('os anteriores continuam com a versão da época');
    expect(screen.getByTestId('versao-em-uso').textContent).toBe('Em uso: versão 4, de 14/12/2026');
    expect((await api.lerParametros()).limites.find((l) => l.codigo === 'DIF_EIXO_SERVICO')?.valor).toBe('1,40');
  });

  it('não salva limite em branco', async () => {
    const user = abrir('#/limites');
    await user.clear(await screen.findByLabelText('Diâmetro mínimo (descarte)'));
    await user.click(screen.getByRole('button', { name: 'Salvar como versão 4' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Preencha “Diâmetro mínimo (descarte)”');
  });

  it('explica a geometria pendente e o perfil econômico', async () => {
    abrir('#/limites');
    expect((await screen.findByRole('note')).textContent).toContain('Geometria pendente');
    expect(screen.getAllByText('Pode ser usado em rodas novas (915 mm). Regra de uso em aberto (#33).')).toHaveLength(4);
  });
});

describe('importar e exportar', () => {
  it('mostra a prévia, importa as linhas sem erro e informa o que ficou de fora', async () => {
    const user = abrir('#/arquivos');
    const arquivo = new File(['roda;diametro'], 'rodas.csv', { type: 'text/csv' });
    await user.upload(await screen.findByLabelText('Escolher arquivo', { selector: '#arquivo-planilha_rodas' }), arquivo);

    expect((await screen.findByText(/rodas.csv/)).closest('p')!.textContent).toContain('4 linha(s) lida(s), 1 com erro');
    await user.click(screen.getByRole('button', { name: 'Importar as 3 linhas sem erro' }));
    expect((await screen.findByText(/linha\(s\) importada\(s\)/)).textContent).toBe(
      '3 linha(s) importada(s). 1 com erro ficaram de fora; corrija no arquivo e envie de novo.',
    );
  });

  it('recusa formato não aceito', async () => {
    const user = userEvent.setup({ applyAccept: false });
    window.location.hash = '#/arquivos';
    render(<App api={api} />);
    await user.upload(await screen.findByLabelText('Escolher arquivo', { selector: '#arquivo-miniprof' }), new File(['x'], 'foto.png'));
    expect((await screen.findByRole('alert')).textContent).toContain('Formato não aceito');
  });

  it('exige as duas datas no intervalo e exporta um trem', async () => {
    const criarUrl = vi.fn(() => 'blob:teste');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: criarUrl, revokeObjectURL: vi.fn() }));
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = abrir('#/arquivos');

    await user.click(await screen.findByRole('radio', { name: 'Um trem' }));
    await user.selectOptions(screen.getByLabelText('Trem'), 'T04');
    await user.click(screen.getByRole('radio', { name: 'Intervalo de datas' }));
    expect(screen.getByTestId('resumo-exportacao').textContent).toContain('Falta o período');
    expect(screen.getByRole('button', { name: 'Exportar' })).toHaveProperty('disabled', true);

    await user.type(screen.getByLabelText('De'), '01/12/2026');
    await user.type(screen.getByLabelText('Até'), '14/12/2026');
    await user.click(screen.getByRole('radio', { name: 'CSV' }));
    expect(screen.getByTestId('resumo-exportacao').textContent).toBe('Vai no arquivo: Trem 04 · de 01/12/2026 até 14/12/2026 · CSV');

    await user.click(screen.getByRole('button', { name: 'Exportar' }));
    expect((await screen.findByText(/gerado/)).textContent).toBe('Arquivo rodatrack-trem-t04-2026-12-14-simulado.csv gerado.');
    expect(criarUrl).toHaveBeenCalledTimes(1);
    expect(clique).toHaveBeenCalledTimes(1);
  });
});
