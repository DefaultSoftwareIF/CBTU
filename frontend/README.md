# RodaTrack — front-end

React + TypeScript + Vite + `vite-plugin-pwa`. Telas para desktop, usadas pela coordenação na intranet.

```bash
npm install
npm run dev        # http://localhost:5173 (repassa /api para localhost:8080)
npm test           # Vitest + Testing Library
npm run build      # tsc + vite build (gera o service worker)
npm run test:e2e   # Playwright (npx playwright install chromium antes)
```

## Telas

Seguem o protótipo da issue #34 e o modelo do trem (`docs/modelo-dominio.md`): lista de trens, visão do trem com as 32 rodas,
medições, resultado do cálculo e escolha do perfil, ficha de usinagem para imprimir, pós-usinagem, histórico do trem e da roda,
limites e perfis, importar e exportar.

## Dados: API simulada

O cálculo do perfil, a conferência dos limites e a situação de cada roda ficam no backend. O front só mostra o que a API devolve.

Enquanto os endpoints do trem não existem, as telas usam `src/trem/apiSimulada.ts`: dados em memória, que somem ao recarregar,
com números de exemplo (diâmetros, remoção por perfil, faixa de atenção). **Não é a regra de cálculo.** O contrato que as telas
esperam está em `src/trem/api.ts` (`ApiTrem`) e `src/trem/tipos.ts`. Quando o backend ficar pronto, basta uma implementação de
`ApiTrem` com `fetch` passada ao `App`.

## Fila offline (a decidir na #35)

Continuam no código, sem uso pelas telas novas, a fila de envio local (Dexie, `src/services/`, `POST /api/sync`) e o cálculo
provisório de roda solta de que ela depende (`src/domain/calculo.ts`, fictício). O indicador "Online · N a enviar" no topo
é dessa fila. Remover ou adaptar quando a #35 for decidida.

Sem autenticação ainda (`src/auth.ts`, issue #31).
