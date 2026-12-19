import { cleanTitle } from './epub'
import { t } from './i18n'
import { detectSeriesFromTitle } from './series'
import type { Chapter, ParsedBook } from '@/types/reader'

const CHUNK_SIZE = 150_000

const HEADING = /^(?:Глава|Chapter|Часть|Part)\s+[\dIVXLC]+[.:)]?.*$/i

async function decodeText(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    // Many TXT books are encoded in Windows-1251 rather than UTF-8.
    return new TextDecoder('windows-1251').decode(buffer)
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function paragraphsToHtml(paragraphs: string[]): string {
  return paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n')
}

function toChapter(title: string, paragraphs: string[], index: number): Chapter {
  return {
    href: `txt-${index}`,
    title,
    html: paragraphsToHtml(paragraphs),
    characterCount: paragraphs.join(' ').length,
  }
}

/** Splits a long heading-less text into equal chunks on paragraph boundaries. */
function splitBySize(paragraphs: string[]): Chapter[] {
  const chapters: Chapter[] = []
  let buffer: string[] = []
  let size = 0
  const flush = () => {
    if (!buffer.length) return
    chapters.push(toChapter(t('sectionNumber', { n: chapters.length + 1 }), buffer, chapters.length))
    buffer = []
    size = 0
  }
  for (const paragraph of paragraphs) {
    if (size + paragraph.length > CHUNK_SIZE && buffer.length) flush()
    buffer.push(paragraph)
    size += paragraph.length
  }
  flush()
  return chapters
}

export async function parseTxt(file: Blob, fileName = 'book.txt'): Promise<ParsedBook> {
  const text = await decodeText(file)
  const raw: { title: string; paragraphs: string[] }[] = []
  let current: { title: string; paragraphs: string[] } | undefined
  let paragraph: string[] = []

  const flushParagraph = () => {
    if (!paragraph.length) return
    if (!current) current = { title: '', paragraphs: [] }
    current.paragraphs.push(paragraph.join(' '))
    paragraph = []
  }
  const flushChapter = () => {
    flushParagraph()
    if (current && current.paragraphs.length) raw.push(current)
    current = undefined
  }

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (HEADING.test(trimmed) && trimmed.length <= 120) {
      flushChapter()
      current = { title: trimmed, paragraphs: [] }
    } else if (!trimmed) {
      flushParagraph()
    } else {
      paragraph.push(trimmed)
    }
  }
  flushChapter()

  if (!raw.length) throw new Error(t('errorNoChapters'))

  const hasHeadings = raw.length > 1 || raw[0].title !== ''
  const chapters = hasHeadings
    ? raw.map((chapter, index) =>
        toChapter(chapter.title || t('sectionNumber', { n: index + 1 }), chapter.paragraphs, index))
    : splitBySize(raw[0].paragraphs)

  const firstChapter = chapters.findIndex((chapter) => /^(?:Глава|Chapter)\s+\d+/i.test(chapter.title))
  const title = cleanTitle('', fileName)
  const detected = detectSeriesFromTitle(title)
  return {
    title,
    seriesTitle: detected.seriesTitle,
    volumeIndex: detected.volumeIndex,
    volumeLabel: detected.volumeLabel,
    author: '',
    language: '',
    format: 'TXT',
    chapters,
    startChapterIndex: firstChapter >= 0 ? firstChapter : 0,
    loadResource: async () => undefined,
  }
}
