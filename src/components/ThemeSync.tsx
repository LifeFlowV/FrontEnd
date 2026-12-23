import { useTheme } from '../hooks/useTheme';

/** Mantém o tema aplicado em qualquer tela, inclusive nas de entrada e cadastro. */
export function ThemeSync() {
  useTheme();
  return null;
}
