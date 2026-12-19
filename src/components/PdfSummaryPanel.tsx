import React, {useRef, useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FilePlus2,
  FileText,
  Loader2,
  Upload,
} from 'lucide-react';
import {apiSummarizePdf} from '../lib/api';
import type {NoteSummary} from '../types';

interface PdfSummaryPanelProps {
  onSaveAsNote: (title: string, content: string, summary: NoteSummary) => void;
}

export const PdfSummaryPanel: React.FC<PdfSummaryPanelProps> = ({onSaveAsNote}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    title: string;
    overview: string;
    keyPoints: string[];
    noteContent: string;
  } | null>(null);

  const processFile = async (file: File) => {
    setError('');
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF document.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('PDF file must be under 15 MB.');
      return;
    }

    setFileName(file.name);
    setLoading(true);
    setResult(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = typeof reader.result === 'string' ? reader.result : '';
          resolve(res.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Could not read PDF file.'));
        reader.readAsDataURL(file);
      });

      const summary = await apiSummarizePdf({
        fileName: file.name,
        pdfBase64: base64,
        language,
      });
      setResult(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF summarization failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">Summary language</span>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
          {(
            [
              {id: 'en', label: 'English'},
              {id: 'ta', label: 'தமிழ்'},
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLanguage(opt.id)}
              className={`min-h-[32px] px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                language === opt.id
                  ? 'bg-white dark:bg-[#131A2E] text-sky-700 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) void processFile(dropped);
        }}
        onClick={() => fileRef.current?.click()}
        className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
          dragging
            ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/35'
            : 'border-slate-300 dark:border-slate-700 hover:border-sky-400 dark:hover:border-sky-500 bg-slate-50/60 dark:bg-[#0D1326]'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void processFile(f);
            e.target.value = '';
          }}
        />
        <div className="w-12 h-12 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto mb-3">
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <Upload className="w-6 h-6" />
          )}
        </div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          {loading ? `Analyzing ${fileName}...` : 'Upload PDF to Summarize'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Drop a file here or tap to browse · max 15 MB
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {result && !loading && (
        <div className="rounded-2xl border border-sky-200/80 dark:border-sky-800/60 bg-white dark:bg-[#131A2E] p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {result.title}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {fileName}
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {result.overview}
          </p>

          {result.keyPoints.length > 0 && (
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
              {result.keyPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          )}

          <div className="prose-note text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/80 dark:border-slate-800 pt-3 max-h-56 overflow-y-auto">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.noteContent}</ReactMarkdown>
          </div>

          <button
            type="button"
            onClick={() =>
              onSaveAsNote(result.title, result.noteContent, {
                overview: result.overview,
                keyPoints: result.keyPoints,
                actionItems: [],
              })
            }
            className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Save Summary as Note</span>
          </button>
        </div>
      )}
    </div>
  );
};
