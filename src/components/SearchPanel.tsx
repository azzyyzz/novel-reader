import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Search, X } from 'lucide-react'
import { formatMatches, useT } from '@/lib/i18n'
import { MIN_QUERY_LENGTH, searchChapters } from '@/lib/search'
import type { ParsedBook } from '@/types/reader'

interface SearchPanelProps {
  book: ParsedBook
  onBack: () => void
  onSelect: (chapterIndex: number, query: string) => void
}

export function SearchPanel({ book, onBack, onSelect }: SearchPanelProps) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const results = useMemo(() => searchChapters(book.chapters, debounced), [book.chapters, debounced])
  const tooShort = query.trim().length > 0 && query.trim().length < MIN_QUERY_LENGTH

  return (
    <main className="search-panel">
      <header className="reader-topbar search-topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label={t('backToReading')}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <div className="search-input-wrap">
          <Search aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchBook')}
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {query && (
            <button className="icon-button search-clear" type="button" onClick={() => setQuery('')} aria-label={t('clearSearch')}>
              <X aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <section className="search-results" aria-label={t('searchBook')}>
        {tooShort && <p className="search-empty">{t('searchTooShort')}</p>}
        {!tooShort && debounced.trim().length >= MIN_QUERY_LENGTH && results.length === 0 && (
          <p className="search-empty">{t('searchNoResults')}</p>
        )}
        {results.map((result) => (
          <button
            className="search-result"
            key={result.chapterIndex}
            type="button"
            onClick={() => onSelect(result.chapterIndex, debounced.trim())}
          >
            <span className="search-result-head">
              <strong>{result.title}</strong>
              <small>{formatMatches(result.count)}</small>
            </span>
            <span className="search-snippet">
              {result.snippet.slice(0, result.matchStart)}
              <mark>{result.snippet.slice(result.matchStart, result.matchEnd)}</mark>
              {result.snippet.slice(result.matchEnd)}
            </span>
          </button>
        ))}
      </section>
    </main>
  )
}
