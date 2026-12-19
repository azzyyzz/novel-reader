/** Series detection and normalization helpers shared by all book parsers. */

export interface SeriesInfo {
  seriesTitle?: string
  volumeIndex?: number
  volumeLabel?: string
}

/**
 * Matches volume markers inside a book title: "Том 3", "Volume 2", "Vol. 4",
 * "Книга 5", "Часть 2", "т. 6". The marker must be at the start of the title
 * or preceded by whitespace or punctuation so "том" inside a word never fires.
 */
const VOLUME_PATTERN = /(?:^|[\s.—–-])(том|volume|vol|книга|часть|т)\.?\s*(\d{1,4})\b/i

/**
 * Extracts the series title and volume number from a book title.
 * "Повелитель Тайн. Том 3. Путешественник" → series "Повелитель Тайн", volume 3.
 * The part before the marker is preferred; for titles that open with the marker
 * ("Том 3. Путешественник") the part after it is used instead.
 */
export function detectSeriesFromTitle(title: string): SeriesInfo {
  const match = VOLUME_PATTERN.exec(title)
  if (!match) return {}
  const volumeIndex = Number(match[2])
  if (!Number.isFinite(volumeIndex)) return {}
  const before = title.slice(0, match.index).replace(/[\s.—–-]+$/, '').trim()
  const after = title.slice(match.index + match[0].length).replace(/^[\s.—–-]+/, '').trim()
  const seriesTitle = before.length >= 3 ? before : after.length >= 3 ? after : undefined
  const marker = match[1].toLowerCase()
  const volumeLabel = `${marker.charAt(0).toUpperCase()}${marker.slice(1)} ${volumeIndex}`
  return { seriesTitle, volumeIndex, volumeLabel }
}

/** Case- and whitespace-insensitive key used to group volumes of one series. */
export function normalizeSeriesKey(title: string): string {
  return title.toLowerCase().replace(/\s+/g, ' ').trim()
}
