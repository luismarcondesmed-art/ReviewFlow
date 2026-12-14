import { useSyncExternalStore } from 'react';

// Appearance is a per-device preference (like the 2.0 theme), so it lives in localStorage, not in the
// study data. It is applied as data-* attributes on <html>; tokens.css does the rest.

export const FONTS = [
  { id: 'sans', label: 'Sem serifa', hint: 'Moderna e limpa (padrão)' },
  { id: 'source-serif', label: 'Source Serif', hint: 'Sóbria e neutra' },
  { id: 'literata', label: 'Literata', hint: 'Feita para leitura em tela' },
  { id: 'newsreader', label: 'Newsreader', hint: 'Editorial, de jornal' },
] as const;

export const ACCENTS = [
  { id: 'azul', label: 'Azul' },
  { id: 'tinta', label: 'Azul-tinta' },
  { id: 'petroleo', label: 'Verde-petróleo' },
  { id: 'vinho', label: 'Vinho' },
] as const;

export const THEMES = [
  { id: 'auto', label: 'Automático' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'amoled', label: 'Preto' },
] as const;

export const TEXT_SIZES = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
] as const;

type Id<T extends readonly { id: string }[]> = T[number]['id'];

export interface Appearance {
  font: Id<typeof FONTS>;
  accent: Id<typeof ACCENTS>;
  theme: Id<typeof THEMES>;
  textSize: Id<typeof TEXT_SIZES>;
}

export const DEFAULT_APPEARANCE: Appearance = { font: 'sans', accent: 'azul', theme: 'auto', textSize: 'normal' };

// Version 2 (stage 5b redesign) moved the defaults to a sans face and a brighter blue; older saved
// choices of font and accent are reset once so everyone sees the new look (theme and text size stay).
const VERSION = 2;

const KEY = 'reviewflow3_appearance';
const listeners = new Set<() => void>();

const pick = <T extends readonly { id: string }[]>(options: T, value: unknown, fallback: Id<T>): Id<T> =>
  options.some(o => o.id === value) ? (value as Id<T>) : fallback;

function read(): Appearance {
  let saved: Partial<Record<keyof Appearance, unknown>> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* corrupt value: use defaults */ }
  if ((saved as { v?: unknown }).v !== VERSION) saved = { theme: saved.theme, textSize: saved.textSize };
  return {
    font: pick(FONTS, saved.font, DEFAULT_APPEARANCE.font),
    accent: pick(ACCENTS, saved.accent, DEFAULT_APPEARANCE.accent),
    theme: pick(THEMES, saved.theme, DEFAULT_APPEARANCE.theme),
    textSize: pick(TEXT_SIZES, saved.textSize, DEFAULT_APPEARANCE.textSize),
  };
}

let current = typeof localStorage === 'undefined' ? DEFAULT_APPEARANCE : read();

export function applyAppearance(a: Appearance = current, root: HTMLElement = document.documentElement) {
  root.dataset.font = a.font;
  root.dataset.accent = a.accent;
  root.dataset.theme = a.theme;
  root.dataset.textSize = a.textSize;
}

export function setAppearance(patch: Partial<Appearance>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify({ ...current, v: VERSION })); } catch { /* private mode: keep it for this visit */ }
  applyAppearance();
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { current = read(); applyAppearance(); l(); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
};

export const useAppearance = () => useSyncExternalStore(subscribe, () => current, () => DEFAULT_APPEARANCE);
