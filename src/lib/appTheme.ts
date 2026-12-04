import type { ReaderTheme } from '@/types/reader'

const THEME_COLORS: Record<ReaderTheme, string> = {
  dark: '#252527',
  light: '#eceae4',
  sepia: '#e3d3b4',
}

/**
 * Applies the single app-wide theme (dark / light / sepia) to the document root.
 * The same theme drives the library, the reader, and every sheet/dialog.
 */
export function applyAppTheme(theme: ReaderTheme): void {
  document.documentElement.dataset.appTheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme])
}
