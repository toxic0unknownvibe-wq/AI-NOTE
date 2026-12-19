import type {NoteColor} from '../types';

export interface NoteColorStyle {
  id: NoteColor;
  label: string;
  swatch: string;
  cardBg: string;
  cardBorder: string;
  activeRing: string;
  accentText: string;
  softTint: string;
}

export const NOTE_COLORS: Record<NoteColor, NoteColorStyle> = {
  indigo: {
    id: 'indigo',
    label: 'Indigo',
    swatch: 'bg-indigo-500',
    cardBg: 'bg-indigo-50/75 dark:bg-indigo-950/35',
    cardBorder: 'border-indigo-200/70 dark:border-indigo-800/60',
    activeRing: 'ring-2 ring-indigo-500/40',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    softTint: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  },
  sky: {
    id: 'sky',
    label: 'Sky',
    swatch: 'bg-sky-500',
    cardBg: 'bg-sky-50/75 dark:bg-sky-950/35',
    cardBorder: 'border-sky-200/70 dark:border-sky-800/60',
    activeRing: 'ring-2 ring-sky-500/40',
    accentText: 'text-sky-700 dark:text-sky-300',
    softTint: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'bg-emerald-500',
    cardBg: 'bg-emerald-50/75 dark:bg-emerald-950/35',
    cardBorder: 'border-emerald-200/70 dark:border-emerald-800/60',
    activeRing: 'ring-2 ring-emerald-500/40',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    softTint: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    swatch: 'bg-amber-500',
    cardBg: 'bg-amber-50/80 dark:bg-amber-950/30',
    cardBorder: 'border-amber-200/80 dark:border-amber-800/60',
    activeRing: 'ring-2 ring-amber-500/40',
    accentText: 'text-amber-700 dark:text-amber-300',
    softTint: 'bg-amber-500/14 text-amber-800 dark:text-amber-300',
  },
  rose: {
    id: 'rose',
    label: 'Rose',
    swatch: 'bg-rose-500',
    cardBg: 'bg-rose-50/75 dark:bg-rose-950/35',
    cardBorder: 'border-rose-200/70 dark:border-rose-800/60',
    activeRing: 'ring-2 ring-rose-500/40',
    accentText: 'text-rose-700 dark:text-rose-300',
    softTint: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    swatch: 'bg-violet-500',
    cardBg: 'bg-violet-50/75 dark:bg-violet-950/35',
    cardBorder: 'border-violet-200/70 dark:border-violet-800/60',
    activeRing: 'ring-2 ring-violet-500/40',
    accentText: 'text-violet-700 dark:text-violet-300',
    softTint: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  },
  slate: {
    id: 'slate',
    label: 'Neutral',
    swatch: 'bg-slate-500',
    cardBg: 'bg-white dark:bg-[#131A2E]',
    cardBorder: 'border-slate-200/80 dark:border-slate-800/80',
    activeRing: 'ring-2 ring-slate-400/40',
    accentText: 'text-slate-700 dark:text-slate-300',
    softTint: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
  },
};

export const NOTE_COLOR_LIST = Object.values(NOTE_COLORS);

export function getBranchHex(color: string): string {
  switch (color) {
    case 'indigo': return '#4F46E5';
    case 'sky': return '#0284C7';
    case 'emerald': return '#059669';
    case 'amber': return '#D97706';
    case 'rose': return '#E11D48';
    case 'violet': return '#7C3AED';
    default: return '#4F46E5';
  }
}

export function formatShortDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
