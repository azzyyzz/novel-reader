import { parseEpub } from './epub'
import { parseFb2 } from './fb2'
import { parseTxt } from './txt'
import { t } from './i18n'
import type { ParsedBook } from '@/types/reader'

export const SUPPORTED_FORMATS = '.epub,.fb2,.txt,application/epub+zip,text/plain'

export function isSupportedFile(fileName: string): boolean {
  return /\.(epub|fb2|txt)$/i.test(fileName)
}

/** Parses a book file into the shared reader model based on its extension. */
export async function parseBook(file: Blob, fileName: string): Promise<ParsedBook> {
  if (/\.fb2$/i.test(fileName)) return parseFb2(file, fileName)
  if (/\.txt$/i.test(fileName)) return parseTxt(file, fileName)
  if (/\.epub$/i.test(fileName)) return parseEpub(file, fileName)
  throw new Error(t('errorUnsupportedFormat'))
}
