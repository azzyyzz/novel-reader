import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, ChevronDown, Download, Folder, Plus, Settings2, Trash2, Upload, X } from 'lucide-react'
import { formatBookCount, formatSections, useLanguage, useT } from '@/lib/i18n'
import { detectSeriesFromTitle, normalizeSeriesKey } from '@/lib/series'
import { getFolderFilter, getProgress, saveFolderFilter } from '@/lib/storage'
import type { BookRecord, FolderFilter, LibrarySort, ReaderSettings } from '@/types/reader'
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
  onUpdateBook: (book: BookRecord) => Promise<void>
}

interface SeriesGroup {
  key: string
  title: string
  books: { book: BookRecord; volumeIndex?: number }[]
}

/** Sort keys are precomputed so books and series cards order uniformly. */
type LibraryItem =
  | { type: 'book'; book: BookRecord; recent: number; added: number; title: string }
  | { type: 'group'; group: SeriesGroup; recent: number; added: number; title: string }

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
  onUpdateBook,
}: LibraryProps) {
  const t = useT()
  const language = useLanguage()
  const inputRef = useRef<HTMLInputElement>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<BookRecord>()
  const [deleting, setDeleting] = useState(false)
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(new Set())
  const [folderFilter, setFolderFilterState] = useState<FolderFilter>(() => getFolderFilter())
  const [folderEdit, setFolderEdit] = useState<BookRecord>()
  const [newFolderName, setNewFolderName] = useState('')

  // The chosen folder persists across book → library navigation and reloads.
  const setFolderFilter = (filter: FolderFilter) => {
    setFolderFilterState(filter)
    saveFolderFilter(filter)
  }

  // Folders are derived from the books themselves; assigning a new name creates one.
  const folders = useMemo(() => {
    const names = new Set<string>()
    for (const book of books) {
      if (book.folder) names.add(book.folder)
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [books])

  // A filter pointing at a folder that no longer exists falls back to "all".
  const effectiveFilter: FolderFilter = useMemo(
    () => (folderFilter.type === 'folder' && !folders.includes(folderFilter.name)
      ? { type: 'all' }
      : folderFilter),
    [folderFilter, folders],
  )

  const visibleBooks = useMemo(() => {
    if (effectiveFilter.type === 'all') return books
    if (effectiveFilter.type === 'none') return books.filter((book) => !book.folder)
    return books.filter((book) => book.folder === effectiveFilter.name)
  }, [books, effectiveFilter])

  // Books sharing a series (by metadata or title heuristic) collapse into one card;
  // a series with a single volume renders as a normal book.
  const items = useMemo<LibraryItem[]>(() => {
    const toBookItem = (book: BookRecord): LibraryItem => ({
      type: 'book' as const,
      book,
      recent: book.lastOpenedAt,
      added: book.addedAt,
      title: book.title,
    })
    const sortItems = (list: LibraryItem[], sort: LibrarySort) => {
      if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title))
      else if (sort === 'added') list.sort((a, b) => b.added - a.added)
      else list.sort((a, b) => b.recent - a.recent)
      return list
    }
    if (!settings.groupSeriesEnabled) {
      return sortItems(visibleBooks.map(toBookItem), settings.librarySort)
    }
    const bySeries = new Map<string, { title: string; books: SeriesGroup['books'] }>()
    for (const book of visibleBooks) {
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
    const result: LibraryItem[] = visibleBooks
      .filter((book) => !groupedIds.has(book.id))
      .map(toBookItem)
    for (const group of groups) {
      result.push({
        type: 'group',
        group,
        recent: Math.max(...group.books.map(({ book }) => book.lastOpenedAt)),
        added: Math.max(...group.books.map(({ book }) => book.addedAt)),
        title: group.title,
      })
    }
    return sortItems(result, settings.librarySort)
  }, [visibleBooks, settings.groupSeriesEnabled, settings.librarySort])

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

  useEffect(() => {
    if (!folderEdit) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFolderEdit(undefined)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [folderEdit])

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

  const assignFolder = async (book: BookRecord, folder: string | undefined) => {
    const next = { ...book }
    if (folder) next.folder = folder
    else delete next.folder
    try {
      await onUpdateBook(next)
      setFolderEdit(undefined)
      setNewFolderName('')
    } catch {
      // App surfaces the storage error; keep the dialog open so the choice is not lost.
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
          className={`icon-button folder-book-button ${book.folder ? 'assigned' : ''}`}
          type="button"
          aria-label={t('changeFolderAria', { title: book.title })}
          title={book.folder ?? t('changeFolderTitle')}
          onClick={() => { setFolderEdit(book); setNewFolderName('') }}
          disabled={busy}
        >
          <Folder aria-hidden="true" />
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
            <div className="library-heading-tools">
              <select
                className="library-sort"
                aria-label={t('sortBy')}
                value={settings.librarySort}
                onChange={(event) =>
                  onSettingsChange({ ...settings, librarySort: event.target.value as LibrarySort })}
              >
                <option value="recent">{t('sortRecent')}</option>
                <option value="title">{t('sortTitle')}</option>
                <option value="added">{t('sortAdded')}</option>
              </select>
              <span>{visibleBooks.length}</span>
            </div>
          </div>
          {folders.length > 0 && (
            <div className="folder-chips" role="group" aria-label={t('foldersLabel')}>
              <button
                type="button"
                className={`folder-chip ${effectiveFilter.type === 'all' ? 'selected' : ''}`}
                aria-pressed={effectiveFilter.type === 'all'}
                onClick={() => setFolderFilter({ type: 'all' })}
              >
                {t('allBooks')}
              </button>
              <button
                type="button"
                className={`folder-chip ${effectiveFilter.type === 'none' ? 'selected' : ''}`}
                aria-pressed={effectiveFilter.type === 'none'}
                onClick={() => setFolderFilter({ type: 'none' })}
              >
                {t('unsorted')}
              </button>
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  className={`folder-chip ${effectiveFilter.type === 'folder' && effectiveFilter.name === folder ? 'selected' : ''}`}
                  aria-pressed={effectiveFilter.type === 'folder' && effectiveFilter.name === folder}
                  onClick={() => setFolderFilter({ type: 'folder', name: folder })}
                >
                  {folder}
                </button>
              ))}
            </div>
          )}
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

      {folderEdit && (
        <div className="modal-backdrop" role="presentation" onClick={() => setFolderEdit(undefined)}>
          <section
            className="confirm-dialog folder-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="folder-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="icon-button dialog-close" type="button" aria-label={t('close')} onClick={() => setFolderEdit(undefined)}>
              <X aria-hidden="true" />
            </button>
            <Folder className="dialog-symbol" aria-hidden="true" />
            <h2 id="folder-title">{t('folderDialogTitle', { title: folderEdit.title })}</h2>
            <div className="folder-options">
              <button
                type="button"
                className={`folder-option ${!folderEdit.folder ? 'current' : ''}`}
                onClick={() => assignFolder(folderEdit, undefined)}
              >
                <span>{t('unsorted')}</span>
                {!folderEdit.folder && <Check aria-hidden="true" />}
              </button>
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  className={`folder-option ${folderEdit.folder === folder ? 'current' : ''}`}
                  onClick={() => assignFolder(folderEdit, folder)}
                >
                  <span>{folder}</span>
                  {folderEdit.folder === folder && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
            <form
              className="folder-new-row"
              onSubmit={(event) => {
                event.preventDefault()
                const name = newFolderName.trim()
                if (name) void assignFolder(folderEdit, name)
              }}
            >
              <input
                type="text"
                value={newFolderName}
                maxLength={60}
                placeholder={t('newFolderPlaceholder')}
                aria-label={t('newFolderPlaceholder')}
                onChange={(event) => setNewFolderName(event.target.value)}
              />
              <button type="submit" disabled={!newFolderName.trim()}>{t('addFolder')}</button>
            </form>
          </section>
        </div>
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
