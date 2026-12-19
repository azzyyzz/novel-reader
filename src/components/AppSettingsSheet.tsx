import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { setLanguage, useLanguage, useT } from '@/lib/i18n'
import type { ReaderSettings } from '@/types/reader'

interface AppSettingsSheetProps {
  settings: ReaderSettings
  onChange: (settings: ReaderSettings) => void
  onClose: () => void
}

/** Library-level settings: the app-wide theme and the interface language. */
export function AppSettingsSheet({ settings, onChange, onClose }: AppSettingsSheetProps) {
  const t = useT()
  const language = useLanguage()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <section
        className="settings-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <header className="sheet-header">
          <h2 id="app-settings-title">{t('appSettings')}</h2>
          <button ref={closeRef} className="icon-button" type="button" onClick={onClose} aria-label={t('closeSettings')}>
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="settings-group">
          <span className="settings-label">{t('appearance')}</span>
          <div className="theme-options">
            {(['dark', 'light', 'sepia'] as const).map((theme) => (
              <button
                key={theme}
                type="button"
                className={`theme-option ${settings.theme === theme ? 'selected' : ''}`}
                onClick={() => onChange({ ...settings, theme })}
                aria-pressed={settings.theme === theme}
              >
                <span className={`theme-preview theme-${theme}`} aria-hidden="true"><i /><i /><i /></span>
                <span>{theme === 'dark' ? t('themeDark') : theme === 'light' ? t('themeLight') : t('themeSepia')}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-group">
          <div className="settings-row toggle-row">
            <div>
              <span className="settings-label">{t('groupSeries')}</span>
              <span className="settings-value">{t('groupSeriesHint')}</span>
            </div>
            <button
              type="button"
              role="switch"
              className={`switch ${settings.groupSeriesEnabled ? 'on' : ''}`}
              aria-checked={settings.groupSeriesEnabled}
              aria-label={t('groupSeries')}
              onClick={() => onChange({ ...settings, groupSeriesEnabled: !settings.groupSeriesEnabled })}
            >
              <span className="switch-thumb" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="settings-group">
          <span className="settings-label">{t('languageLabel')}</span>
          <div className="segmented-control">
            <button type="button" className={language === 'ru' ? 'selected' : ''} aria-pressed={language === 'ru'} onClick={() => setLanguage('ru')}>
              Русский
            </button>
            <button type="button" className={language === 'en' ? 'selected' : ''} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>
              English
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
