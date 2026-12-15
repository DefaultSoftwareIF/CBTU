import { expect, test } from '@playwright/test';

/** Detalhes do design que só um navegador real calcula (o jsdom dos testes unitários não aplica CSS). */
const FONTE_MONO = /IBM Plex Mono/;
/** Resolução de notebook comum. Ajustar quando soubermos a dos computadores da coordenação. */
const TELA = { width: 1366, height: 768 };

test.beforeEach(async ({ context, page }) => {
  await context.route('**/api/sync**', (route) =>
    route.fulfill({ json: { rodas: [], usinagens: [], cursor: new Date().toISOString() } }),
  );
  await page.setViewportSize(TELA);
});

test('medidas usam a fonte mono', async ({ page }) => {
  await page.goto('/#/trens');
  await expect(page.getByRole('cell', { name: '829,60 mm' })).toHaveCSS('font-family', FONTE_MONO);

  await page.goto('/#/trem/T01/medicoes');
  await expect(page.getByLabel('Diâmetro da roda RD-1A1E')).toHaveCSS('font-family', FONTE_MONO);

  await page.goto('/#/limites');
  await expect(page.getByLabel('Diâmetro mínimo (descarte)')).toHaveCSS('font-family', FONTE_MONO);
});

test('menu lateral à esquerda e conteúdo usando a largura do computador', async ({ page }) => {
  await page.goto('/#/trens');
  const menu = await page.getByRole('navigation', { name: 'Principal' }).boundingBox();
  const conteudo = await page.getByRole('main').boundingBox();

  expect(menu!.x).toBe(0);
  expect(menu!.y).toBe(64); // logo abaixo da barra do topo
  expect(conteudo!.x).toBeGreaterThanOrEqual(menu!.x + menu!.width);
  expect(conteudo!.width).toBeGreaterThan(900); // não ficou preso à largura de celular

  // O menu continua visível ao rolar uma tela comprida.
  await page.goto('/#/limites');
  await page.mouse.wheel(0, 2000);
  await expect(page.getByRole('link', { name: 'Trens', exact: true })).toBeInViewport();
});

test('visão do trem cabe na tela, com os 4 carros e o detalhe da roda lado a lado', async ({ page }) => {
  await page.goto('/#/trem/T01');
  await page.getByRole('button', { name: /^RD-1A1E,/ }).click();

  const detalhe = await page.getByRole('complementary', { name: 'Detalhe da roda' }).boundingBox();
  const carro2 = await page.getByRole('region', { name: 'Carro 2' }).boundingBox();
  expect(detalhe!.x).toBeGreaterThanOrEqual(carro2!.x + carro2!.width); // detalhe à direita, não embaixo
  expect(detalhe!.x + detalhe!.width).toBeLessThanOrEqual(TELA.width);
  // Sem barra de rolagem horizontal.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(TELA.width);
});

test('na impressão da ficha só sai a folha', async ({ page }) => {
  await page.goto('/#/trem/T01/resultado');
  await page.getByRole('button', { name: 'Calcular perfil' }).click();
  await page.getByRole('button', { name: 'Confirmar Perfil 1' }).click();
  await page.getByRole('link', { name: /Abrir a ficha/ }).click();

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('article', { name: 'Ficha de usinagem' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Seções do trem' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Imprimir a ficha' })).toBeHidden();
});

test('indicador de envio abre o detalhe no centro da tela', async ({ page }) => {
  await page.goto('/');
  const indicador = page.getByRole('button', { name: /a enviar/ });
  const pill = await page.getByTestId('status-conexao').boundingBox();
  expect(pill!.height).toBeLessThan(40); // não quebrou em duas linhas

  await indicador.click();
  const janela = page.getByRole('dialog', { name: 'Envio para o servidor' });
  await expect(janela).toBeVisible();
  const caixa = await janela.boundingBox();
  const centroX = caixa!.x + caixa!.width / 2;
  const centroY = caixa!.y + caixa!.height / 2;
  expect(Math.abs(centroX - TELA.width / 2)).toBeLessThan(2);
  expect(Math.abs(centroY - TELA.height / 2)).toBeLessThan(2);

  await page.mouse.click(40, TELA.height - 40); // clique fora da janela fecha
  await expect(janela).toBeHidden();
});
