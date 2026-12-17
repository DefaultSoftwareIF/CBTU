// @vitest-environment jsdom
// Fila de envio offline (Dexie + /api/sync). Fica como está até a decisão da issue #35.
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { db } from './db';
import { sincronizar } from './services/sync';
import { registrarUsinagem } from './services/usinagens';
import { CONFIG_INICIAL } from './domain/calculo';

// O service worker não existe no jsdom.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    offlineReady: [false, vi.fn()],
    needRefresh: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}));

const MEDIDAS = { diametro: 840, aro: 135, frisoEspessura: 28, frisoAltura: 30, anguloEixo: 1.2 };

function definirOnline(valor: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { value: valor, configurable: true });
  window.dispatchEvent(new Event(valor ? 'online' : 'offline'));
}

/** Servidor falso: aceita tudo que receber e não tem novidades para baixar. */
function simularServidor() {
  const fetchFalso = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const corpo = JSON.parse(init.body as string) as { rodas: { id: string }[]; usinagens: { id: string }[] };
      return Response.json({
        rodasAceitas: corpo.rodas.map((r) => r.id),
        rodasIgnoradas: [],
        usinagensAceitas: corpo.usinagens.map((u) => u.id),
        usinagensIgnoradas: [],
      });
    }
    return Response.json({ rodas: [], usinagens: [], cursor: '2026-10-26T20:00:00.000Z' });
  });
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

beforeEach(async () => {
  window.location.hash = '';
  await db.delete();
  await db.open();
  definirOnline(true);
  simularServidor();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe('registro recusado pela API', () => {
  const perfil = CONFIG_INICIAL.perfis[0];

  /** Recusa com 400 qualquer lote que contenha a roda indicada, como o Bean Validation faz com o lote inteiro. */
  function servidorQueRecusa(rodaId: string | null, status = 400) {
    const fetchFalso = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return Response.json({ rodas: [], usinagens: [], cursor: '2026-10-26T20:00:00.000Z' });
      const corpo = JSON.parse(init.body as string) as { rodas: { id: string }[]; usinagens: { id: string; rodaId: string }[] };
      if (rodaId && (corpo.rodas.some((r) => r.id === rodaId) || corpo.usinagens.some((u) => u.rodaId === rodaId))) {
        return new Response(null, { status });
      }
      return Response.json({
        rodasAceitas: corpo.rodas.map((r) => r.id),
        rodasIgnoradas: [],
        usinagensAceitas: corpo.usinagens.map((u) => u.id),
        usinagensIgnoradas: [],
      });
    });
    vi.stubGlobal('fetch', fetchFalso);
    return fetchFalso;
  }

  async function registrarOffline(...ids: string[]) {
    definirOnline(false);
    for (const id of ids) await registrarUsinagem(id, MEDIDAS, perfil, 1.8);
    definirOnline(true);
  }

  const statusRodas = async () =>
    Object.fromEntries((await db.rodas.toArray()).map((r) => [r.id, r.syncStatus]));

  it('isola o registro recusado e envia os outros do mesmo lote', async () => {
    await registrarOffline('RD-1', 'RD-RUIM', 'RD-3', 'RD-4');
    servidorQueRecusa('RD-RUIM');

    await sincronizar();

    expect(await statusRodas()).toEqual({
      'RD-1': 'sincronizado',
      'RD-RUIM': 'recusado',
      'RD-3': 'sincronizado',
      'RD-4': 'sincronizado',
    });
    const usinagens = await db.usinagens.toArray();
    expect(usinagens.filter((u) => u.syncStatus === 'recusado').map((u) => u.rodaId)).toEqual(['RD-RUIM']);
    expect(usinagens.filter((u) => u.syncStatus === 'sincronizado')).toHaveLength(3);
  });

  it('continua baixando alterações depois de uma recusa', async () => {
    await registrarOffline('RD-RUIM');
    const fetchFalso = servidorQueRecusa('RD-RUIM');

    await sincronizar();

    expect(fetchFalso.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method !== 'POST')).toBe(true);
    expect((await db.meta.get('syncCursor'))?.valor).toBe('2026-10-26T20:00:00.000Z');
  });

  it('reenvia o recusado e ele se resolve quando a API passa a aceitar', async () => {
    await registrarOffline('RD-RUIM');
    servidorQueRecusa('RD-RUIM');
    await sincronizar();
    expect((await db.rodas.get('RD-RUIM'))?.syncStatus).toBe('recusado');

    servidorQueRecusa(null);
    await sincronizar();

    expect((await db.rodas.get('RD-RUIM'))?.syncStatus).toBe('sincronizado');
  });

  it('falha de servidor (500) não marca como recusado: tudo segue pendente', async () => {
    await registrarOffline('RD-1');
    servidorQueRecusa('RD-1', 500);

    await sincronizar();

    expect((await db.rodas.get('RD-1'))?.syncStatus).toBe('pendente');
  });

  it('mostra o aviso ao usuário, sem contar como pendente', async () => {
    await registrarOffline('RD-RUIM');
    servidorQueRecusa('RD-RUIM');
    await sincronizar();

    render(<App />);

    expect((await screen.findByTestId('aviso-recusados')).textContent).toContain('2 registros recusados');
    await waitFor(() => expect(screen.getByTestId('status-conexao').textContent).toBe('Online · 0 a enviar'));
  });
});
describe('detalhe do que falta enviar', () => {
  async function abrirDetalhe() {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: /a enviar/ }));
    return { user, janela: await screen.findByRole('dialog', { name: 'Envio para o servidor' }) };
  }

  it('separa rodas e usinagens aguardando envio', async () => {
    definirOnline(false);
    await registrarUsinagem('RD-1', MEDIDAS, CONFIG_INICIAL.perfis[0], 1.8);
    await registrarUsinagem('RD-2', MEDIDAS, CONFIG_INICIAL.perfis[0], 1.8);

    const { janela } = await abrirDetalhe();

    await waitFor(() => expect(screen.getByTestId('status-conexao').textContent).toBe('Offline · 4 a enviar'));
    expect(screen.getByTestId('fila-rodas').textContent).toBe('2');
    expect(screen.getByTestId('fila-usinagens').textContent).toBe('2');
    expect(janela.textContent).toContain('Sem conexão');
    expect(screen.queryByTestId('fila-recusados')).toBeNull();
  });

  it('com conexão e algo parado, avisa que o servidor pode estar fora do alcance', async () => {
    definirOnline(false);
    await registrarUsinagem('RD-1', MEDIDAS, CONFIG_INICIAL.perfis[0], 1.8);
    definirOnline(true);

    const { janela } = await abrirDetalhe();

    await waitFor(() => expect(janela.textContent).toContain('o servidor pode estar fora do alcance'));
  });

  it('sem nada pendente, diz que tudo foi enviado', async () => {
    const { janela } = await abrirDetalhe();
    expect(janela.textContent).toContain('já foi enviado');
  });

  it('mostra os recusados quando houver', async () => {
    definirOnline(false);
    await registrarUsinagem('RD-RUIM', MEDIDAS, CONFIG_INICIAL.perfis[0], 1.8);
    await db.rodas.update('RD-RUIM', { syncStatus: 'recusado' });

    await abrirDetalhe();

    expect((await screen.findByTestId('fila-recusados')).textContent).toBe('1');
    expect(screen.getByTestId('fila-rodas').textContent).toBe('0');
  });

  it('fecha pelo botão, pela tecla Esc e devolve o foco ao indicador', async () => {
    const { user } = await abrirDetalhe();
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /a enviar/ }));

    await user.click(screen.getByRole('button', { name: /a enviar/ }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

