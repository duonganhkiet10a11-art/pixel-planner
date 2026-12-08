import type { PastelTheme } from '../types/models';

export interface ThemeDefinition {
  id: PastelTheme;
  label: string;
  subtitle: string;
  metaColor: string;
  swatches: [string, string, string];
}

export const PASTEL_THEMES: Record<PastelTheme, ThemeDefinition> = {
  PASTEL_CREAM: {
    id: 'PASTEL_CREAM',
    label: 'Kem Sứ & Cam Đào',
    subtitle: 'Ấm áp, tinh khôi',
    metaColor: '#FDF8F3',
    swatches: ['#FDF8F3', '#F9DFD1', '#D46B47'],
  },
  PASTEL_MATCHA: {
    id: 'PASTEL_MATCHA',
    label: 'Xanh Bơ & Trà Sữa',
    subtitle: 'Thư thái, cân bằng',
    metaColor: '#F3F7F1',
    swatches: ['#F3F7F1', '#E7DFCF', '#4F875E'],
  },
  PASTEL_SAKURA: {
    id: 'PASTEL_SAKURA',
    label: 'Hồng Lụa & San Hô',
    subtitle: 'Mềm mại, thanh lịch',
    metaColor: '#FDF4F7',
    swatches: ['#FDF4F7', '#FBE2EA', '#CE5B78'],
  },
  PASTEL_SKY: {
    id: 'PASTEL_SKY',
    label: 'Xanh Băng & Bạc Hà',
    subtitle: 'Trong trẻo, tập trung',
    metaColor: '#F2F8FC',
    swatches: ['#F2F8FC', '#DFF2EE', '#3E85BE'],
  },
  PASTEL_LAVENDER: {
    id: 'PASTEL_LAVENDER',
    label: 'Tím Sương & Oải Hương',
    subtitle: 'Tĩnh lặng, sáng tạo',
    metaColor: '#F6F4FC',
    swatches: ['#F6F4FC', '#EAE3FA', '#735BC4'],
  },
};

export function applyThemeToDocument(theme: PastelTheme): void {
  const def = PASTEL_THEMES[theme] ?? PASTEL_THEMES.PASTEL_CREAM;
  document.documentElement.setAttribute('data-theme', def.id);

  let metaTag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaTag) {
    metaTag = document.createElement('meta');
    metaTag.name = 'theme-color';
    document.head.appendChild(metaTag);
  }
  metaTag.content = def.metaColor;
}
