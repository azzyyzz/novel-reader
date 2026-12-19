import { cleanTitle, elements, parseDocument } from './epub'
import { t } from './i18n'
import { detectSeriesFromTitle } from './series'
import type { Chapter, ParsedBook } from '@/types/reader'

interface BinaryImage {
  contentType: string
  blob: Blob
}

/** FB2 declares its encoding in the XML prolog; Windows-1251 is common. */
async function readFb2Text(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  const head = new TextDecoder('utf-8').decode(buffer.slice(0, 256))
  const declared = head.match(/encoding\s*=\s*["']([\w-]+)["']/i)?.[1]?.toLowerCase()
  if (declared && declared !== 'utf-8' && declared !== 'utf8') {
    try {
      return new TextDecoder(declared).decode(buffer)
    } catch {
      // Unknown label: fall back to UTF-8 below.
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('utf-8').decode(buffer)
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function hrefOf(element: Element): string {
  return (
    element.getAttributeNS('http://www.w3.org/1999/xlink', 'href')
    ?? element.getAttribute('l:href')
    ?? element.getAttribute('xlink:href')
    ?? element.getAttribute('href')
    ?? ''
  )
}

function base64ToBlob(base64: string, contentType: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type: contentType })
}

function renderInline(element: Element, out: string[]): void {
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(escapeHtml(node.textContent ?? ''))
      continue
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue
    const child = node as Element
    const name = child.localName
    if (name === 'emphasis') out.push(`<em>${collectInline(child)}</em>`)
    else if (name === 'strong') out.push(`<strong>${collectInline(child)}</strong>`)
    else if (name === 'strikethrough') out.push(`<s>${collectInline(child)}</s>`)
    else if (name === 'code') out.push(`<code>${collectInline(child)}</code>`)
    else if (name === 'sup') out.push(`<sup>${collectInline(child)}</sup>`)
    else if (name === 'sub') out.push(`<sub>${collectInline(child)}</sub>`)
    // Links and unknown inline tags keep their text only.
    else out.push(collectInline(child))
  }
}

function collectInline(element: Element): string {
  const out: string[] = []
  renderInline(element, out)
  return out.join('')
}

/** Converts FB2 block elements to plain, safe HTML built only from known tags. */
function renderBlocks(element: Element, out: string[]): void {
  for (const child of Array.from(element.children)) {
    const name = child.localName
    switch (name) {
      case 'title':
        // Consumed separately as the chapter heading.
        break
      case 'p':
      case 'v':
        out.push(`<p>${collectInline(child)}</p>`)
        break
      case 'subtitle':
        out.push(`<h3>${collectInline(child)}</h3>`)
        break
      case 'epigraph':
      case 'cite': {
        const inner: string[] = []
        renderBlocks(child, inner)
        out.push(`<blockquote>${inner.join('')}</blockquote>`)
        break
      }
      case 'text-author':
        out.push(`<p><em>${collectInline(child)}</em></p>`)
        break
      case 'poem':
      case 'stanza':
        renderBlocks(child, out)
        break
      case 'empty-line':
        out.push('<p>&nbsp;</p>')
        break
      case 'image': {
        const id = hrefOf(child).replace(/^#/, '')
        if (id) out.push(`<img data-epub-src="${escapeHtml(id)}" alt="${escapeHtml(t('illustration'))}" />`)
        break
      }
      case 'section': {
        const titleElement = Array.from(child.children).find((node) => node.localName === 'title')
        if (titleElement) out.push(`<h2>${collectInline(titleElement)}</h2>`)
        renderBlocks(child, out)
        break
      }
      default:
        // Unknown block tags (table, etc.) degrade to a paragraph of text.
        out.push(`<p>${collectInline(child)}</p>`)
    }
  }
}

export async function parseFb2(file: Blob, fileName = 'book.fb2'): Promise<ParsedBook> {
  const document = parseDocument(await readFb2Text(file))

  const binaries = new Map<string, BinaryImage>()
  for (const binary of elements(document, 'binary')) {
    const id = binary.getAttribute('id') ?? ''
    const contentType = binary.getAttribute('content-type') ?? 'image/jpeg'
    const base64 = (binary.textContent ?? '').replace(/\s+/g, '')
    if (!id || !base64) continue
    binaries.set(id, { contentType, blob: base64ToBlob(base64, contentType) })
  }

  const titleInfo = elements(document, 'title-info')[0] ?? document
  const rawTitle = elements(titleInfo, 'book-title')[0]?.textContent?.trim() ?? ''
  const author = elements(titleInfo, 'author')
    .map((person) =>
      ['first-name', 'middle-name', 'last-name']
        .map((part) => elements(person, part)[0]?.textContent?.trim() ?? '')
        .filter(Boolean)
        .join(' '))
    .filter(Boolean)
    .join(', ')
  const language = elements(titleInfo, 'lang')[0]?.textContent?.trim() ?? ''

  const bodies = elements(document, 'body')
  const body = bodies.find((candidate) => !candidate.getAttribute('type')) ?? bodies[0]
  if (!body) throw new Error(t('errorNoChapters'))

  const chapters: Chapter[] = []
  const topSections = Array.from(body.children).filter((child) => child.localName === 'section')
  if (topSections.length) {
    for (const section of topSections) {
      const out: string[] = []
      renderBlocks(section, out)
      const html = out.join('')
      if (!html.trim()) continue
      const titleElement = Array.from(section.children).find((node) => node.localName === 'title')
      const titleText = titleElement?.textContent?.replace(/\s+/g, ' ').trim()
      const index = chapters.length
      chapters.push({
        href: `fb2-${index}`,
        title: titleText || (index === 0 ? t('aboutBook') : t('sectionNumber', { n: index + 1 })),
        html,
        characterCount: (section.textContent ?? '').replace(/\s+/g, ' ').trim().length,
      })
    }
  } else {
    const out: string[] = []
    renderBlocks(body, out)
    if (out.join('').trim()) {
      chapters.push({
        href: 'fb2-0',
        title: t('aboutBook'),
        html: out.join(''),
        characterCount: (body.textContent ?? '').replace(/\s+/g, ' ').trim().length,
      })
    }
  }

  if (!chapters.length) throw new Error(t('errorNoChapters'))

  const coverImage = elements(titleInfo, 'coverpage')[0]
  const declaredCover = coverImage ? hrefOf(elements(coverImage, 'image')[0] ?? coverImage).replace(/^#/, '') : ''
  const cover = (declaredCover ? binaries.get(declaredCover) : undefined) ?? Array.from(binaries.values())[0]

  const firstChapter = chapters.findIndex((chapter) => /^(?:Глава|Chapter)\s+\d+/i.test(chapter.title))
  const title = cleanTitle(rawTitle, fileName)
  // FB2 title-info can declare the series via <sequence name="…" number="…">.
  const sequence = elements(titleInfo, 'sequence')[0]
  const sequenceNumberRaw = sequence?.getAttribute('number')?.trim()
  const sequenceNumber = sequenceNumberRaw ? Number(sequenceNumberRaw) : NaN
  const detected = detectSeriesFromTitle(title)
  return {
    title,
    seriesTitle: sequence?.getAttribute('name')?.trim() || detected.seriesTitle,
    volumeIndex: Number.isFinite(sequenceNumber) ? sequenceNumber : detected.volumeIndex,
    volumeLabel: title.match(/Том\s+\d+/i)?.[0] ?? detected.volumeLabel,
    author,
    language,
    format: 'FB2',
    cover: cover?.blob,
    chapters,
    startChapterIndex: firstChapter >= 0 ? firstChapter : 0,
    loadResource: async (id) => binaries.get(id)?.blob,
  }
}
