import React, {useState} from 'react';
import {motion} from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {QuizQuestion} from '../types';

interface QuizViewProps {
  questions: QuizQuestion[] | null;
  loading: boolean;
  onGenerate: (difficulty: 'easy' | 'medium' | 'hard', count: number) => void;
  hasContent: boolean;
}

export const QuizView: React.FC<QuizViewProps> = ({
  questions,
  loading,
  onGenerate,
  hasContent,
}) => {
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [count, setCount] = useState(5);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);

  const resetAndGenerate = () => {
    setAnswers({});
    setFinished(false);
    onGenerate(difficulty, count);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Writing quiz questions from your note...
        </p>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div className="flex flex-col items-center py-10 px-3 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/14 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
          <ClipboardCheck className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          AI Quiz Generator
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xs">
          Test your understanding with instant feedback and explanations drawn straight from your note.
        </p>

        <div className="mt-5 flex flex-col gap-3 w-full max-w-xs">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            {(['easy', 'medium', 'hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficulty(level)}
                className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  difficulty === level
                    ? 'bg-white dark:bg-[#131A2E] text-amber-700 dark:text-amber-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 px-1">
            <span>Questions</span>
            <div className="flex items-center gap-1.5">
              {[3, 5, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`min-w-[36px] min-h-[34px] rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    count === n
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={!hasContent}
            onClick={resetAndGenerate}
            className="mt-1 w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
          >
            Generate Quiz
          </button>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, i) => (answers[i] === q.correctIndex ? acc + 1 : acc),
    0
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {answeredCount} / {questions.length} answered · {correctCount} correct
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setFinished(false);
            }}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={resetAndGenerate}
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New Quiz</span>
          </button>
        </div>
      </div>

      {finished && (
        <motion.div
          initial={{opacity: 0, scale: 0.96}}
          animate={{opacity: 1, scale: 1}}
          className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white p-5 shadow-md"
        >
          <p className="text-xs font-semibold text-amber-100">Quiz Score</p>
          <p className="mt-1 text-3xl font-extrabold font-display tabular-nums">
            {correctCount} / {questions.length}
          </p>
          <p className="mt-1 text-sm text-amber-50">
            {correctCount === questions.length
              ? 'Perfect score! You know this note thoroughly.'
              : correctCount >= Math.ceil(questions.length * 0.7)
              ? 'Strong recall. Review the explanations below to lock in the rest.'
              : 'Good warm-up. Try reviewing the summary or flashcards, then retake.'}
          </p>
        </motion.div>
      )}

      <div className="space-y-4">
        {questions.map((q, qi) => {
          const picked = answers[qi];
          const isAnswered = picked !== undefined;
          return (
            <motion.div
              key={qi}
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              transition={{delay: qi * 0.04}}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-4"
            >
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                <span className="font-mono text-amber-600 dark:text-amber-400 mr-1.5">
                  {qi + 1}.
                </span>
                {q.question}
              </p>

              <div className="mt-3 space-y-2">
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === q.correctIndex;
                  const isPicked = picked === oi;
                  let styleClass =
                    'border-slate-200 dark:border-slate-700/80 hover:border-amber-400 dark:hover:border-amber-500 text-slate-700 dark:text-slate-200';
                  if (isAnswered) {
                    if (isCorrect) {
                      styleClass =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-900 dark:text-emerald-200';
                    } else if (isPicked && !isCorrect) {
                      styleClass =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/45 text-rose-900 dark:text-rose-200';
                    } else {
                      styleClass =
                        'border-slate-200/60 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => {
                        const next = {...answers, [qi]: oi};
                        setAnswers(next);
                        if (Object.keys(next).length === questions.length) {
                          setFinished(true);
                        }
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm flex items-center justify-between gap-2 transition-all cursor-pointer disabled:cursor-default ${styleClass}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {isAnswered && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-xl px-3 py-2.5 leading-relaxed">
                  <strong>Why: </strong>
                  {q.explanation}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
