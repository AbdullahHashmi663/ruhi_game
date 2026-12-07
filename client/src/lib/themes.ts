export interface AppTheme {
  id: string;
  name: string;
  emoji: string;
  canvas: string;
  surface: string;
  elevated: string;
  ink: string;
  mist: string;
  accent: string;
  secondary: string;
  swatch: [string, string, string];
}

export const APP_THEMES: AppTheme[] = [
  {
    id: 'twilight-rose',
    name: 'Twilight Rose',
    emoji: '🌙',
    canvas: '#131624',
    surface: '#1C2035',
    elevated: '#252A44',
    ink: '#F5F3EE',
    mist: '#9CA3BF',
    accent: '#F25F70',
    secondary: '#F5B749',
    swatch: ['#131624', '#F25F70', '#F5B749'],
  },
  {
    id: 'sakura-blush',
    name: 'Sakura Blush',
    emoji: '🌸',
    canvas: '#261422',
    surface: '#351D30',
    elevated: '#462640',
    ink: '#FFF5F8',
    mist: '#E0B5C7',
    accent: '#FF6B9D',
    secondary: '#FFD166',
    swatch: ['#261422', '#FF6B9D', '#FFD166'],
  },
  {
    id: 'matcha-cozy',
    name: 'Matcha Cozy',
    emoji: '🍵',
    canvas: '#121F1A',
    surface: '#1B2E27',
    elevated: '#253D34',
    ink: '#F4F7F2',
    mist: '#9DB8AC',
    accent: '#4FD1A5',
    secondary: '#F5B749',
    swatch: ['#121F1A', '#4FD1A5', '#F5B749'],
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    emoji: '✨',
    canvas: '#121116',
    surface: '#1D1B22',
    elevated: '#292630',
    ink: '#FAF6EE',
    mist: '#B5AC9C',
    accent: '#E9B44C',
    secondary: '#F25F70',
    swatch: ['#121116', '#E9B44C', '#F25F70'],
  },
  {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    emoji: '🌊',
    canvas: '#0E1B2A',
    surface: '#16293F',
    elevated: '#1F3957',
    ink: '#F0F7FF',
    mist: '#94B4D4',
    accent: '#38BDF8',
    secondary: '#FB7185',
    swatch: ['#0E1B2A', '#38BDF8', '#FB7185'],
  },
];

const STORAGE_KEY = 'duoplay_theme_id';

export function getSavedThemeId(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || APP_THEMES[0].id;
  } catch {
    return APP_THEMES[0].id;
  }
}

export function applyTheme(themeId: string) {
  const theme = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
  const root = document.documentElement;
  root.style.setProperty('--theme-canvas', theme.canvas);
  root.style.setProperty('--theme-surface', theme.surface);
  root.style.setProperty('--theme-elevated', theme.elevated);
  root.style.setProperty('--theme-ink', theme.ink);
  root.style.setProperty('--theme-mist', theme.mist);
  root.style.setProperty('--theme-accent', theme.accent);
  root.style.setProperty('--theme-secondary', theme.secondary);
  try {
    localStorage.setItem(STORAGE_KEY, theme.id);
  } catch {
    // Ignore storage errors
  }
  return theme;
}
