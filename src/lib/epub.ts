import JSZip from 'jszip'
import { t } from '@/lib/i18n'
import { detectSeriesFromTitle } from '@/lib/series'
import type { Chapter, ParsedBook } from '@/types/reader'

const XML = 'application/xml'
const HTML = 'text/html'

export function parseDocument(source: string, type: DOMParserSupportedType = XML): Document {
  const document = new DOMParser().parseFromString(source, type)
  if (document.querySelector('parsererror')) throw new Error(t('errorXml'))
  return document
}

export function elements(root: Document | Element, name: string): Element[] {
  return Array.from(root.getElementsByTagNameNS('*', name))
}

function firstText(document: Document, name: string): string {
  return elements(document, name)[0]?.textContent?.trim() ?? ''
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function normalizePath(path: string): string {
  const result: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') result.pop()
    else result.push(part)
  }
  return result.join('/')
}

function resolvePath(baseFile: string, reference: string): string {
  const path = safeDecode(reference.split('#')[0].split('?')[0])
  if (!path) return normalizePath(baseFile)
  if (path.startsWith('/')) return normalizePath(path.slice(1))
  const base = baseFile.split('/').slice(0, -1).join('/')
  return normalizePath(base ? `${base}/${path}` : path)
}

export function cleanTitle(value: string, fileName: string): string {
  const fallback = fileName.replace(/\.(epub|fb2|txt)$/i, '').replace(/_/g, ' ')
  const title = (value || fallback)
    .replace(/_/g, ' ')
    .replace(/\s+v\d+(?:[ ._]\d+)?\s*$/i, '')
    .replace(/Том\s*(\d)/i, 'Том $1')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return title || 'Книга без названия'
}

function mimeForPath(path: string, declared = ''): string {
  if (declared && declared !== 'application/xhtml+xml') return declared
  const extension = path.split('.').pop()?.toLowerCase()
  const types: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif',
  }
  return types[extension ?? ''] ?? 'application/octet-stream'
}

interface NavigationEntry {
  path: string
  fragment?: string
  title: string
}

function readNavigation(document: Document, navPath: string): NavigationEntry[] {
  const entries: NavigationEntry[] = []
  const addEntry = (label: string | undefined, reference: string | null | undefined) => {
    if (!label || !reference) return
    const [pathPart, fragment] = reference.split('#')
    const path = resolvePath(navPath, pathPart ?? '')
    if (!path) return
    entries.push({ path, fragment: fragment || undefined, title: label })
  }

  const navPoints = elements(document, 'navPoint')
  if (navPoints.length) {
    for (const point of navPoints) {
      addEntry(elements(point, 'text')[0]?.textContent?.trim(), elements(point, 'content')[0]?.getAttribute('src'))
    }
    return entries
  }

  for (const anchor of Array.from(document.querySelectorAll('nav a'))) {
    addEntry(anchor.textContent?.trim(), anchor.getAttribute('href'))
  }
  return entries
}

/** Clones the body range between two anchor elements (or the body edges) as HTML. */
function extractRangeHtml(document: Document, start?: Element, end?: Element): string {
  const body = document.body
  const range = document.createRange()
  if (start) range.setStartBefore(start)
  else range.setStart(body, 0)
  if (end) range.setEndBefore(end)
  else range.setEnd(body, body.childNodes.length)
  const wrapper = document.createElement('div')
  wrapper.appendChild(range.cloneContents())
  return wrapper.innerHTML
}

function sanitizeChapter(
  document: Document,
  chapterPath: string,
  chapterIndex: number,
): { html: string; title: string; text: string } {
  const body = document.body
  const heading = body.querySelector('h1, h2, h3')
  const headingTitle = heading?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  if (heading) heading.remove()

  body.querySelectorAll('script, style, link, iframe, object, embed, form, audio, video, canvas').forEach((node) => node.remove())

  // EPUBs often wrap a raster illustration in SVG. Convert that wrapper to a normal image.
  body.querySelectorAll('svg').forEach((svg) => {
    const image = svg.querySelector('image')
    const reference = image?.getAttribute('href') ?? image?.getAttribute('xlink:href')
    if (reference) {
      const replacement = document.createElement('img')
      replacement.setAttribute('data-epub-src', resolvePath(chapterPath, reference))
      replacement.setAttribute('alt', image?.getAttribute('aria-label') ?? t('illustration'))
      svg.replaceWith(replacement)
    } else {
      svg.remove()
    }
  })

  body.querySelectorAll('[id]').forEach((node, index) => {
    const oldId = node.getAttribute('id') ?? `anchor-${index}`
    const newId = `epub-${chapterIndex}-${oldId.replace(/[^a-zA-Z0-9_-]/g, '-')}`
    node.setAttribute('id', newId)
  })

  body.querySelectorAll('img').forEach((image) => {
    const source = image.getAttribute('src') ?? image.getAttribute('data-epub-src')
    if (source && !/^(https?:|data:|blob:)/i.test(source)) {
      image.setAttribute('data-epub-src', resolvePath(chapterPath, source))
      image.removeAttribute('src')
    }
    image.setAttribute('loading', 'lazy')
    image.setAttribute('decoding', 'async')
  })

  body.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') ?? ''
    if (!href) {
      anchor.removeAttribute('href')
      return
    }
    if (href.startsWith('#')) {
      anchor.setAttribute('data-epub-target', chapterPath)
      anchor.setAttribute('data-epub-fragment', href.slice(1))
      anchor.removeAttribute('href')
      anchor.setAttribute('role', 'link')
      anchor.setAttribute('tabindex', '0')
    } else if (/^(https?:|mailto:)/i.test(href)) {
      anchor.setAttribute('target', '_blank')
      anchor.setAttribute('rel', 'noopener noreferrer nofollow')
    } else if (!/^(javascript|data):/i.test(href)) {
      const [path, fragment] = href.split('#')
      anchor.setAttribute('data-epub-target', resolvePath(chapterPath, path))
      if (fragment) anchor.setAttribute('data-epub-fragment', fragment)
      anchor.removeAttribute('href')
      anchor.setAttribute('role', 'link')
      anchor.setAttribute('tabindex', '0')
    } else {
      anchor.removeAttribute('href')
    }
  })

  body.querySelectorAll('*').forEach((node) => {
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase()
      const allowed = ['id', 'href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'target', 'rel',
        'role', 'tabindex', 'loading', 'decoding', 'data-epub-src', 'data-epub-target', 'data-epub-fragment']
      if (name.startsWith('on') || name === 'style' || name === 'class' || !allowed.includes(name)) {
        node.removeAttribute(attribute.name)
      }
    }
  })

  const text = body.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  return { html: body.innerHTML, title: headingTitle, text }
}

export async function parseEpub(file: Blob, fileName = 'book.epub'): Promise<ParsedBook> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error(t('errorOpenEpub'))
  }

  const containerFile = zip.file('META-INF/container.xml')
  if (!containerFile) throw new Error(t('errorNoContainer'))
  const container = parseDocument(await containerFile.async('string'))
  const opfPath = elements(container, 'rootfile')[0]?.getAttribute('full-path')
    ?? Object.keys(zip.files).find((path) => path.endsWith('.opf'))
  if (!opfPath || !zip.file(opfPath)) throw new Error(t('errorNoPackage'))

  const opf = parseDocument(await zip.file(opfPath)!.async('string'))
  const manifest = new Map<string, { href: string; path: string; mediaType: string; properties: string }>()
  for (const item of elements(opf, 'item')) {
    const id = item.getAttribute('id')
    const href = item.getAttribute('href')
    if (!id || !href) continue
    manifest.set(id, {
      href,
      path: resolvePath(opfPath, href),
      mediaType: item.getAttribute('media-type') ?? '',
      properties: item.getAttribute('properties') ?? '',
    })
  }

  const rawTitle = firstText(opf, 'title')
  const title = cleanTitle(rawTitle, fileName)
  const rawAuthor = firstText(opf, 'creator')
  const author = /^python-docx$/i.test(rawAuthor) ? '' : rawAuthor
  const language = firstText(opf, 'language')

  // Series metadata: calibre convention (EPUB2) and belongs-to-collection (EPUB3).
  const metas = elements(opf, 'meta')
  const calibreSeries = metas.find((meta) => meta.getAttribute('name') === 'calibre:series')
    ?.getAttribute('content')?.trim() || undefined
  const calibreIndexRaw = metas.find((meta) => meta.getAttribute('name') === 'calibre:series_index')
    ?.getAttribute('content')?.trim()
  const calibreIndex = calibreIndexRaw ? Number(calibreIndexRaw) : NaN
  let collectionSeries: string | undefined
  let collectionIndex: number | undefined
  for (const meta of metas) {
    if (meta.getAttribute('property') !== 'belongs-to-collection') continue
    const id = meta.getAttribute('id')
    const name = meta.textContent?.trim()
    if (!id || !name) continue
    const refines = metas.filter((candidate) => candidate.getAttribute('refines') === `#${id}`)
    const collectionType = refines.find((candidate) => candidate.getAttribute('property') === 'collection-type')
      ?.textContent?.trim()
    if (collectionType && collectionType !== 'series') continue
    collectionSeries = name
    const position = refines.find((candidate) => candidate.getAttribute('property') === 'group-position')
      ?.textContent?.trim()
    if (position) {
      const parsed = Number(position)
      if (Number.isFinite(parsed)) collectionIndex = parsed
    }
    break
  }

  const navigationByPath = new Map<string, NavigationEntry[]>()
  const navItem = Array.from(manifest.values()).find((item) =>
    item.properties.split(/\s+/).includes('nav') || item.mediaType === 'application/x-dtbncx+xml')
  if (navItem && zip.file(navItem.path)) {
    try {
      const navDocument = parseDocument(await zip.file(navItem.path)!.async('string'))
      for (const entry of readNavigation(navDocument, navItem.path)) {
        const list = navigationByPath.get(entry.path)
        if (list) list.push(entry)
        else navigationByPath.set(entry.path, [entry])
      }
    } catch {
      // Chapter headings below remain a complete fallback for a damaged navigation file.
    }
  }

  const coverHrefs = new Set<string>()
  for (const guide of elements(opf, 'reference')) {
    if (guide.getAttribute('type') === 'cover' && guide.getAttribute('href')) {
      coverHrefs.add(resolvePath(opfPath, guide.getAttribute('href')!))
    }
  }
  const tocPath = elements(opf, 'reference').find((item) => item.getAttribute('type') === 'toc')
    ?.getAttribute('href')

  const spine = elements(opf, 'itemref')
  const chapters: Chapter[] = []
  let openingText = ''

  for (let index = 0; index < spine.length; index += 1) {
    const idref = spine[index].getAttribute('idref') ?? ''
    const item = manifest.get(idref)
    if (!item || !zip.file(item.path)) continue
    const source = await zip.file(item.path)!.async('string')
    const document = parseDocument(source, HTML)
    const bodyText = document.body.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (index < 4) openingText += ` ${bodyText}`

    // Navigation entries with fragments split a multi-chapter spine file at their anchors.
    const navEntries = navigationByPath.get(item.path) ?? []
    const seenFragments = new Set<string>()
    const anchors = navEntries
      .filter((entry) => {
        if (!entry.fragment || seenFragments.has(entry.fragment)) return false
        seenFragments.add(entry.fragment)
        return true
      })
      .map((entry) => ({ entry, anchor: document.getElementById(entry.fragment!) }))
      .filter((candidate): candidate is { entry: NavigationEntry; anchor: HTMLElement } =>
        candidate.anchor !== null && document.body.contains(candidate.anchor))
      .sort((a, b) =>
        (a.anchor.compareDocumentPosition(b.anchor) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 ? -1 : 1)

    const isCover = coverHrefs.has(item.path)
      || document.querySelector('meta[name="calibre:cover"]')
      || /^cover$/i.test(document.title.trim())
    // A file that actually contains chapter anchors is never a pure table of contents.
    const isContents = anchors.length === 0 && ((tocPath && resolvePath(opfPath, tocPath) === item.path)
      || (document.body.querySelectorAll('a').length > 20 && bodyText.length < 30000 && index < 8))
    if (isCover || isContents || (!bodyText && !document.body.querySelector('img, svg'))) continue

    const pushChapter = (sourceDocument: Document, href: string, navTitle?: string) => {
      const chapterIndex = chapters.length
      const sanitized = sanitizeChapter(sourceDocument, item.path, chapterIndex)
      if (!sanitized.text && !sanitized.html.includes('data-epub-src')) return
      chapters.push({
        href,
        title: navTitle
          || sanitized.title
          || (chapterIndex === 0 ? t('aboutBook') : t('sectionNumber', { n: chapterIndex + 1 })),
        html: sanitized.html,
        characterCount: sanitized.text.length,
      })
    }

    if (anchors.length <= 1) {
      pushChapter(document, item.path, navEntries[0]?.title)
    } else {
      const preamble = document.implementation.createHTMLDocument('')
      preamble.body.innerHTML = extractRangeHtml(document, undefined, anchors[0].anchor)
      pushChapter(preamble, item.path, navEntries.find((entry) => !entry.fragment)?.title)
      for (let anchorIndex = 0; anchorIndex < anchors.length; anchorIndex += 1) {
        const segment = document.implementation.createHTMLDocument('')
        segment.body.innerHTML = extractRangeHtml(
          document,
          anchors[anchorIndex].anchor,
          anchors[anchorIndex + 1]?.anchor,
        )
        pushChapter(
          segment,
          `${item.path}#${anchors[anchorIndex].entry.fragment}`,
          anchors[anchorIndex].entry.title,
        )
      }
    }

    if (index % 8 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }

  if (!chapters.length) throw new Error(t('errorNoChapters'))

  let cover: Blob | undefined
  const coverMeta = elements(opf, 'meta').find((meta) => meta.getAttribute('name') === 'cover')?.getAttribute('content')
  const coverItem = Array.from(manifest.values()).find((item) =>
    item.properties.split(/\s+/).includes('cover-image'))
    ?? (coverMeta ? manifest.get(coverMeta) : undefined)
    ?? Array.from(manifest.values()).find((item) => /(^|\/)cover\.(jpe?g|png|webp)$/i.test(item.path))
  if (coverItem && zip.file(coverItem.path)) {
    cover = await zip.file(coverItem.path)!.async('blob')
    cover = cover.slice(0, cover.size, mimeForPath(coverItem.path, coverItem.mediaType))
  }

  const detected = detectSeriesFromTitle(title)
  const seriesTitle = calibreSeries
    ?? collectionSeries
    ?? (/^Том\s+\d+/i.test(title) && /Повелитель\s+Тайн/i.test(openingText) ? 'Повелитель тайн' : undefined)
    ?? detected.seriesTitle
  const volumeIndex = Number.isFinite(calibreIndex)
    ? calibreIndex
    : collectionIndex ?? detected.volumeIndex
  const volumeLabel = title.match(/Том\s+\d+/i)?.[0] ?? detected.volumeLabel
  const firstChapter = chapters.findIndex((chapter) => /^(?:Глава|Chapter)\s+\d+/i.test(chapter.title))

  return {
    title,
    seriesTitle,
    volumeIndex,
    volumeLabel,
    author,
    language,
    format: 'EPUB',
    cover,
    chapters,
    startChapterIndex: firstChapter >= 0 ? firstChapter : 0,
    loadResource: async (path: string) => {
      const resource = zip.file(path)
      if (!resource) return undefined
      const item = Array.from(manifest.values()).find((entry) => entry.path === path)
      const blob = await resource.async('blob')
      return blob.slice(0, blob.size, mimeForPath(path, item?.mediaType))
    },
  }
}
