import { useEffect, useRef } from 'react'
import { AlignJustify, AlignLeft, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { setLanguage, useLanguage, useT } from '@/lib/i18n'
import { DEFAULT_SETTINGS, type ReaderSettings } from '@/types/reader'

interface SettingsSheetProps {
  settings: ReaderSettings
  onChange: (settings: ReaderSettings) => void
  onClose: () => void
}

export function SettingsSheet({ settings, onChange, onClose }: SettingsSheetProps) {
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
        aria-labelledby="settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <header className="sheet-header">
          <h2 id="settings-title">{t('readingSettings')}</h2>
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
          <span className="settings-label">{t('fontLabel')}</span>
          <div className="segmented-control">
            <button type="button" className={settings.font === 'sans' ? 'selected' : ''} onClick={() => onChange({ ...settings, font: 'sans' })} aria-pressed={settings.font === 'sans'}>
              {t('fontSans')}
            </button>
            <button type="button" className={settings.font === 'serif' ? 'selected' : ''} onClick={() => onChange({ ...settings, font: 'serif' })} aria-pressed={settings.font === 'serif'}>
              {t('fontSerif')}
            </button>
          </div>
        </div>

        <div className="settings-group settings-row">
          <div>
            <span className="settings-label">{t('fontSize')}</span>
            <span className="settings-value">{settings.fontSize} px</span>
          </div>
          <div className="stepper">
            <button type="button" aria-label={t('decreaseText')} disabled={settings.fontSize <= 15} onClick={() => onChange({ ...settings, fontSize: Math.max(15, settings.fontSize - 1) })}>
              <Minus aria-hidden="true" />
            </button>
            <button type="button" aria-label={t('increaseText')} disabled={settings.fontSize >= 30} onClick={() => onChange({ ...settings, fontSize: Math.min(30, settings.fontSize + 1) })}>
              <Plus aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="settings-group">
          <div className="range-heading">
            <label className="settings-label" htmlFor="line-height">{t('lineHeight')}</label>
            <span className="settings-value">{settings.lineHeight.toFixed(2)}</span>
          </div>
          <input
            id="line-height"
            className="settings-range"
            type="range"
            min="1.25"
            max="2.1"
            step="0.05"
            value={settings.lineHeight}
            onChange={(event) => onChange({ ...settings, lineHeight: Number(event.target.value) })}
          />
        </div>

        <div className="settings-group settings-row">
          <span className="settings-label">{t('alignment')}</span>
          <div className="alignment-buttons">
            <button type="button" className={settings.align === 'left' ? 'selected' : ''} aria-label={t('alignLeft')} aria-pressed={settings.align === 'left'} onClick={() => onChange({ ...settings, align: 'left' })}>
              <AlignLeft aria-hidden="true" />
            </button>
            <button type="button" className={settings.align === 'justify' ? 'selected' : ''} aria-label={t('alignJustify')} aria-pressed={settings.align === 'justify'} onClick={() => onChange({ ...settings, align: 'justify' })}>
              <AlignJustify aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="settings-group">
          <span className="settings-label">{t('interfaceLabel')}</span>
          <div className="settings-row toggle-row">
            <div>
              <span className="settings-label">{t('hudToggle')}</span>
              <span className="settings-value">{t('hudToggleHint')}</span>
            </div>
            <button
              type="button"
              role="switch"
              className={`switch ${settings.hudEnabled ? 'on' : ''}`}
              aria-checked={settings.hudEnabled}
              aria-label={t('hudToggle')}
              onClick={() => onChange({ ...settings, hudEnabled: !settings.hudEnabled })}
            >
              <span className="switch-thumb" aria-hidden="true" />
            </button>
          </div>
          <div className="settings-row toggle-row">
            <div>
              <span className="settings-label">{t('tapZonesToggle')}</span>
              <span className="settings-value">{t('tapZonesToggleHint')}</span>
            </div>
            <button
              type="button"
              role="switch"
              className={`switch ${settings.tapZonesEnabled ? 'on' : ''}`}
              aria-checked={settings.tapZonesEnabled}
              aria-label={t('tapZonesToggle')}
              onClick={() => onChange({ ...settings, tapZonesEnabled: !settings.tapZonesEnabled })}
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

        <button className="reset-settings" type="button" onClick={() => onChange({ ...DEFAULT_SETTINGS })}>
          <RotateCcw aria-hidden="true" /> {t('resetSettings')}
        </button>
      </section>
    </div>
  )
}
