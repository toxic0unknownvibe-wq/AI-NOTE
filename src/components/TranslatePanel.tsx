import React, {useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeftRight,
  Check,
  Copy,
  FilePlus2,
  Languages,
  Loader2,
  Replace,
} from 'lucide-react';
import type {TranslationData} from '../types';

interface TranslatePanelProps {
  translation: TranslationData | null;
  loading: boolean;
  onTranslate: (targetLanguage: 'en' | 'ta') => void;
  onSaveAsNew: (title: string, content: string) => void;
  onReplaceCurrent: (title: string, content: string) => void;
  hasContent: boolean;
}

export const TranslatePanel: React.FC<TranslatePanelProps> = ({
  translation,
  loading,
  onTranslate,
  onSaveAsNew,
  onReplaceCurrent,
  hasContent,
}) => {
  const [target, setTarget] = useState<'ta' | 'en'>('ta');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!translation) return;
    await navigator.clipboard.writeText(
      `${translation.translatedTitle}\n\n${translation.translatedText}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1326] p-1.5">
        <button
          type="button"
          onClick={() => setTarget('ta')}
          className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap px-2 ${
            target === 'ta'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          To Tamil (தமிழ்)
        </button>
        <button
          type="button"
          onClick={() => setTarget((prev) => (prev === 'ta' ? 'en' : 'ta'))}
          aria-label="Swap target language"
          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setTarget('en')}
          className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap px-2 ${
            target === 'en'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          To English
        </button>
      </div>

      <button
        type="button"
        disabled={loading || !hasContent}
        onClick={() => onTranslate(target)}
        className="w-full min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Translating to {target === 'ta' ? 'Tamil' : 'English'}...</span>
          </>
        ) : (
          <>
            <Languages className="w-4 h-4" />
            <span>Translate Note to {target === 'ta' ? 'Tamil (தமிழ்)' : 'English'}</span>
          </>
        )}
      </button>

      {translation && !loading && (
        <div className="rounded-2xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/25 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-violet-700 dark:text-violet-300 font-medium">
              {translation.detectedLanguage} → {translation.targetLanguage === 'ta' ? 'Tamil (தமிழ்)' : 'English'}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[34px] px-2.5 rounded-lg border border-violet-200 dark:border-violet-800 text-xs font-medium text-violet-700 dark:text-violet-300 flex items-center gap-1 hover:bg-violet-100/70 dark:hover:bg-violet-900/40 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
            {translation.translatedTitle}
          </h4>

          <div className="prose-note text-sm text-slate-700 dark:text-slate-200 max-h-[320px] overflow-y-auto pr-1">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {translation.translatedText}
            </ReactMarkdown>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onSaveAsNew(translation.translatedTitle, translation.translatedText)
              }
              className="min-h-[42px] px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              <span>Save New Note</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onReplaceCurrent(translation.translatedTitle, translation.translatedText)
              }
              className="min-h-[42px] px-3 rounded-xl border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-100/70 dark:hover:bg-violet-900/40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Replace className="w-3.5 h-3.5 shrink-0" />
              <span>Replace Note</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
