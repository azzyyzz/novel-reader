import { useEffect, useRef, useState } from 'react'
import { BookOpen, Download, Moon, Plus, Sun, Trash2, Upload, X } from 'lucide-react'
import { toggleAppTheme, useAppTheme } from '@/lib/appTheme'
import { formatSections, setLanguage, useLanguage, useT } from '@/lib/i18n'
import { getProgress } from '@/lib/storage'
import type { BookRecord } from '@/types/reader'
import { BookCover } from './BookCover'

interface LibraryProps {
  books: BookRecord[]
  busy: boolean
  error: string
  canInstall: boolean
  onInstall: () => void
  onImport: (file: File) => void
  onOpen: (book: BookRecord) => void
  onDelete: (book: BookRecord) => Promise<void>
}

export function Library({
  books,
  busy,
  error,
  canInstall,
  onInstall,
  onImport,
  onOpen,
  onDelete,
}: LibraryProps) {
  const t = useT()
  const language = useLanguage()
  const appTheme = useAppTheme()
  const inputRef = useRef<HTMLInputElement>(null)
  const [pendingDelete, setPendingDelete] = useState<BookRecord>()
  const [deleting, setDeleting] = useState(false)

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

  return (
    <main className="library-shell">
      <header className="library-header">
        <div>
          <span className="library-kicker">{t('libraryKicker')}</span>
          <h1>{t('libraryTitle')}</h1>
        </div>
        <div className="library-header-actions">
          <div className="language-switch" role="group" aria-label={t('languageLabel')}>
            <button
              type="button"
              className={language === 'ru' ? 'selected' : ''}
              aria-pressed={language === 'ru'}
              onClick={() => setLanguage('ru')}
            >
              RU
            </button>
            <button
              type="button"
              className={language === 'en' ? 'selected' : ''}
              aria-pressed={language === 'en'}
              onClick={() => setLanguage('en')}
            >
              EN
            </button>
          </div>
          <button
            className="icon-button library-theme-toggle"
            type="button"
            aria-label={appTheme === 'dark' ? t('switchToLight') : t('switchToDark')}
            title={appTheme === 'dark' ? t('switchToLight') : t('switchToDark')}
            onClick={toggleAppTheme}
          >
            {appTheme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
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
        accept=".epub,application/epub+zip"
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
            {books.map((book) => {
              const progress = getProgress(book.id)
              const hasProgress = progress.updatedAt > 0
              const calculatedPercent = Math.round(
                ((progress.chapterIndex + progress.scrollRatio) / Math.max(1, book.chapterCount)) * 100,
              )
              const percent = hasProgress ? Math.max(1, Math.min(100, calculatedPercent)) : 0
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
            })}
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
