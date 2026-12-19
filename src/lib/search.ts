import type { Chapter } from '@/types/reader'

export interface SearchResult {
  chapterIndex: number
  title: string
  count: number
  /** Snippet around the first match; [start, end) marks the hit inside it. */
  snippet: string
  matchStart: number
  matchEnd: number
}

export const MIN_QUERY_LENGTH = 2
const MAX_RESULTS = 60
const SNIPPET_RADIUS = 45

// Chapter texts are derived from sanitized HTML once per book and cached for
// the lifetime of the ParsedBook (the chapters array identity is stable).
const textCache = new WeakMap<Chapter[], string[]>()

export function bookTexts(chapters: Chapter[]): string[] {
  let texts = textCache.get(chapters)
  if (!texts) {
    texts = chapters.map((chapter) => {
      const doc = new DOMParser().parseFromString(chapter.html, 'text/html')
      return doc.body.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    })
    textCache.set(chapters, texts)
  }
  return texts
}

export function searchChapters(chapters: Chapter[], query: string): SearchResult[] {
  const needle = query.trim().toLowerCase()
  if (needle.length < MIN_QUERY_LENGTH) return []
  const texts = bookTexts(chapters)
  const results: SearchResult[] = []
  for (let index = 0; index < chapters.length; index += 1) {
    const haystack = texts[index].toLowerCase()
    let count = 0
    let firstAt = -1
    let at = haystack.indexOf(needle)
    while (at >= 0) {
      if (firstAt < 0) firstAt = at
      count += 1
      at = haystack.indexOf(needle, at + needle.length)
    }
    if (!count) continue
    const text = texts[index]
    const start = Math.max(0, firstAt - SNIPPET_RADIUS)
    const end = Math.min(text.length, firstAt + needle.length + SNIPPET_RADIUS)
    const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
    const offset = start > 0 ? 1 : 0
    results.push({
      chapterIndex: index,
      title: chapters[index].title,
      count,
      snippet,
      matchStart: firstAt - start + offset,
      matchEnd: firstAt - start + needle.length + offset,
    })
    if (results.length >= MAX_RESULTS) break
  }
  return results
}
