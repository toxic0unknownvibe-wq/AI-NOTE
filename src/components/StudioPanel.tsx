import React, {useState} from 'react';
import {motion, AnimatePresence} from 'framer-motion';
import {
  AlignLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GitBranch,
  Languages,
  Layers,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  NoteItem,
  NoteStudyCache,
  NoteSummary,
  StudioTool,
} from '../types';
import {QuizView} from './QuizView';
import {FlashcardsView} from './FlashcardsView';
import {MindMapView} from './MindMapView';
import {TranslatePanel} from './TranslatePanel';
import {PdfSummaryPanel} from './PdfSummaryPanel';

interface StudioPanelProps {
  note: NoteItem | null;
  activeTool: StudioTool;
  onSelectTool: (tool: StudioTool) => void;
  studyCache: NoteStudyCache;
  loadingTool: StudioTool | null;
  error: string;
  onSummarize: (language: 'auto' | 'en' | 'ta') => void;
  onGenerateQuiz: (difficulty: 'easy' | 'medium' | 'hard', count: number) => void;
  onGenerateFlashcards: () => void;
  onGenerateMindMap: () => void;
  onTranslate: (targetLanguage: 'en' | 'ta') => void;
  onSaveNewNote: (title: string, content: string, summary?: NoteSummary) => void;
  onReplaceActiveNote: (title: string, content: string) => void;
}

const STUDIO_TABS: {id: StudioTool; label: string; icon: React.ComponentType<{className?: string}>; color: string}[] = [
  {id: 'summary', label: 'Summary', icon: AlignLeft, color: 'text-indigo-600 dark:text-indigo-400'},
  {id: 'quiz', label: 'Quiz', icon: ClipboardCheck, color: 'text-amber-600 dark:text-amber-400'},
  {id: 'flashcards', label: 'Cards', icon: Layers, color: 'text-emerald-600 dark:text-emerald-400'},
  {id: 'mindmap', label: 'Mind Map', icon: GitBranch, color: 'text-sky-600 dark:text-sky-400'},
  {id: 'translate', label: 'Translate', icon: Languages, color: 'text-violet-600 dark:text-violet-400'},
  {id: 'pdf', label: 'PDF', icon: FileText, color: 'text-rose-600 dark:text-rose-400'},
];

export const StudioPanel: React.FC<StudioPanelProps> = ({
  note,
  activeTool,
  onSelectTool,
  studyCache,
  loadingTool,
  error,
  onSummarize,
  onGenerateQuiz,
  onGenerateFlashcards,
  onGenerateMindMap,
  onTranslate,
  onSaveNewNote,
  onReplaceActiveNote,
}) => {
  const [summaryLang, setSummaryLang] = useState<'auto' | 'en' | 'ta'>('auto');
  const hasContent = Boolean(note && note.content.trim().length > 0);
  const hasSummary = Boolean(note && note.summary.overview.trim().length > 0);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Animated Segmented Tool Bar */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 overflow-x-auto no-scrollbar">
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTool(tab.id)}
              className={`relative min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="studio-tab-pill"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-[#131A2E] shadow-sm"
                />
              )}
              <Icon className={`relative z-10 w-3.5 h-3.5 ${active ? tab.color : ''}`} />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!note && activeTool !== 'pdf' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-8 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Select a note to launch AI tools
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Open any note to summarize, quiz, build flashcards, draw mind maps, or translate between English and Tamil.
          </p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTool}
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -6}}
            transition={{duration: 0.18}}
            className="flex-1"
          >
            {activeTool === 'summary' && note && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                    {(
                      [
                        {id: 'auto', label: 'Auto'},
                        {id: 'en', label: 'English'},
                        {id: 'ta', label: 'தமிழ்'},
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSummaryLang(opt.id)}
                        className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          summaryLang === opt.id
                            ? 'bg-white dark:bg-[#131A2E] text-indigo-700 dark:text-indigo-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={loadingTool === 'summary' || !hasContent}
                    onClick={() => onSummarize(summaryLang)}
                    className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    {loadingTool === 'summary' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Summarizing...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{hasSummary ? 'Refresh Summary' : 'Summarize Note'}</span>
                      </>
                    )}
                  </button>
                </div>

                {loadingTool === 'summary' ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-8 flex flex-col items-center gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Reading and distilling your note...
                    </p>
                  </div>
                ) : hasSummary ? (
                  <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/40 dark:from-indigo-950/35 dark:via-[#131A2E] dark:to-violet-950/20 p-5 flex flex-col gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1.5">
                        Overview
                      </h4>
                      <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                        {note.summary.overview}
                      </p>
                    </div>

                    {note.summary.keyPoints.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-2">
                          Key Takeaways
                        </h4>
                        <ul className="space-y-2">
                          {note.summary.keyPoints.map((pt, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-snug"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {note.summary.actionItems.length > 0 && (
                      <div className="border-t border-indigo-200/60 dark:border-slate-800 pt-3">
                        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                          Next Steps
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">
                          {note.summary.actionItems.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-10 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3">
                      <AlignLeft className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Gemini Summarization
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xs mx-auto">
                      Generate a crisp executive overview, key points, and next steps in English or Tamil.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'quiz' && (
              <QuizView
                questions={studyCache.quiz ?? null}
                loading={loadingTool === 'quiz'}
                onGenerate={onGenerateQuiz}
                hasContent={hasContent}
              />
            )}

            {activeTool === 'flashcards' && (
              <FlashcardsView
                cards={studyCache.flashcards ?? null}
                loading={loadingTool === 'flashcards'}
                onGenerate={onGenerateFlashcards}
                hasContent={hasContent}
              />
            )}

            {activeTool === 'mindmap' && (
              <MindMapView
                data={studyCache.mindmap ?? null}
                loading={loadingTool === 'mindmap'}
                onGenerate={onGenerateMindMap}
                hasContent={hasContent}
              />
            )}

            {activeTool === 'translate' && (
              <TranslatePanel
                translation={studyCache.translation ?? null}
                loading={loadingTool === 'translate'}
                onTranslate={onTranslate}
                onSaveAsNew={(t, c) => onSaveNewNote(t, c)}
                onReplaceCurrent={(t, c) => onReplaceActiveNote(t, c)}
                hasContent={hasContent}
              />
            )}

            {activeTool === 'pdf' && (
              <PdfSummaryPanel
                onSaveAsNote={(t, c, s) => onSaveNewNote(t, c, s)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};
