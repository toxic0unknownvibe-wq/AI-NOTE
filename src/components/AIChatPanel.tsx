import React, {useEffect, useRef, useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {motion} from 'framer-motion';
import {
  Check,
  Copy,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import type {ChatMessage, NoteItem} from '../types';
import {apiChatWithAI} from '../lib/api';

interface AIChatPanelProps {
  activeNote: NoteItem | null;
  messages: ChatMessage[];
  onAddMessage: (msg: ChatMessage) => void;
  onClearChat: () => void;
}

const STARTERS_WITH_NOTE = [
  'Explain this note in simple terms',
  'List the top 5 takeaways to remember',
  'Translate the key idea into Tamil',
  'Give me 3 practice questions on this',
];

const STARTERS_GENERAL = [
  'Help me outline a study plan for this week',
  'Explain spaced repetition vs active recall',
  'Write a concise Tamil greeting and meaning',
  'Give me 5 productivity tips for quick notes',
];

export const AIChatPanel: React.FC<AIChatPanelProps> = ({
  activeNote,
  messages,
  onAddMessage,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [useNoteContext, setUseNoteContext] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, loading]);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setError('');
    setInput('');

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      noteId: useNoteContext && activeNote ? activeNote.id : '',
      role: 'user',
      content: clean,
      createdAt: Date.now(),
    };
    onAddMessage(userMsg);
    setLoading(true);

    try {
      const historyPayload = messages.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await apiChatWithAI({
        message: clean,
        noteTitle: useNoteContext && activeNote ? activeNote.title : undefined,
        noteContent: useNoteContext && activeNote ? activeNote.content : undefined,
        history: historyPayload,
      });

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        noteId: useNoteContext && activeNote ? activeNote.id : '',
        role: 'assistant',
        content: res.reply,
        createdAt: Date.now(),
      };
      onAddMessage(assistantMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI chat failed. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const starters = useNoteContext && activeNote ? STARTERS_WITH_NOTE : STARTERS_GENERAL;

  return (
    <div className="flex flex-col h-full min-h-[420px] max-w-3xl mx-auto w-full">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              AI Note Chat
            </h2>
            {activeNote && (
              <button
                type="button"
                onClick={() => setUseNoteContext((v) => !v)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 truncate max-w-[240px] cursor-pointer"
              >
                {useNoteContext
                  ? `Grounded in: ${activeNote.title}`
                  : 'General chat · tap to attach note'}
              </button>
            )}
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <img
              src="/src/assets/images/ainote_studio_visual_1797680849713.jpg"
              alt="AI Note layered stationery visual"
              referrerPolicy="no-referrer"
              className="w-56 h-32 object-cover rounded-2xl mb-5 opacity-95 border border-slate-200/70 dark:border-slate-800"
            />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Ask AI Note anything
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-sm">
              Ask follow-up questions in English or Tamil, simplify complex notes, or plan your next study session.
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
              {starters.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.2}}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                ) : (
                  <div className="prose-note">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    <button
                      type="button"
                      onClick={() => void handleCopy(m.id, m.content)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      {copiedId === m.id ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] px-4 py-3 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              <span>Thinking...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-end gap-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void sendMessage(input);
            }
          }}
          rows={1}
          placeholder={
            useNoteContext && activeNote
              ? 'Ask about this note in English or Tamil...'
              : 'Message AI Note...'
          }
          className="flex-1 min-h-[46px] max-h-32 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A2E] px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="min-h-[46px] min-w-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-sm transition-all cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
