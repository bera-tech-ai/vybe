export type ThemeMode = 'dark' | 'light';

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  secondary: string;
  text: string;
  textDim: string;
  border: string;
  chip: string;
  danger: string;
}

// VYBE design system — from the approved design board (Bera, 2026-12-01).
export const darkPalette: Palette = {
  bg: '#101114',
  surface: '#191B21',
  surfaceAlt: '#21242D',
  primary: '#A855F7',
  secondary: '#22D3EE',
  text: '#FFFFFF',
  textDim: '#A1A1AA',
  border: '#262932',
  chip: '#1E2129',
  danger: '#F87171',
};

export const lightPalette: Palette = {
  bg: '#F6F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#ECECF1',
  primary: '#9333EA',
  secondary: '#0891B2',
  text: '#141419',
  textDim: '#5B5B66',
  border: '#E2E2EA',
  chip: '#ECECF1',
  danger: '#DC2626',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28 };
export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };
