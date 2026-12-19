export interface Chapter {
  href: string
  title: string
  html: string
  characterCount: number
}

export type BookFormat = 'EPUB' | 'FB2' | 'TXT'

export interface ParsedBook {
  title: string
  seriesTitle?: string
  volumeIndex?: number
  volumeLabel?: string
  author: string
  language: string
  format: BookFormat
  cover?: Blob
  chapters: Chapter[]
  startChapterIndex: number
  loadResource: (path: string) => Promise<Blob | undefined>
}

export interface BookRecord {
  id: string
  title: string
  fileName: string
  file: Blob
  cover?: Blob
  chapterCount: number
  addedAt: number
  lastOpenedAt: number
  seriesTitle?: string
  volumeIndex?: number
  volumeLabel?: string
  /** User-assigned folder name; absent means the book is unsorted. */
  folder?: string
}

export interface ReaderProgress {
  chapterIndex: number
  scrollRatio: number
  /** Last known scroll ratio per chapter index, so returning to a chapter resumes it. */
  positions: Record<number, number>
  bookmarks: number[]
  visited: number[]
  updatedAt: number
}

export type ReaderTheme = 'dark' | 'light' | 'sepia'
export type ReaderFont = 'sans' | 'serif'
export type ReaderAlign = 'left' | 'justify'
export type LibrarySort = 'recent' | 'title' | 'added'

/** Library folder filter: everything, books without a folder, or one concrete folder. */
export type FolderFilter = { type: 'all' } | { type: 'none' } | { type: 'folder'; name: string }

export interface ReaderSettings {
  theme: ReaderTheme
  font: ReaderFont
  fontSize: number
  lineHeight: number
  align: ReaderAlign
  hudEnabled: boolean
  tapZonesEnabled: boolean
  groupSeriesEnabled: boolean
  librarySort: LibrarySort
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'dark',
  font: 'sans',
  fontSize: 16,
  lineHeight: 1.62,
  align: 'left',
  hudEnabled: true,
  tapZonesEnabled: true,
  groupSeriesEnabled: true,
  librarySort: 'recent',
}

export const DEFAULT_PROGRESS: ReaderProgress = {
  chapterIndex: 0,
  scrollRatio: 0,
  positions: {},
  bookmarks: [],
  visited: [],
  updatedAt: 0,
}
