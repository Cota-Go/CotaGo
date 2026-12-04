import { Colors } from '@/constants/theme';

/**
 * O app usa sempre o tema claro da marca (fundo creme, detalhes marrons), mesmo com o
 * aparelho ou o navegador no modo escuro. No iOS/Android isso também é fixado por
 * "userInterfaceStyle": "light" no app.json. A paleta escura continua em Colors.dark.
 */
export function useTheme() {
  return Colors.light;
}
