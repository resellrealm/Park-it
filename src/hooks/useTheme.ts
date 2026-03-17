import { useColorScheme } from 'react-native';
import { Colors } from '../constants/theme';
import { useStore } from '../lib/store';

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];

export function useTheme() {
  const systemScheme = useColorScheme();
  const themePreference = useStore((s) => s.theme);

  const resolvedScheme =
    themePreference === 'system' ? (systemScheme ?? 'light') : themePreference;

  return resolvedScheme === 'dark' ? Colors.dark : Colors.light;
}
