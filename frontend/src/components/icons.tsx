import type { ReactNode } from 'react';

function Icone({ children, size = 24, cor = 'currentColor' }: { children: ReactNode; size?: number; cor?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={cor}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconeLista = () => (
  <Icone>
    <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
  </Icone>
);
export const IconeAjustes = ({ size = 24 }: { size?: number }) => (
  <Icone size={size}>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </Icone>
);
export const IconeArquivo = () => (
  <Icone>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M12 12v6M9 15l3 3 3-3" />
  </Icone>
);
export const IconeImprimir = () => (
  <Icone size={20}>
    <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <path d="M6 14h12v7H6z" />
  </Icone>
);

/** Marca provisória (roda estilizada), igual à do protótipo. */
export const Marca = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="#FFFFFF" strokeWidth="2" aria-hidden="true">
    <circle cx="16" cy="16" r="13" />
    <circle cx="16" cy="16" r="9" stroke="#E9783F" />
    <circle cx="16" cy="16" r="3" />
    <path d="M16 3v6M16 23v6M3 16h6M23 16h6" />
  </svg>
);
