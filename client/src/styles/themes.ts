import type { PastelTheme } from '../types/models';

export interface ThemeDefinition {
  id: PastelTheme;
  label: string;
  subtitle: string;
  metaColor: string;
  swatches: [string, string, string];
  vars: {
    '--bg-canvas': string;
    '--bg-surface': string;
    '--surface-elevated': string;
    '--surface-subtle': string;
    '--border-hairline': string;
    '--border-strong': string;
    '--text-primary': string;
    '--text-secondary': string;
    '--text-muted': string;
    '--accent-primary': string;
    '--accent-hover': string;
    '--accent-secondary': string;
    '--accent-soft': string;
    '--accent-border': string;
    '--accent-contrast': string;
  };
}

export const THEME_STORAGE_KEY = 'pp_theme_v1';
export const THEME_SYNC_EVENT = 'pp:theme-change';

export const PASTEL_THEMES: Record<PastelTheme, ThemeDefinition> = {
  PASTEL_CREAM: {
    id: 'PASTEL_CREAM',
    label: 'Kem Sứ & Cam Đất',
    subtitle: 'Ấm áp, tinh khôi',
    metaColor: '#FAF8F5',
    swatches: ['#FAF8F5', '#F3EFEA', '#D96B38'],
    vars: {
      '--bg-canvas': '#faf8f5',
      '--bg-surface': '#ffffff',
      '--surface-elevated': '#ffffff',
      '--surface-subtle': '#f3efea',
      '--border-hairline': '#e6dfd5',
      '--border-strong': '#d9cfc2',
      '--text-primary': '#1c1917',
      '--text-secondary': '#575049',
      '--text-muted': '#6e655f',
      '--accent-primary': '#d96b38',
      '--accent-hover': '#c25928',
      '--accent-secondary': '#f2ae92',
      '--accent-soft': 'rgba(217, 107, 56, 0.12)',
      '--accent-border': 'rgba(217, 107, 56, 0.32)',
      '--accent-contrast': '#ffffff',
    },
  },
  PASTEL_MATCHA: {
    id: 'PASTEL_MATCHA',
    label: 'Xanh Bơ & Trà Sữa',
    subtitle: 'Thư thái, cân bằng',
    metaColor: '#F3F7F1',
    swatches: ['#F3F7F1', '#E5EFE1', '#3F784E'],
    vars: {
      '--bg-canvas': '#f3f7f1',
      '--bg-surface': '#ffffff',
      '--surface-elevated': '#ffffff',
      '--surface-subtle': '#e9efe6',
      '--border-hairline': '#d7e3d4',
      '--border-strong': '#b9ccb5',
      '--text-primary': '#1a251d',
      '--text-secondary': '#435347',
      '--text-muted': '#5f7064',
      '--accent-primary': '#3f784e',
      '--accent-hover': '#31623e',
      '--accent-secondary': '#9dc6a7',
      '--accent-soft': 'rgba(63, 120, 78, 0.12)',
      '--accent-border': 'rgba(63, 120, 78, 0.30)',
      '--accent-contrast': '#ffffff',
    },
  },
  PASTEL_SAKURA: {
    id: 'PASTEL_SAKURA',
    label: 'Hồng Lụa & San Hô',
    subtitle: 'Mềm mại, thanh lịch',
    metaColor: '#FDF4F7',
    swatches: ['#FDF4F7', '#FBE2EA', '#BF4C6A'],
    vars: {
      '--bg-canvas': '#fdf4f7',
      '--bg-surface': '#ffffff',
      '--surface-elevated': '#ffffff',
      '--surface-subtle': '#f7eaee',
      '--border-hairline': '#eed9e0',
      '--border-strong': '#deb8c4',
      '--text-primary': '#261a1f',
      '--text-secondary': '#59444c',
      '--text-muted': '#755d66',
      '--accent-primary': '#bf4c6a',
      '--accent-hover': '#a43b57',
      '--accent-secondary': '#f2a9bb',
      '--accent-soft': 'rgba(191, 76, 106, 0.12)',
      '--accent-border': 'rgba(191, 76, 106, 0.30)',
      '--accent-contrast': '#ffffff',
    },
  },
  PASTEL_SKY: {
    id: 'PASTEL_SKY',
    label: 'Xanh Băng & Bạc Hà',
    subtitle: 'Trong trẻo, tập trung',
    metaColor: '#F2F8FC',
    swatches: ['#F2F8FC', '#E4F0F8', '#2E76B0'],
    vars: {
      '--bg-canvas': '#f2f8fc',
      '--bg-surface': '#ffffff',
      '--surface-elevated': '#ffffff',
      '--surface-subtle': '#e7f1f8',
      '--border-hairline': '#d4e3ef',
      '--border-strong': '#b0cce0',
      '--text-primary': '#16232e',
      '--text-secondary': '#3f5160',
      '--text-muted': '#586d7e',
      '--accent-primary': '#2e76b0',
      '--accent-hover': '#235e8f',
      '--accent-secondary': '#8fc4e6',
      '--accent-soft': 'rgba(46, 118, 176, 0.12)',
      '--accent-border': 'rgba(46, 118, 176, 0.30)',
      '--accent-contrast': '#ffffff',
    },
  },
  PASTEL_LAVENDER: {
    id: 'PASTEL_LAVENDER',
    label: 'Đá Cát & Cam Đất',
    subtitle: 'Trầm ấm, cân bằng',
    metaColor: '#FAF8F5',
    swatches: ['#FAF8F5', '#F3EFEA', '#D96B38'],
    vars: {
      '--bg-canvas': '#faf8f5',
      '--bg-surface': '#ffffff',
      '--surface-elevated': '#ffffff',
      '--surface-subtle': '#f3efea',
      '--border-hairline': '#e6dfd5',
      '--border-strong': '#d9cfc2',
      '--text-primary': '#1c1917',
      '--text-secondary': '#575049',
      '--text-muted': '#6e655f',
      '--accent-primary': '#d96b38',
      '--accent-hover': '#c25928',
      '--accent-secondary': '#f2ae92',
      '--accent-soft': 'rgba(217, 107, 56, 0.12)',
      '--accent-border': 'rgba(217, 107, 56, 0.32)',
      '--accent-contrast': '#ffffff',
    },
  },
  OBSIDIAN_DARK: {
    id: 'OBSIDIAN_DARK',
    label: 'Obsidian (Giao diện tối)',
    subtitle: 'Tối sâu, dịu mắt',
    metaColor: '#141210',
    swatches: ['#141210', '#1D1916', '#D96B38'],
    vars: {
      '--bg-canvas': '#141210',
      '--bg-surface': '#1d1916',
      '--surface-elevated': '#25201c',
      '--surface-subtle': '#2a2420',
      '--border-hairline': '#2e2823',
      '--border-strong': '#4a4038',
      '--text-primary': '#f4eee8',
      '--text-secondary': '#cdc2b8',
      '--text-muted': '#a79b90',
      '--accent-primary': '#d96b38',
      '--accent-hover': '#c25928',
      '--accent-secondary': '#8a4a30',
      '--accent-soft': 'rgba(217, 107, 56, 0.16)',
      '--accent-border': 'rgba(217, 107, 56, 0.38)',
      '--accent-contrast': '#ffffff',
    },
  },
};

export function readStoredTheme(): PastelTheme {
  if (typeof window === 'undefined') return 'PASTEL_CREAM';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY) as PastelTheme | null;
  if (saved === 'PASTEL_LAVENDER') return 'PASTEL_CREAM';
  return saved && saved in PASTEL_THEMES ? saved : 'PASTEL_CREAM';
}

export function applyThemeToDocument(theme: PastelTheme, broadcast = true): void {
  const def = PASTEL_THEMES[theme] ?? PASTEL_THEMES.PASTEL_CREAM;
  const isDark = def.id === 'OBSIDIAN_DARK';
  const root = document.documentElement;
  root.setAttribute('data-theme', def.id);
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  for (const [k, v] of Object.entries(def.vars)) {
    root.style.setProperty(k, v);
  }
  root.style.setProperty('--bg-mesh-1', isDark ? 'rgba(240, 138, 93, 0.10)' : 'rgba(247, 206, 182, 0.24)');
  root.style.setProperty('--bg-mesh-2', isDark ? 'rgba(90, 70, 55, 0.18)' : 'rgba(242, 224, 204, 0.30)');
  root.style.setProperty('--surface-glass', isDark ? 'rgba(29, 25, 22, 0.88)' : 'rgba(255, 255, 255, 0.90)');
  root.style.setProperty('--surface-glass-strong', isDark ? 'rgba(37, 32, 28, 0.96)' : 'rgba(255, 255, 255, 0.96)');

  let metaTag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaTag) {
    metaTag = document.createElement('meta');
    metaTag.name = 'theme-color';
    document.head.appendChild(metaTag);
  }
  metaTag.content = def.metaColor;

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(THEME_STORAGE_KEY, def.id);
    const desktop = (window as unknown as { pixelDesktop?: { setTitlebarTheme?: (dark: boolean) => void } }).pixelDesktop;
    desktop?.setTitlebarTheme?.(isDark);
    if (broadcast) {
      window.dispatchEvent(new CustomEvent('pp:theme-change', { detail: { theme: def.id } }));
    }
  }
}
