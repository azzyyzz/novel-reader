import { useSyncExternalStore } from 'react'

export type Language = 'ru' | 'en'

const LANGUAGE_KEY = 'mobile-novel-reader:language'

const ru = {
  appTitle: 'Библиотека — Novel Reader',
  libraryKicker: 'ЛОКАЛЬНОЕ ЧТЕНИЕ',
  libraryTitle: 'Библиотека',
  importedBooks: 'Импортированные книги',
  importEpub: 'Импортировать книгу',
  emptyTitle: 'Ваша библиотека пуста',
  emptyDescription: 'Выберите книгу в формате EPUB, FB2 или TXT. Книга останется на этом устройстве и будет доступна без интернета.',
  chooseEpub: 'Выбрать книгу',
  myBooks: 'Мои книги',
  continueReading: 'Продолжить чтение',
  startReading: 'Начать чтение',
  deleteBookAria: 'Удалить «{title}»',
  deleteBookTitle: 'Удалить из библиотеки',
  importAnother: 'Импортировать другую книгу',
  installApp: 'Установить на устройство',
  storageNote: 'Файлы и позиция чтения хранятся только в этом браузере. Не очищайте данные сайта, если у вас нет исходных файлов книг.',
  loadingTitle: 'Открываем книгу',
  loadingHint: 'Большие файлы могут занять несколько секунд',
  close: 'Закрыть',
  deleteConfirmTitle: 'Удалить книгу?',
  deleteConfirmBody: '«{title}» и сохранённая позиция будут удалены с этого устройства.',
  cancel: 'Отмена',
  deleting: 'Удаляем…',
  delete: 'Удалить',
  errorReadLibrary: 'Не удалось прочитать локальную библиотеку',
  errorUnsupportedFormat: 'Выберите файл в формате EPUB, FB2 или TXT',
  errorTooLarge: 'Файл слишком большой. Максимальный размер — 150 МБ.',
  errorImport: 'Не удалось импортировать книгу',
  errorQuota: 'Недостаточно свободного места в хранилище браузера',
  errorOpenBook: 'Не удалось открыть книгу',
  errorDeleteBook: 'Не удалось удалить книгу',
  errorStorageOpen: 'Не удалось открыть хранилище',
  errorStorageBlocked: 'Закройте другие вкладки приложения и повторите',
  errorStorage: 'Ошибка локального хранилища',
  errorXml: 'Повреждён XML-документ в файле',
  errorOpenEpub: 'Не удалось открыть EPUB. Проверьте, что файл не повреждён.',
  errorNoContainer: 'В EPUB отсутствует META-INF/container.xml',
  errorNoPackage: 'В EPUB не найден пакет содержимого',
  errorNoChapters: 'В файле не найдено читаемых глав',
  illustration: 'Иллюстрация',
  aboutBook: 'О книге',
  sectionNumber: 'Раздел {n}',
  backToLibrary: 'Вернуться в библиотеку',
  bookInfo: 'Информация о книге',
  chapterNavigation: 'Навигация по главам',
  prevChapter: 'Предыдущая глава',
  nextChapter: 'Следующая глава',
  readerBar: 'Панель чтения',
  chapterListTitle: 'Список глав',
  removeBookmark: 'Удалить закладку',
  addBookmark: 'Добавить закладку',
  readingSettings: 'Настройки чтения',
  closeInfo: 'Закрыть информацию',
  ofCount: '{x} из {y}',
  bookmarkRemoved: 'Закладка удалена',
  bookmarkAdded: 'Глава добавлена в закладки',
  notInReadingOrder: 'Этот раздел не входит в порядок чтения',
  imageLoadFailed: 'Не удалось загрузить иллюстрацию',
  imageViewer: 'Просмотр иллюстрации',
  closeImageViewer: 'Закрыть просмотр иллюстрации',
  timeLeft: '~{n} мин',
  interfaceLabel: 'Интерфейс',
  hudToggle: 'Полоса прогресса',
  hudToggleHint: 'Глава, прогресс и оставшееся время внизу экрана',
  tapZonesToggle: 'Зоны касания',
  tapZonesToggleHint: 'Касания левого и правого края экрана листают главы',
  groupSeries: 'Группировать по сериям',
  groupSeriesHint: 'Тома одной серии объединяются в одну карточку в библиотеке',
  seriesToggleAria: 'Показать или скрыть тома серии «{title}»',
  foldersLabel: 'Папки',
  allBooks: 'Все',
  unsorted: 'Без папки',
  changeFolderAria: 'Изменить папку: {title}',
  changeFolderTitle: 'Перенести в папку',
  folderDialogTitle: 'Папка для «{title}»',
  newFolderPlaceholder: 'Название новой папки…',
  addFolder: 'Создать',
  sortBy: 'Сортировка библиотеки',
  sortRecent: 'Недавно открытые',
  sortTitle: 'По названию',
  sortAdded: 'Недавно добавленные',
  searchBook: 'Поиск по книге',
  searchPlaceholder: 'Искать текст…',
  clearSearch: 'Очистить поиск',
  searchNoResults: 'Ничего не найдено',
  searchTooShort: 'Введите хотя бы 2 символа',
  bookInfoKicker: 'ИНФОРМАЦИЯ О КНИГЕ',
  currentSection: 'Текущий раздел',
  readPercent: 'Прочитано',
  bookmarksCount: 'Закладки',
  formatLabel: 'Формат',
  formatValue: '{format} · на устройстве',
  backToReading: 'Вернуться к чтению',
  sortLabel: 'Сортировать',
  sortLastFirst: 'Показать последние главы первыми',
  sortFirstFirst: 'Показать первые главы первыми',
  bookChapters: 'Главы книги',
  seen: 'Просмотрено',
  unseen: 'Не просмотрено',
  currentChapter: 'Текущая глава',
  removeBookmarkFor: 'Убрать закладку: {title}',
  addBookmarkFor: 'Добавить закладку: {title}',
  closeSettings: 'Закрыть настройки',
  appearance: 'Оформление',
  themeDark: 'Тёмная',
  themeLight: 'Светлая',
  themeSepia: 'Сепия',
  fontLabel: 'Шрифт',
  fontSans: 'Без засечек',
  fontSerif: 'С засечками',
  fontSize: 'Размер текста',
  decreaseText: 'Уменьшить текст',
  increaseText: 'Увеличить текст',
  lineHeight: 'Межстрочный интервал',
  alignment: 'Выравнивание',
  alignLeft: 'По левому краю',
  alignJustify: 'По ширине',
  resetSettings: 'Сбросить настройки',
  languageLabel: 'Язык',
  appSettings: 'Настройки',
  openSettings: 'Открыть настройки',
  coverLabel: 'Обложка: {title}',
} as const

export type TranslationKey = keyof typeof ru

const en: Record<TranslationKey, string> = {
  appTitle: 'Library — Novel Reader',
  libraryKicker: 'LOCAL READING',
  libraryTitle: 'Library',
  importedBooks: 'Imported books',
  importEpub: 'Import book',
  emptyTitle: 'Your library is empty',
  emptyDescription: 'Pick an EPUB, FB2, or TXT file. The book stays on this device and is available offline.',
  chooseEpub: 'Choose a book',
  myBooks: 'My books',
  continueReading: 'Continue reading',
  startReading: 'Start reading',
  deleteBookAria: 'Delete “{title}”',
  deleteBookTitle: 'Remove from library',
  importAnother: 'Import another book',
  installApp: 'Install on device',
  storageNote: 'Files and reading positions are stored only in this browser. Do not clear site data unless you have the original book files.',
  loadingTitle: 'Opening book',
  loadingHint: 'Large files may take a few seconds',
  close: 'Close',
  deleteConfirmTitle: 'Delete book?',
  deleteConfirmBody: '“{title}” and its saved position will be removed from this device.',
  cancel: 'Cancel',
  deleting: 'Deleting…',
  delete: 'Delete',
  errorReadLibrary: 'Could not read the local library',
  errorUnsupportedFormat: 'Choose an EPUB, FB2, or TXT file',
  errorTooLarge: 'The file is too large. Maximum size is 150 MB.',
  errorImport: 'Could not import the book',
  errorQuota: 'Not enough free space in the browser storage',
  errorOpenBook: 'Could not open the book',
  errorDeleteBook: 'Could not delete the book',
  errorStorageOpen: 'Could not open the storage',
  errorStorageBlocked: 'Close other app tabs and try again',
  errorStorage: 'Local storage error',
  errorXml: 'Corrupted XML document in the file',
  errorOpenEpub: 'Could not open the EPUB. Make sure the file is not corrupted.',
  errorNoContainer: 'META-INF/container.xml is missing in the EPUB',
  errorNoPackage: 'No content package found in the EPUB',
  errorNoChapters: 'No readable chapters found in the file',
  illustration: 'Illustration',
  aboutBook: 'About the book',
  sectionNumber: 'Section {n}',
  backToLibrary: 'Back to library',
  bookInfo: 'Book information',
  chapterNavigation: 'Chapter navigation',
  prevChapter: 'Previous chapter',
  nextChapter: 'Next chapter',
  readerBar: 'Reading controls',
  chapterListTitle: 'Chapter list',
  removeBookmark: 'Remove bookmark',
  addBookmark: 'Add bookmark',
  readingSettings: 'Reading settings',
  closeInfo: 'Close information',
  ofCount: '{x} of {y}',
  bookmarkRemoved: 'Bookmark removed',
  bookmarkAdded: 'Chapter added to bookmarks',
  notInReadingOrder: 'This section is not part of the reading order',
  imageLoadFailed: 'Could not load the illustration',
  imageViewer: 'Image viewer',
  closeImageViewer: 'Close image viewer',
  timeLeft: '~{n} min',
  interfaceLabel: 'Interface',
  hudToggle: 'Progress strip',
  hudToggleHint: 'Chapter, progress, and time left at the bottom of the screen',
  tapZonesToggle: 'Tap zones',
  tapZonesToggleHint: 'Tap the left or right edge of the screen to flip chapters',
  groupSeries: 'Group by series',
  groupSeriesHint: 'Volumes of the same series are combined into one card in the library',
  seriesToggleAria: 'Show or hide the volumes of “{title}”',
  foldersLabel: 'Folders',
  allBooks: 'All',
  unsorted: 'No folder',
  changeFolderAria: 'Change folder: {title}',
  changeFolderTitle: 'Move to folder',
  folderDialogTitle: 'Folder for “{title}”',
  newFolderPlaceholder: 'New folder name…',
  addFolder: 'Create',
  sortBy: 'Library sorting',
  sortRecent: 'Recently opened',
  sortTitle: 'By title',
  sortAdded: 'Recently added',
  searchBook: 'Search in book',
  searchPlaceholder: 'Search text…',
  clearSearch: 'Clear search',
  searchNoResults: 'No matches found',
  searchTooShort: 'Type at least 2 characters',
  bookInfoKicker: 'BOOK INFORMATION',
  currentSection: 'Current section',
  readPercent: 'Read',
  bookmarksCount: 'Bookmarks',
  formatLabel: 'Format',
  formatValue: '{format} · on device',
  backToReading: 'Back to reading',
  sortLabel: 'Sort',
  sortLastFirst: 'Show latest chapters first',
  sortFirstFirst: 'Show first chapters first',
  bookChapters: 'Book chapters',
  seen: 'Visited',
  unseen: 'Not visited',
  currentChapter: 'Current chapter',
  removeBookmarkFor: 'Remove bookmark: {title}',
  addBookmarkFor: 'Add bookmark: {title}',
  closeSettings: 'Close settings',
  appearance: 'Appearance',
  themeDark: 'Dark',
  themeLight: 'Light',
  themeSepia: 'Sepia',
  fontLabel: 'Font',
  fontSans: 'Sans-serif',
  fontSerif: 'Serif',
  fontSize: 'Text size',
  decreaseText: 'Decrease text size',
  increaseText: 'Increase text size',
  lineHeight: 'Line height',
  alignment: 'Alignment',
  alignLeft: 'Align left',
  alignJustify: 'Justify',
  resetSettings: 'Reset settings',
  languageLabel: 'Language',
  appSettings: 'Settings',
  openSettings: 'Open settings',
  coverLabel: 'Cover: {title}',
}

const dictionaries: Record<Language, Record<TranslationKey, string>> = { ru, en }

function loadLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY)
    if (stored === 'ru' || stored === 'en') return stored
  } catch {
    // localStorage can be unavailable (private mode); fall back to the default.
  }
  return 'en'
}

let currentLanguage: Language = loadLanguage()
const listeners = new Set<() => void>()

document.documentElement.lang = currentLanguage

export function getLanguage(): Language {
  return currentLanguage
}

export function setLanguage(next: Language): void {
  if (next === currentLanguage) return
  currentLanguage = next
  try {
    localStorage.setItem(LANGUAGE_KEY, next)
  } catch {
    // A missing localStorage only means the choice is not persisted.
  }
  document.documentElement.lang = next
  listeners.forEach((listener) => listener())
}

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const template = dictionaries[currentLanguage][key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] === undefined ? match : String(params[name]))
}

/** "N раздел/раздела/разделов" or "N section(s)" in the current language. */
export function formatSections(count: number): string {
  if (currentLanguage === 'en') return `${count} ${count === 1 ? 'section' : 'sections'}`
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} раздел`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} раздела`
  return `${count} разделов`
}

/** "N совпадение/совпадения/совпадений" or "N match(es)" in the current language. */
export function formatMatches(count: number): string {
  if (currentLanguage === 'en') return `${count} ${count === 1 ? 'match' : 'matches'}`
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} совпадение`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} совпадения`
  return `${count} совпадений`
}

/** "N книга/книги/книг" or "N book(s)" in the current language. */
export function formatBookCount(count: number): string {
  if (currentLanguage === 'en') return `${count} ${count === 1 ? 'book' : 'books'}`
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} книга`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} книги`
  return `${count} книг`
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage)
}

/** Returns the translator; the component re-renders when the language changes. */
export function useT(): typeof t {
  useLanguage()
  return t
}
