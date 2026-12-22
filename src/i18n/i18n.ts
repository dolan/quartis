import { EN_LOCALE, type LocaleDictionary, type LoreDocumentEntry } from './locales/en.ts';

export type LocaleCode = 'en';

const LOCALES: Record<LocaleCode, LocaleDictionary> = {
  en: EN_LOCALE,
};

let activeLocale: LocaleCode = 'en';

export function setLocale(locale: LocaleCode): void {
  if (LOCALES[locale]) {
    activeLocale = locale;
  }
}

export function getLocale(): LocaleCode {
  return activeLocale;
}

/**
 * Translates a UI string key with optional `{token}` placeholder interpolation.
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const dict = LOCALES[activeLocale] ?? EN_LOCALE;
  let text = dict.ui[key] ?? EN_LOCALE.ui[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

/**
 * Resolves a localized multi-page readable lore document (diary, book, note, log, or sign).
 */
export function getLocalizedLore(loreId: string): LoreDocumentEntry {
  const dict = LOCALES[activeLocale] ?? EN_LOCALE;
  const entry = dict.lore[loreId] ?? EN_LOCALE.lore[loreId];
  if (!entry) {
    return {
      title: loreId,
      subtitle: '',
      pages: [`[Missing localization key: ${loreId}]`],
    };
  }
  return entry;
}

export function getAllLocalizedLoreIds(): string[] {
  return Object.keys(EN_LOCALE.lore);
}
