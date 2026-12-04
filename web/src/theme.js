import { createTheme } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 8 },
  defaultColorScheme: 'dark',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji',
  headings: { fontFamily: 'Greycliff CF, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif' },
  colors: {
    discord: ['#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2', '#5865F2']
  },
  components: {
    Paper: { defaultProps: { radius: 'md' } }
  }
});
