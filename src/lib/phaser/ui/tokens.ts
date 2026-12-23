// the site's tokens in src/styles/theme.css, for Phaser
export const TOKENS = {
  primary: '#00FF00',
  secondary: '#003300',
  accent: '#00FFAA',
  dark: '#001100',
  light: '#CCFFCC',
  error: '#FF3366',
  warning: '#FFAA00',
} as const;

// two the map takes from the kit: its panel fill and its silver
export const PANEL_FILL = '#001400';
export const MUTED = '#6EA16E';

export const toNumber = (hex: string): number => parseInt(hex.slice(1), 16);
