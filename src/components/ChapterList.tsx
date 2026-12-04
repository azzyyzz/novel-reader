import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpDown, Bookmark, Eye, EyeOff } from 'lucide-react'
import { formatSections, useT } from '@/lib/i18n'
import type { ParsedBook, ReaderProgress } from '@/types/reader'
import { BookCover } from './BookCover'

interface ChapterListProps {
  book: ParsedBook
  currentIndex: number
  progress: ReaderProgress
  onBack: () => void
  onSelect: (index: number) => void
  onToggleBookmark: (index: number) => void
}

export function ChapterList({
  book,
  currentIndex,
  progress,
  onBack,
  onSelect,
  onToggleBookmark,
}: ChapterListProps) {
  const t = useT()
  const [ascending, setAscending] = useState(false)
  const currentRef = useRef<HTMLDivElement>(null)
  const indexes = useMemo(() => {
    const values = book.chapters.map((_, index) => index)
    return ascending ? values : values.reverse()
  }, [ascending, book.chapters])

  useEffect(() => {
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <main className="chapter-list-view">
      <header className="reader-topbar chapter-list-topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label={t('backToReading')}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <h1>{t('chapterListTitle')}</h1>
      </header>

      <section className="chapter-book-summary">
        <BookCover cover={book.cover} title={book.title} />
        <div>
          <strong>{book.seriesTitle ?? book.title}</strong>
          <span>{book.title}</span>
          <small>{formatSections(book.chapters.length)}</small>
        </div>
      </section>

      <div className="chapter-sort-row">
        <button type="button" className="sort-button" onClick={() => setAscending((value) => !value)} aria-label={ascending ? t('sortLastFirst') : t('sortFirstFirst')}>
          <ArrowUpDown aria-hidden="true" />
          <span>{t('sortLabel')}</span>
          <small>{ascending ? '1 → 9' : '9 → 1'}</small>
        </button>
      </div>

      <section className="chapters" aria-label={t('bookChapters')}>
        {indexes.map((index) => {
          const chapter = book.chapters[index]
          const current = index === currentIndex
          const bookmarked = progress.bookmarks.includes(index)
          const visited = progress.visited.includes(index)
          return (
            <div
              className={`chapter-row ${current ? 'current' : ''}`}
              key={`${chapter.href}-${index}`}
              ref={current ? currentRef : undefined}
            >
              <button className="chapter-open" type="button" onClick={() => onSelect(index)}>
                <span className="chapter-state" aria-label={visited ? t('seen') : t('unseen')}>
                  {visited ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                </span>
                <span className="chapter-row-copy">
                  <strong>{chapter.title}</strong>
                  <small>{current ? t('currentChapter') : visited ? t('seen') : t('sectionNumber', { n: index + 1 })}</small>
                </span>
              </button>
              <button
                className={`icon-button chapter-bookmark ${bookmarked ? 'active' : ''}`}
                type="button"
                aria-label={bookmarked ? t('removeBookmarkFor', { title: chapter.title }) : t('addBookmarkFor', { title: chapter.title })}
                aria-pressed={bookmarked}
                onClick={() => onToggleBookmark(index)}
              >
                <Bookmark aria-hidden="true" fill={bookmarked ? 'currentColor' : 'none'} />
              </button>
            </div>
          )
        })}
      </section>
    </main>
  )
}
