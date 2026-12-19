import { useEffect, useState } from 'react'
import './App.css'
import { Library } from '@/components/Library'
import { Reader } from '@/components/Reader'
import { applyAppTheme } from '@/lib/appTheme'
import { useT } from '@/lib/i18n'
import { isSupportedFile, parseBook } from '@/lib/parse'
import {
  deleteBook,
  getBooks,
  getProgress,
  getSettings,
  makeBookId,
  saveBook,
  saveSettings,
} from '@/lib/storage'
import type { BookRecord, ParsedBook, ReaderProgress, ReaderSettings } from '@/types/reader'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface CurrentBook {
  record: BookRecord
  parsed: ParsedBook
  progress: ReaderProgress
}

export default function App() {
  const t = useT()
  const [books, setBooks] = useState<BookRecord[]>([])
  const [current, setCurrent] = useState<CurrentBook>()
  const [settings, setSettings] = useState<ReaderSettings>(() => getSettings())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent>()

  useEffect(() => {
    applyAppTheme(settings.theme)
  }, [settings.theme])

  useEffect(() => {
    getBooks().then(setBooks).catch(() => setError(t('errorReadLibrary')))
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onInstallPrompt)
  }, [t])

  const refreshBooks = async () => {
    setBooks(await getBooks())
  }

  const openParsedBook = async (record: BookRecord, parsed: ParsedBook) => {
    const openedRecord = { ...record, lastOpenedAt: Date.now() }
    await saveBook(openedRecord)
    const savedProgress = getProgress(record.id)
    if (savedProgress.updatedAt === 0 && parsed.startChapterIndex > 0) {
      savedProgress.chapterIndex = parsed.startChapterIndex
      savedProgress.scrollRatio = 0
    }
    setCurrent({ record: openedRecord, parsed, progress: savedProgress })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const importBook = async (file: File) => {
    setError('')
    if (!isSupportedFile(file.name)) {
      setError(t('errorUnsupportedFormat'))
      return
    }
    if (file.size > 150 * 1024 * 1024) {
      setError(t('errorTooLarge'))
      return
    }
    setBusy(true)
    try {
      const parsed = await parseBook(file, file.name)
      const now = Date.now()
      const record: BookRecord = {
        id: makeBookId(),
        title: parsed.title,
        fileName: file.name,
        file,
        cover: parsed.cover,
        chapterCount: parsed.chapters.length,
        addedAt: now,
        lastOpenedAt: now,
        seriesTitle: parsed.seriesTitle,
        volumeIndex: parsed.volumeIndex,
        volumeLabel: parsed.volumeLabel,
      }
      await saveBook(record)
      await openParsedBook(record, parsed)
      await refreshBooks()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t('errorImport')
      setError(message.includes('quota') || message.includes('квот')
        ? t('errorQuota')
        : message)
    } finally {
      setBusy(false)
    }
  }

  const openBook = async (book: BookRecord) => {
    setBusy(true)
    setError('')
    try {
      const parsed = await parseBook(book.file, book.fileName)
      await openParsedBook(book, parsed)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errorOpenBook'))
    } finally {
      setBusy(false)
    }
  }

  const removeBook = async (book: BookRecord) => {
    try {
      await deleteBook(book.id)
      await refreshBooks()
    } catch {
      setError(t('errorDeleteBook'))
      throw new Error('Delete failed')
    }
  }

  const updateBook = async (book: BookRecord) => {
    try {
      await saveBook(book)
      await refreshBooks()
    } catch {
      setError(t('errorStorage'))
      throw new Error('Update failed')
    }
  }

  const updateSettings = (next: ReaderSettings) => {
    setSettings(next)
    saveSettings(next)
  }

  const install = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(undefined)
  }

  if (current) {
    return (
      <Reader
        record={current.record}
        book={current.parsed}
        initialProgress={current.progress}
        settings={settings}
        onSettingsChange={updateSettings}
        onBack={async () => {
          setCurrent(undefined)
          window.scrollTo({ top: 0, behavior: 'instant' })
          await refreshBooks()
        }}
      />
    )
  }

  return (
    <Library
      books={books}
      busy={busy}
      error={error}
      canInstall={Boolean(installPrompt)}
      settings={settings}
      onSettingsChange={updateSettings}
      onInstall={install}
      onImport={importBook}
      onOpen={openBook}
      onDelete={removeBook}
      onUpdateBook={updateBook}
    />
  )
}
