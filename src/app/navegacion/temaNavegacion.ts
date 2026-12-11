import { DefaultTheme, type Theme } from '@react-navigation/native';
import { color } from '@/theme';

/** Tema de react-navigation, alineado con los tokens claros de la app. */
export const navTheme: Theme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: color.primario,
    background: color.bg,
    card: color.surface,
    text: color.text,
    border: color.border,
    notification: color.primario,
  },
};
