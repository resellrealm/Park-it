import { useColorScheme } from 'react-native';
import { Colors } from '../constants/theme';

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];

export function useTheme() {
  const colorScheme = useColorScheme();
  return colorScheme === 'dark' ? Colors.dark : Colors.light;
}
