import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronDown, Download, Plus, Settings2, Trash2, Upload, X } from 'lucide-react'
import { formatBookCount, formatSections, useLanguage, useT } from '@/lib/i18n'
import { detectSeriesFromTitle, normalizeSeriesKey } from '@/lib/series'
import { getProgress } from '@/lib/storage'
import type { BookRecord, ReaderSettings } from '@/types/reader'
import { AppSettingsSheet } from './AppSettingsSheet'
import { BookCover } from './BookCover'

interface LibraryProps {
  books: BookRecord[]
  busy: boolean
  error: string
  canInstall: boolean
  settings: ReaderSettings
  onSettingsChange: (settings: ReaderSettings) => void
  onInstall: () => void
  onImport: (file: File) => void
  onOpen: (book: BookRecord) => void
  onDelete: (book: BookRecord) => Promise<void>
}

interface SeriesGroup {
  key: string
  title: string
  books: { book: BookRecord; volumeIndex?: number }[]
}

type LibraryItem =
  | { type: 'book'; book: BookRecord; recent: number }
  | { type: 'group'; group: SeriesGroup; recent: number }

function bookProgress(book: BookRecord): { hasProgress: boolean; percent: number } {
  const progress = getProgress(book.id)
  const hasProgress = progress.updatedAt > 0
  const calculated = Math.round(
    ((progress.chapterIndex + progress.scrollRatio) / Math.max(1, book.chapterCount)) * 100,
  )
  return { hasProgress, percent: hasProgress ? Math.max(1, Math.min(100, calculated)) : 0 }
}

export function Library({
  books,
  busy,
  error,
  canInstall,
  settings,
  onSettingsChange,
  onInstall,
  onImport,
  onOpen,
  onDelete,
}: LibraryProps) {
  const t = useT()
  const language = useLanguage()
  const inputRef = useRef<HTMLInputElement>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<BookRecord>()
  const [deleting, setDeleting] = useState(false)
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(new Set())

  // Books sharing a series (by metadata or title heuristic) collapse into one card;
  // a series with a single volume renders as a normal book.
  const items = useMemo<LibraryItem[]>(() => {
    if (!settings.groupSeriesEnabled) {
      return books.map((book) => ({ type: 'book' as const, book, recent: book.lastOpenedAt }))
    }
    const bySeries = new Map<string, { title: string; books: SeriesGroup['books'] }>()
    for (const book of books) {
      // Records imported before series fields existed fall back to title detection.
      const detected = book.seriesTitle === undefined || book.volumeIndex === undefined
        ? detectSeriesFromTitle(book.title)
        : undefined
      const seriesTitle = book.seriesTitle ?? detected?.seriesTitle
      if (!seriesTitle) continue
      const volumeIndex = book.volumeIndex ?? detected?.volumeIndex
      const key = normalizeSeriesKey(seriesTitle)
      const entry = bySeries.get(key)
      if (entry) entry.books.push({ book, volumeIndex })
      else bySeries.set(key, { title: seriesTitle, books: [{ book, volumeIndex }] })
    }
    const groupedIds = new Set<string>()
    const groups: SeriesGroup[] = []
    for (const [key, entry] of bySeries) {
      if (entry.books.length < 2) continue
      entry.books.sort((a, b) =>
        (a.volumeIndex ?? Number.POSITIVE_INFINITY) - (b.volumeIndex ?? Number.POSITIVE_INFINITY)
        || a.book.title.localeCompare(b.book.title))
      entry.books.forEach(({ book }) => groupedIds.add(book.id))
      groups.push({ key, title: entry.title, books: entry.books })
    }
    const result: LibraryItem[] = books
      .filter((book) => !groupedIds.has(book.id))
      .map((book) => ({ type: 'book' as const, book, recent: book.lastOpenedAt }))
    for (const group of groups) {
      result.push({
        type: 'group',
        group,
        recent: Math.max(...group.books.map(({ book }) => book.lastOpenedAt)),
      })
    }
    result.sort((a, b) => b.recent - a.recent)
    return result
  }, [books, settings.groupSeriesEnabled])

  const toggleSeries = (key: string) => {
    setExpandedSeries((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  useEffect(() => {
    document.title = t('appTitle')
  }, [language, t])

  useEffect(() => {
    if (!pendingDelete) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPendingDelete(undefined)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [pendingDelete])

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await onDelete(pendingDelete)
      setPendingDelete(undefined)
    } finally {
      setDeleting(false)
    }
  }

  const renderBook = (book: BookRecord) => {
    const { hasProgress, percent } = bookProgress(book)
    return (
      <article className="library-book" key={book.id}>
        <button className="book-open-button" type="button" onClick={() => onOpen(book)} disabled={busy}>
          <BookCover cover={book.cover} title={book.title} />
          <span className="library-book-copy">
            <strong>{book.title}</strong>
            <span>{formatSections(book.chapterCount)} · {percent}%</span>
            <span className="continue-reading">{hasProgress ? t('continueReading') : t('startReading')}</span>
          </span>
        </button>
        <button
          className="icon-button delete-book-button"
          type="button"
          aria-label={t('deleteBookAria', { title: book.title })}
          title={t('deleteBookTitle')}
          onClick={() => setPendingDelete(book)}
          disabled={busy}
        >
          <Trash2 aria-hidden="true" />
        </button>
      </article>
    )
  }

  const renderGroup = (group: SeriesGroup) => {
    const expanded = expandedSeries.has(group.key)
    const recentBook = group.books.reduce((a, b) =>
      (a.book.lastOpenedAt >= b.book.lastOpenedAt ? a : b)).book
    const { hasProgress, percent } = bookProgress(recentBook)
    return (
      <div className="series-group" key={group.key}>
        <article className="library-book series-card">
          <button
            className="book-open-button"
            type="button"
            onClick={() => toggleSeries(group.key)}
            aria-expanded={expanded}
            aria-label={t('seriesToggleAria', { title: group.title })}
            disabled={busy}
          >
            <BookCover cover={recentBook.cover} title={group.title} />
            <span className="library-book-copy">
              <strong>{group.title}</strong>
              <span>{formatBookCount(group.books.length)} · {percent}%</span>
              <span className="continue-reading">
                {recentBook.volumeLabel ? `${recentBook.volumeLabel} · ` : ''}
                {hasProgress ? t('continueReading') : t('startReading')}
              </span>
            </span>
          </button>
          <span className={`series-toggle ${expanded ? 'open' : ''}`} aria-hidden="true">
            <ChevronDown aria-hidden="true" />
          </span>
        </article>
        {expanded && (
          <div className="series-volumes">
            {group.books.map(({ book }) => renderBook(book))}
          </div>
        )}
      </div>
    )
  }

  return (
    <main className="library-shell">
      <header className="library-header">
        <div>
          <span className="library-kicker">{t('libraryKicker')}</span>
          <h1>{t('libraryTitle')}</h1>
        </div>
        <div className="library-header-actions">
          <button
            className="icon-button library-settings"
            type="button"
            aria-label={t('openSettings')}
            title={t('openSettings')}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 aria-hidden="true" />
          </button>
          <button
            className="icon-button library-add"
            type="button"
            aria-label={t('importEpub')}
            title={t('importEpub')}
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
      </header>

      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept=".epub,.fb2,.txt,application/epub+zip,text/plain"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onImport(file)
          event.target.value = ''
        }}
      />

      {error && <div className="library-error" role="alert">{error}</div>}

      {books.length === 0 ? (
        <section className="empty-library">
          <div className="empty-book-mark"><BookOpen aria-hidden="true" /></div>
          <h2>{t('emptyTitle')}</h2>
          <p>{t('emptyDescription')}</p>
          <button className="primary-action" type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Upload aria-hidden="true" />
            {t('chooseEpub')}
          </button>
        </section>
      ) : (
        <section className="library-content" aria-label={t('importedBooks')}>
          <div className="library-section-heading">
            <span>{t('myBooks')}</span>
            <span>{books.length}</span>
          </div>
          <div className="book-list">
            {items.map((item) => item.type === 'book' ? renderBook(item.book) : renderGroup(item.group))}
          </div>
          <button className="secondary-import" type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Plus aria-hidden="true" /> {t('importAnother')}
          </button>
          {canInstall && (
            <button className="install-action" type="button" onClick={onInstall}>
              <Download aria-hidden="true" /> {t('installApp')}
            </button>
          )}
          <p className="storage-note">{t('storageNote')}</p>
        </section>
      )}

      {busy && (
        <div className="loading-cover" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <strong>{t('loadingTitle')}</strong>
          <span>{t('loadingHint')}</span>
        </div>
      )}

      {settingsOpen && (
        <AppSettingsSheet
          settings={settings}
          onChange={onSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {pendingDelete && (
        <div className="modal-backdrop" role="presentation" onClick={() => !deleting && setPendingDelete(undefined)}>
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="icon-button dialog-close" type="button" aria-label={t('close')} onClick={() => setPendingDelete(undefined)}>
              <X aria-hidden="true" />
            </button>
            <Trash2 className="dialog-symbol" aria-hidden="true" />
            <h2 id="delete-title">{t('deleteConfirmTitle')}</h2>
            <p>{t('deleteConfirmBody', { title: pendingDelete.title })}</p>
            <div className="dialog-actions">
              <button type="button" className="dialog-cancel" onClick={() => setPendingDelete(undefined)}>{t('cancel')}</button>
              <button type="button" className="dialog-danger" onClick={confirmDelete} disabled={deleting}>
                {deleting ? t('deleting') : t('delete')}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
