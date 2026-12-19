import React, {useState} from 'react';
import {motion} from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import type {FlashcardItem} from '../types';

interface FlashcardsViewProps {
  cards: FlashcardItem[] | null;
  loading: boolean;
  onGenerate: () => void;
  hasContent: boolean;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  cards,
  loading,
  onGenerate,
  hasContent,
}) => {
  const [deck, setDeck] = useState<FlashcardItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());

  const activeDeck = deck && cards && deck.length === cards.length ? deck : cards;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Designing active-recall flashcards...
        </p>
      </div>
    );
  }

  if (!activeDeck || activeDeck.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
          <Layers className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          AI Flashcards
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xs">
          Build flip cards with hints directly from your note for fast memorization.
        </p>
        <button
          type="button"
          disabled={!hasContent}
          onClick={() => {
            setDeck(null);
            setIndex(0);
            setFlipped(false);
            setMastered(new Set());
            onGenerate();
          }}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
        >
          Create Flashcards
        </button>
      </div>
    );
  }

  const safeIndex = Math.min(index, activeDeck.length - 1);
  const card = activeDeck[safeIndex];
  const progress = Math.round(((safeIndex + 1) / activeDeck.length) * 100);

  const goTo = (next: number) => {
    setFlipped(false);
    setShowHint(false);
    setIndex((next + activeDeck.length) % activeDeck.length);
  };

  const shuffleDeck = () => {
    const shuffled = [...activeDeck].sort(() => Math.random() - 0.5);
    setDeck(shuffled);
    setIndex(0);
    setFlipped(false);
    setShowHint(false);
    setMastered(new Set());
  };

  const markMastered = () => {
    const next = new Set(mastered);
    if (next.has(safeIndex)) next.delete(safeIndex);
    else next.add(safeIndex);
    setMastered(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          Card {safeIndex + 1} / {activeDeck.length} · {mastered.size} mastered
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={shuffleDeck}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDeck(null);
              setIndex(0);
              setFlipped(false);
              setMastered(new Set());
              onGenerate();
            }}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New Set</span>
          </button>
        </div>
      </div>

      {/* Progress Track */}
      <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{width: `${progress}%`}}
        />
      </div>

      {/* 3D Flip Card */}
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl"
        style={{perspective: '1200px'}}
      >
        <motion.div
          animate={{rotateY: flipped ? 180 : 0}}
          transition={{duration: 0.42, ease: [0.16, 1, 0.3, 1]}}
          className="relative w-full min-h-[250px] preserve-3d"
        >
          {/* Front Face */}
          <div className="absolute inset-0 backface-hidden rounded-2xl border border-emerald-200/80 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 dark:from-emerald-950/50 dark:via-[#131A2E] dark:to-teal-950/30 p-6 flex flex-col justify-between shadow-sm">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Question
            </span>
            <p className="text-lg font-bold text-slate-900 dark:text-white leading-snug text-center my-4">
              {card.front}
            </p>
            <span className="text-xs text-slate-500 dark:text-slate-400 text-center">
              Tap card to reveal answer
            </span>
          </div>

          {/* Back Face */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/70 bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-6 flex flex-col justify-between shadow-md">
            <span className="text-xs font-semibold text-indigo-100">
              Answer
            </span>
            <p className="text-base font-medium leading-relaxed text-center my-4">
              {card.back}
            </p>
            <span className="text-xs text-indigo-100/80 text-center">
              Tap to flip back
            </span>
          </div>
        </motion.div>
      </button>

      {/* Hint toggle */}
      {card.hint && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="self-start min-h-[36px] flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
          </button>
          {showHint && (
            <p className="text-sm text-slate-600 dark:text-slate-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 rounded-xl px-3.5 py-2.5">
              {card.hint}
            </p>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => goTo(safeIndex - 1)}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Prev</span>
        </button>

        <button
          type="button"
          onClick={markMastered}
          className={`min-h-[44px] px-4 rounded-xl flex items-center gap-1.5 text-sm font-semibold transition-all cursor-pointer ${
            mastered.has(safeIndex)
              ? 'bg-emerald-600 text-white'
              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>{mastered.has(safeIndex) ? 'Mastered' : 'Got it'}</span>
        </button>

        <button
          type="button"
          onClick={() => goTo(safeIndex + 1)}
          className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center gap-1.5 text-sm font-semibold hover:opacity-90 cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {mastered.size === activeDeck.length && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-3.5 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
            All cards mastered!
          </p>
          <button
            type="button"
            onClick={() => {
              setMastered(new Set());
              setIndex(0);
              setFlipped(false);
            }}
            className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      )}
    </div>
  );
};
