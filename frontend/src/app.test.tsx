// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen, within } from '@testing-library/react';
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


describe('layout de desktop', () => {
  it.each([
    ['#/trens', 'Trens'],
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
