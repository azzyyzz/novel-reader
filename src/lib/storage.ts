import { t } from '@/lib/i18n'
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  type BookRecord,
  type FolderFilter,
  type ReaderProgress,
  type ReaderSettings,
} from '@/types/reader'

const DB_NAME = 'mobile-novel-reader'
const BOOK_STORE = 'books'
const SETTINGS_KEY = 'mobile-novel-reader:settings'
const PROGRESS_KEY = 'mobile-novel-reader:progress'
const FOLDER_FILTER_KEY = 'mobile-novel-reader:folder-filter'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(BOOK_STORE)) {
        db.createObjectStore(BOOK_STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error(t('errorStorageOpen')))
    request.onblocked = () => reject(new Error(t('errorStorageBlocked')))
  })
}

async function withBooks<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(BOOK_STORE, mode)
    const request = operation(transaction.objectStore(BOOK_STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error(t('errorStorage')))
    transaction.oncomplete = () => db.close()
    transaction.onerror = () => {
      db.close()
      reject(transaction.error ?? new Error(t('errorStorage')))
    }
  })
}

export async function getBooks(): Promise<BookRecord[]> {
  const books = await withBooks('readonly', (store) => store.getAll() as IDBRequest<BookRecord[]>)
  return books.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
}

export async function saveBook(book: BookRecord): Promise<void> {
  await withBooks('readwrite', (store) => store.put(book))
}

export async function deleteBook(id: string): Promise<void> {
  await withBooks('readwrite', (store) => store.delete(id))
  const allProgress = readProgressMap()
  delete allProgress[id]
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(allProgress))
}

export function getSettings(): ReaderSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<ReaderSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      fontSize: Math.min(30, Math.max(15, Number(stored.fontSize ?? DEFAULT_SETTINGS.fontSize))),
      lineHeight: Math.min(2.1, Math.max(1.25, Number(stored.lineHeight ?? DEFAULT_SETTINGS.lineHeight))),
      hudEnabled: typeof stored.hudEnabled === 'boolean' ? stored.hudEnabled : DEFAULT_SETTINGS.hudEnabled,
      tapZonesEnabled: typeof stored.tapZonesEnabled === 'boolean' ? stored.tapZonesEnabled : DEFAULT_SETTINGS.tapZonesEnabled,
      groupSeriesEnabled: typeof stored.groupSeriesEnabled === 'boolean' ? stored.groupSeriesEnabled : DEFAULT_SETTINGS.groupSeriesEnabled,
      librarySort: stored.librarySort === 'title' || stored.librarySort === 'added' ? stored.librarySort : 'recent',
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: ReaderSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

/** The library folder filter survives navigation (book → library) and reloads. */
export function getFolderFilter(): FolderFilter {
  try {
    const stored = JSON.parse(localStorage.getItem(FOLDER_FILTER_KEY) ?? 'null') as unknown
    if (stored && typeof stored === 'object') {
      const filter = stored as Partial<FolderFilter> & { name?: unknown }
      if (filter.type === 'none') return { type: 'none' }
      if (filter.type === 'folder' && typeof filter.name === 'string' && filter.name) {
        return { type: 'folder', name: filter.name }
      }
    }
  } catch {
    // Corrupted JSON falls through to the default.
  }
  return { type: 'all' }
}

export function saveFolderFilter(filter: FolderFilter): void {
  localStorage.setItem(FOLDER_FILTER_KEY, JSON.stringify(filter))
}

function readProgressMap(): Record<string, ReaderProgress> {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}') as Record<string, ReaderProgress>
  } catch {
    return {}
  }
}

export function getProgress(bookId: string): ReaderProgress {
  const progress = readProgressMap()[bookId]
  if (!progress) return { ...DEFAULT_PROGRESS, positions: {}, bookmarks: [], visited: [] }
  return {
    ...DEFAULT_PROGRESS,
    ...progress,
    positions: progress.positions && typeof progress.positions === 'object' ? progress.positions : {},
    bookmarks: Array.isArray(progress.bookmarks) ? progress.bookmarks : [],
    visited: Array.isArray(progress.visited) ? progress.visited : [],
  }
}

export function saveProgress(bookId: string, progress: ReaderProgress): void {
  const allProgress = readProgressMap()
  allProgress[bookId] = { ...progress, updatedAt: Date.now() }
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(allProgress))
}

export function makeBookId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `book-${Date.now()}-${Math.random().toString(36).slice(2)}`
}
