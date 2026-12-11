export type UiThemeId =
  | 'herba_forest'
  | 'mint_coral'
  | 'sunset_coast'
  | 'midnight_ember'
  | 'peach_oat'
  | 'obsidian_crimson';

export interface UiThemeDefinition {
  id: UiThemeId;
  name: string;
  subtitle: string;
  /** Four horizontal preview bands (top to bottom) shown in the Settings theme card */
  stripes: [string, string, string, string];
  /** Gradient pill preview below the stripes */
  gradientCss: string;
  /** Browser / PWA address bar meta theme-color */
  metaThemeColor: string;
}

export const UI_THEME_STORAGE_KEY = 'herba_ui_theme_v1';

export const UI_THEMES: UiThemeDefinition[] = [
  {
    id: 'herba_forest',
    name: 'Herba Forest',
    subtitle: 'Botanical & Moss (Default)',
    stripes: ['#0F2A1D', '#375534', '#6B9071', '#E3EED4'],
    gradientCss: 'linear-gradient(90deg, #0F2A1D 0%, #375534 38%, #6B9071 72%, #E3EED4 100%)',
    metaThemeColor: '#0F2A1D',
  },
  {
    id: 'mint_coral',
    name: 'Mint & Coral',
    subtitle: 'Seafoam & Sun',
    stripes: ['#ACC6BF', '#C7E3CD', '#FFCF69', '#EE4A4D'],
    gradientCss: 'linear-gradient(90deg, #ACC6BF 0%, #C7E3CD 35%, #FFCF69 70%, #EE4A4D 100%)',
    metaThemeColor: '#1E3A36',
  },
  {
    id: 'sunset_coast',
    name: 'Sunset Coast',
    subtitle: 'Amber & Lagoon',
    stripes: ['#D86A22', '#F7A938', '#FDE59B', '#58B8C4'],
    gradientCss: 'linear-gradient(90deg, #D86A22 0%, #F7A938 38%, #FDE59B 72%, #58B8C4 100%)',
    metaThemeColor: '#163740',
  },
  {
    id: 'midnight_ember',
    name: 'Midnight Ember',
    subtitle: 'Navy & Vermilion',
    stripes: ['#0D2134', '#223648', '#314957', '#EE4B28'],
    gradientCss: 'linear-gradient(90deg, #EE4B28 0%, #314957 42%, #223648 72%, #0D2134 100%)',
    metaThemeColor: '#0D2134',
  },
  {
    id: 'peach_oat',
    name: 'Peach & Oat',
    subtitle: 'Blush & Linen',
    stripes: ['#FCEBF0', '#F2D6C8', '#CFC5B4', '#C2B1A0'],
    gradientCss: 'linear-gradient(90deg, #FCEBF0 0%, #F2D6C8 38%, #CFC5B4 72%, #C2B1A0 100%)',
    metaThemeColor: '#3D302A',
  },
  {
    id: 'obsidian_crimson',
    name: 'Obsidian Crimson',
    subtitle: 'Noir & Rose',
    stripes: ['#08080A', '#B44242', '#E6A9AE', '#E7E7E9'],
    gradientCss: 'linear-gradient(90deg, #E7E7E9 0%, #E6A9AE 38%, #B44242 72%, #08080A 100%)',
    metaThemeColor: '#121114',
  },
];

const VALID_THEME_IDS = new Set<string>(UI_THEMES.map((t) => t.id));

export function isValidUiThemeId(value: unknown): value is UiThemeId {
  return typeof value === 'string' && VALID_THEME_IDS.has(value);
}

export function getStoredUiTheme(): UiThemeId {
  if (typeof window === 'undefined') return 'herba_forest';
  try {
    const raw = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (isValidUiThemeId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'herba_forest';
}

export function applyUiTheme(themeId: UiThemeId): void {
  if (typeof document === 'undefined') return;
  const safeId: UiThemeId = isValidUiThemeId(themeId) ? themeId : 'herba_forest';
  if (safeId === 'herba_forest') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', safeId);
  }

  const def = UI_THEMES.find((t) => t.id === safeId) || UI_THEMES[0];
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', def.metaThemeColor);
  }
}

export function setStoredUiTheme(themeId: UiThemeId): void {
  const safeId: UiThemeId = isValidUiThemeId(themeId) ? themeId : 'herba_forest';
  try {
    window.localStorage.setItem(UI_THEME_STORAGE_KEY, safeId);
  } catch {
    // ignore storage errors
  }
  applyUiTheme(safeId);
}
