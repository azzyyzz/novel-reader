import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  Copy,
  Info,
  ListOrdered,
  Search,
  Settings2,
  X,
} from 'lucide-react'
import { useLanguage, useT } from '@/lib/i18n'
import { saveProgress } from '@/lib/storage'
import type { BookRecord, ParsedBook, ReaderProgress, ReaderSettings } from '@/types/reader'
import { BookCover } from './BookCover'
import { ChapterList } from './ChapterList'
import { SearchPanel } from './SearchPanel'
import { SettingsSheet } from './SettingsSheet'

/** Assumed silent-reading speed for the time-left estimate (~150–170 wpm for fiction). */
const CHARS_PER_MINUTE = 1000

interface ReaderProps {
  record: BookRecord
  book: ParsedBook
  initialProgress: ReaderProgress
  settings: ReaderSettings
  onSettingsChange: (settings: ReaderSettings) => void
  onBack: () => void
}

export function Reader({
  record,
  book,
  initialProgress,
  settings,
  onSettingsChange,
  onBack,
}: ReaderProps) {
  const t = useT()
  const language = useLanguage()
  const safeInitialChapter = Math.min(book.chapters.length - 1, Math.max(0, initialProgress.chapterIndex))
  const [chapterIndex, setChapterIndex] = useState(safeInitialChapter)
  const [progress, setProgress] = useState<ReaderProgress>({
    ...initialProgress,
    chapterIndex: safeInitialChapter,
    visited: Array.from(new Set([...initialProgress.visited, safeInitialChapter])),
  })
  const [view, setView] = useState<'reader' | 'chapters' | 'search'>('reader')
  const [controlsVisible, setControlsVisible] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [viewerImage, setViewerImage] = useState<{ src: string; alt: string } | null>(null)
  const [viewerZoomed, setViewerZoomed] = useState(false)
  const [searchNonce, setSearchNonce] = useState(0)
  const [toast, setToast] = useState('')
  const contentRef = useRef<HTMLElement>(null)
  const restoreRatioRef = useRef(initialProgress.chapterIndex === safeInitialChapter ? initialProgress.scrollRatio : 0)
  const restoringRef = useRef(true)
  const pendingFragmentRef = useRef<string | undefined>(undefined)
  // Search jump: pendingSearchRef suppresses the ratio restore; searchHitRef
  // carries the query to the highlight effect (they settle in different frames).
  const pendingSearchRef = useRef<string | undefined>(undefined)
  const searchHitRef = useRef<string | undefined>(undefined)
  // Live per-chapter scroll positions, mirrored into progress on chapter switches.
  const positionsRef = useRef<Record<number, number>>({ ...initialProgress.positions })
  // Full-screen layers that got a history entry, so the system back gesture closes them.
  const overlayRef = useRef<'chapters' | 'image' | 'search' | null>(null)
  const lastScrollRef = useRef(0)
  const lastSaveRef = useRef(0)
  const chapter = book.chapters[chapterIndex]

  const updateProgress = useCallback((updater: (current: ReaderProgress) => ReaderProgress) => {
    setProgress((current) => {
      const next = updater(current)
      saveProgress(record.id, next)
      return next
    })
  }, [record.id])

  const showToast = useCallback((message: string) => {
    setToast(message)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    document.title = `${chapter.title} — ${book.seriesTitle ?? book.title}`
    return () => { document.title = t('appTitle') }
  }, [book.seriesTitle, book.title, chapter.title, language, t])

  useLayoutEffect(() => {
    if (view === 'reader' && contentRef.current) {
      contentRef.current.innerHTML = chapter.html
    }
  }, [chapter.html, view])

  useEffect(() => {
    if (view !== 'reader') return
    restoringRef.current = true
    updateProgress((current) => ({
      ...current,
      chapterIndex,
      scrollRatio: restoreRatioRef.current,
      visited: Array.from(new Set([...current.visited, chapterIndex])),
    }))

    let restored = false
    let secondFrame = 0
    const restore = () => {
      if (restored) return
      restored = true
      window.clearTimeout(timer)
      if (pendingFragmentRef.current) {
        const original = pendingFragmentRef.current
        pendingFragmentRef.current = undefined
        const safe = original.replace(/[^a-zA-Z0-9_-]/g, '-')
        document.getElementById(`epub-${chapterIndex}-${safe}`)?.scrollIntoView({ block: 'start' })
      } else if (pendingSearchRef.current) {
        // A search jump owns the scroll; the highlight effect scrolls to the hit.
        pendingSearchRef.current = undefined
      } else {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        window.scrollTo({ top: Math.min(maxScroll, Math.max(0, restoreRatioRef.current * maxScroll)), behavior: 'instant' })
      }
      lastScrollRef.current = window.scrollY
      window.setTimeout(() => { restoringRef.current = false }, 180)
    }
    const frame = requestAnimationFrame(() => { secondFrame = requestAnimationFrame(restore) })
    const timer = window.setTimeout(restore, 500)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(secondFrame)
      window.clearTimeout(timer)
    }
  }, [chapterIndex, view, updateProgress])

  useEffect(() => {
    const onScroll = () => {
      if (restoringRef.current || view !== 'reader') return
      const currentY = window.scrollY
      const delta = currentY - lastScrollRef.current
      if (Math.abs(delta) > 18) {
        if (delta > 0 && currentY > 180) setControlsVisible(false)
        if (delta < 0) setControlsVisible(true)
        lastScrollRef.current = currentY
      }
      const now = Date.now()
      if (now - lastSaveRef.current < 250) return
      lastSaveRef.current = now
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = Math.min(1, Math.max(0, currentY / maxScroll))
      updateProgress((current) => ({ ...current, chapterIndex, scrollRatio: ratio }))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [chapterIndex, updateProgress, view])

  useEffect(() => {
    const root = contentRef.current
    if (!root || view !== 'reader') return
    let active = true
    const objectUrls: string[] = []
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img[data-epub-src]'))
    for (const image of images) {
      const path = image.dataset.epubSrc
      if (!path) continue
      book.loadResource(path).then((blob) => {
        if (!active || !blob) return
        const url = URL.createObjectURL(blob)
        objectUrls.push(url)
        image.src = url
        image.addEventListener('load', () => image.classList.add('loaded'), { once: true })
      }).catch(() => {
        image.alt = t('imageLoadFailed')
        image.classList.add('image-error')
      })
    }
    return () => {
      active = false
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [book, chapter.html, chapterIndex, view, t])

  useEffect(() => {
    if (!infoOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInfoOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [infoOpen])

  // System back gesture (popstate) closes the open full-screen layer instead of leaving the book.
  useEffect(() => {
    const onPopState = () => {
      const overlay = overlayRef.current
      if (!overlay) return
      overlayRef.current = null
      if (overlay === 'image') setViewerImage(null)
      else setView('reader')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Never leave a stale overlay entry behind when the reader unmounts.
  useEffect(() => () => {
    if (overlayRef.current) window.history.back()
  }, [])

  const openChapterList = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    restoreRatioRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll))
    window.history.pushState({ novelReaderOverlay: 'chapters' }, '')
    overlayRef.current = 'chapters'
    setView('chapters')
  }

  const closeChapterList = useCallback(() => {
    if (overlayRef.current === 'chapters') {
      overlayRef.current = null
      window.history.back()
    }
    setView('reader')
  }, [])

  const openSearch = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    restoreRatioRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll))
    window.history.pushState({ novelReaderOverlay: 'search' }, '')
    overlayRef.current = 'search'
    setView('search')
  }

  const closeSearch = useCallback(() => {
    if (overlayRef.current === 'search') {
      overlayRef.current = null
      window.history.back()
    }
    setView('reader')
  }, [])

  const openViewer = (image: HTMLImageElement) => {
    window.history.pushState({ novelReaderOverlay: 'image' }, '')
    overlayRef.current = 'image'
    setViewerZoomed(false)
    setViewerImage({ src: image.currentSrc || image.src, alt: image.alt })
  }

  const closeViewer = useCallback(() => {
    if (overlayRef.current === 'image') {
      overlayRef.current = null
      window.history.back()
    }
    setViewerImage(null)
  }, [])

  useEffect(() => {
    if (!viewerImage) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeViewer()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [viewerImage, closeViewer])

  // Keep the screen on while reading. The browser auto-releases the lock when the
  // tab hides, so re-acquire it when the tab becomes visible again.
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    const acquire = () => {
      navigator.wakeLock.request('screen').then((lock) => {
        if (document.visibilityState !== 'visible') {
          lock.release().catch(() => {})
          return
        }
        sentinel = lock
        lock.addEventListener('release', () => {
          if (sentinel === lock) sentinel = null
        })
      }).catch(() => {})
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !sentinel) acquire()
    }
    acquire()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      sentinel?.release().catch(() => {})
      sentinel = null
    }
  }, [])

  // After a search jump, wraps the first occurrence in a <mark> and scrolls to it.
  useEffect(() => {
    if (view !== 'reader') return
    const query = searchHitRef.current
    if (!query) return
    searchHitRef.current = undefined
    const frame = requestAnimationFrame(() => {
      const root = contentRef.current
      if (!root) return
      const needle = query.toLowerCase()
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let node = walker.nextNode()
      while (node) {
        const text = node.textContent ?? ''
        const at = text.toLowerCase().indexOf(needle)
        if (at >= 0) {
          const range = document.createRange()
          range.setStart(node, at)
          range.setEnd(node, at + needle.length)
          const mark = document.createElement('mark')
          mark.className = 'search-hit'
          range.surroundContents(mark)
          mark.scrollIntoView({ block: 'center' })
          break
        }
        node = walker.nextNode()
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [chapterIndex, view, searchNonce])

  const goToChapter = useCallback((index: number, fragment?: string) => {
    const nextIndex = Math.min(book.chapters.length - 1, Math.max(0, index))
    restoreRatioRef.current = 0
    pendingFragmentRef.current = fragment
    setView('reader')
    setControlsVisible(true)
    if (nextIndex === chapterIndex) {
      if (fragment) {
        const safe = fragment.replace(/[^a-zA-Z0-9_-]/g, '-')
        document.getElementById(`epub-${chapterIndex}-${safe}`)?.scrollIntoView({ block: 'start' })
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }
    // Remember where the outgoing chapter was left, and resume the target chapter
    // at its own saved position (unless a fragment link overrides it).
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const leavingRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
    positionsRef.current = { ...positionsRef.current, [chapterIndex]: leavingRatio }
    updateProgress((current) => ({ ...current, positions: positionsRef.current }))
    if (fragment === undefined) restoreRatioRef.current = positionsRef.current[nextIndex] ?? 0
    window.scrollTo({ top: 0, behavior: 'instant' })
    setChapterIndex(nextIndex)
  }, [book.chapters.length, chapterIndex, updateProgress])

  const handleSearchSelect = (index: number, query: string) => {
    pendingSearchRef.current = query
    searchHitRef.current = query
    setSearchNonce((nonce) => nonce + 1)
    closeSearch()
    if (index !== chapterIndex) goToChapter(index)
  }

  const toggleBookmark = (index = chapterIndex) => {
    const exists = progress.bookmarks.includes(index)
    updateProgress((current) => ({
      ...current,
      bookmarks: exists
        ? current.bookmarks.filter((item) => item !== index)
        : [...current.bookmarks, index],
    }))
    showToast(exists ? t('bookmarkRemoved') : t('bookmarkAdded'))
  }

  const copyChapter = async () => {
    const text = `${chapter.title}\n\n${new DOMParser().parseFromString(chapter.html, 'text/html').body.textContent ?? ''}`
    try {
      await navigator.clipboard.writeText(text)
      showToast(t('chapterCopied'))
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const copied = document.execCommand('copy')
      textarea.remove()
      showToast(copied ? t('chapterCopied') : t('copyFailed'))
    }
  }

  // Resolves an internal book link to a chapter index, honoring fragment-split chapters:
  // exact "file#fragment" href → chapter containing the (sanitized) anchor id →
  // whole-file href → first chapter of that file.
  const findLinkTarget = (path: string, fragment?: string): { index: number; fragment?: string } | undefined => {
    if (fragment) {
      const exact = book.chapters.findIndex((item) => item.href === `${path}#${fragment}`)
      if (exact >= 0) return { index: exact }
      const safe = fragment.replace(/[^a-zA-Z0-9_-]/g, '-')
      const containing = book.chapters.findIndex((item, idx) =>
        item.href.split('#')[0] === path && item.html.includes(`id="epub-${idx}-${safe}"`))
      if (containing >= 0) return { index: containing, fragment }
    }
    const whole = book.chapters.findIndex((item) => item.href === path)
    if (whole >= 0) return { index: whole, fragment }
    const inFile = book.chapters.findIndex((item) => item.href.split('#')[0] === path)
    if (inFile >= 0) return { index: inFile, fragment }
    return undefined
  }

  const handleContentClick = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    const anchor = target.closest('a')
    if (anchor) {
      const internalPath = anchor.dataset.epubTarget
      if (internalPath) {
        event.preventDefault()
        const resolved = findLinkTarget(internalPath, anchor.dataset.epubFragment)
        if (resolved) goToChapter(resolved.index, resolved.fragment)
        else showToast(t('notInReadingOrder'))
      }
      return
    }
    const image = target.closest('img')
    if (image?.src) {
      openViewer(image)
      return
    }
    if (target.closest('button, input, select, textarea') || window.getSelection()?.toString()) return
    if (settings.tapZonesEnabled) {
      const zoneWidth = window.innerWidth * 0.25
      if (event.clientX <= zoneWidth) {
        if (chapterIndex > 0) {
          goToChapter(chapterIndex - 1)
          return
        }
      } else if (event.clientX >= window.innerWidth - zoneWidth) {
        if (chapterIndex < book.chapters.length - 1) {
          goToChapter(chapterIndex + 1)
          return
        }
      }
    }
    setControlsVisible((visible) => !visible)
  }

  const handleContentKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    const anchor = (event.target as HTMLElement).closest('a[data-epub-target]')
    if (!anchor) return
    event.preventDefault()
    const resolved = findLinkTarget(
      anchor.getAttribute('data-epub-target')!,
      anchor.getAttribute('data-epub-fragment') ?? undefined,
    )
    if (resolved) goToChapter(resolved.index, resolved.fragment)
  }

  const bookmarked = progress.bookmarks.includes(chapterIndex)
  const overallPercent = Math.round(((chapterIndex + progress.scrollRatio) / book.chapters.length) * 100)
  const chapterPercent = Math.round(progress.scrollRatio * 100)
  const charactersLeft = Math.round(chapter.characterCount * (1 - progress.scrollRatio))
  const minutesLeft = Math.max(1, Math.ceil(charactersLeft / CHARS_PER_MINUTE))
  const shortChapterTitle = chapter.title.match(/^(?:Глава|Chapter)\s+\d+/i)?.[0] ?? chapter.title
  const subtitle = `${book.volumeLabel ? `${book.volumeLabel} ` : ''}${shortChapterTitle}`
  const readerStyle = {
    '--reader-font-size': `${settings.fontSize}px`,
    '--reader-line-height': settings.lineHeight,
  } as CSSProperties

  if (view === 'search') {
    return (
      <div className={`reader-app theme-${settings.theme}`}>
        <SearchPanel book={book} onBack={closeSearch} onSelect={handleSearchSelect} />
      </div>
    )
  }

  if (view === 'chapters') {
    return (
      <div className={`reader-app theme-${settings.theme}`}>
        <ChapterList
          book={book}
          currentIndex={chapterIndex}
          progress={progress}
          onBack={closeChapterList}
          onSelect={(index) => {
            closeChapterList()
            goToChapter(index)
          }}
          onToggleBookmark={toggleBookmark}
        />
      </div>
    )
  }

  return (
    <div className={`reader-app theme-${settings.theme} font-${settings.font} align-${settings.align}`} style={readerStyle}>
      <header className={`reader-topbar reading-topbar ${controlsVisible ? '' : 'controls-hidden'}`}>
        <button className="icon-button" type="button" onClick={onBack} aria-label={t('backToLibrary')}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <div className="reading-book-heading">
          <strong>{book.seriesTitle ?? book.title}</strong>
          <span>{subtitle}</span>
        </div>
        <button className="icon-button topbar-action" type="button" onClick={openSearch} aria-label={t('searchBook')} title={t('searchBook')}>
          <Search aria-hidden="true" />
        </button>
        <button className="icon-button topbar-action" type="button" onClick={copyChapter} aria-label={t('copyChapter')} title={t('copyChapter')}>
          <Copy aria-hidden="true" />
        </button>
        <button className="icon-button topbar-action" type="button" onClick={() => setInfoOpen(true)} aria-label={t('bookInfo')} title={t('bookInfo')}>
          <Info aria-hidden="true" />
        </button>
      </header>

      <article className="reader-page">
        <h1 className="chapter-title">{chapter.title}</h1>
        <section
          ref={contentRef}
          className="reader-content"
          aria-label={chapter.title}
          onClick={handleContentClick}
          onKeyDown={handleContentKeyDown}
        />

        <nav className="end-chapter-navigation" aria-label={t('chapterNavigation')}>
          <button type="button" onClick={() => goToChapter(chapterIndex - 1)} disabled={chapterIndex === 0}>
            <ArrowLeft aria-hidden="true" />
            <span>{t('prevChapter')}</span>
          </button>
          <button type="button" onClick={() => goToChapter(chapterIndex + 1)} disabled={chapterIndex === book.chapters.length - 1}>
            <span>{t('nextChapter')}</span>
            <ArrowRight aria-hidden="true" />
          </button>
        </nav>
        <div className="end-of-chapter">
          <BookOpen aria-hidden="true" />
          <span>{t('ofCount', { x: chapterIndex + 1, y: book.chapters.length })}</span>
        </div>
      </article>

      <nav className={`reader-bottom-bar ${controlsVisible ? '' : 'controls-hidden'} ${settings.hudEnabled ? '' : 'no-hud'}`} aria-label={t('readerBar')}>
        <button type="button" onClick={() => goToChapter(chapterIndex - 1)} disabled={chapterIndex === 0} aria-label={t('prevChapter')}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" onClick={openChapterList} aria-label={t('chapterListTitle')}>
          <ListOrdered aria-hidden="true" />
        </button>
        <button type="button" className={bookmarked ? 'bookmark-active' : ''} onClick={() => toggleBookmark()} aria-label={bookmarked ? t('removeBookmark') : t('addBookmark')} aria-pressed={bookmarked}>
          <Bookmark aria-hidden="true" fill={bookmarked ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={() => setSettingsOpen(true)} aria-label={t('readingSettings')}>
          <Settings2 aria-hidden="true" />
        </button>
        <button type="button" onClick={() => goToChapter(chapterIndex + 1)} disabled={chapterIndex === book.chapters.length - 1} aria-label={t('nextChapter')}>
          <ArrowRight aria-hidden="true" />
        </button>
      </nav>

      {settings.hudEnabled && (
        <div className="reading-hud" aria-hidden="true">
          <span>{chapterIndex + 1}/{book.chapters.length}</span>
          <span>{chapterPercent}%</span>
          {charactersLeft > 0 && <span>{t('timeLeft', { n: minutesLeft })}</span>}
        </div>
      )}

      {settingsOpen && (
        <SettingsSheet settings={settings} onChange={onSettingsChange} onClose={() => setSettingsOpen(false)} />
      )}

      {infoOpen && (
        <div className="modal-backdrop" onClick={() => setInfoOpen(false)} role="presentation">
          <section className="book-info-dialog" role="dialog" aria-modal="true" aria-labelledby="book-info-title" onClick={(event) => event.stopPropagation()}>
            <button className="icon-button dialog-close" type="button" onClick={() => setInfoOpen(false)} aria-label={t('closeInfo')}>
              <X aria-hidden="true" />
            </button>
            <BookCover cover={book.cover} title={book.title} />
            <div className="book-info-copy">
              <span className="library-kicker">{t('bookInfoKicker')}</span>
              <h2 id="book-info-title">{book.title}</h2>
              {book.author && <p>{book.author}</p>}
              <dl>
                <div><dt>{t('currentSection')}</dt><dd>{t('ofCount', { x: chapterIndex + 1, y: book.chapters.length })}</dd></div>
                <div><dt>{t('readPercent')}</dt><dd>{overallPercent}%</dd></div>
                <div><dt>{t('bookmarksCount')}</dt><dd>{progress.bookmarks.length}</dd></div>
                <div><dt>{t('formatLabel')}</dt><dd>{t('formatValue', { format: book.format })}</dd></div>
              </dl>
            </div>
          </section>
        </div>
      )}

      {viewerImage && (
        <div className="image-viewer" role="dialog" aria-modal="true" aria-label={t('imageViewer')} onClick={closeViewer}>
          <img
            src={viewerImage.src}
            alt={viewerImage.alt}
            className={viewerZoomed ? 'zoomed' : ''}
            onClick={(event) => {
              event.stopPropagation()
              setViewerZoomed((zoomed) => !zoomed)
            }}
          />
          <button className="icon-button image-viewer-close" type="button" onClick={closeViewer} aria-label={t('closeImageViewer')}>
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      {toast && (
        <div className="reader-toast" role="status" aria-live="polite">
          <Check aria-hidden="true" /> {toast}
        </div>
      )}
    </div>
  )
}
