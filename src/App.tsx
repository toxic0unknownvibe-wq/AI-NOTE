import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {AnimatePresence, motion} from 'framer-motion';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  Cloud,
  Eye,
  FileText,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  PenLine,
  Pin,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  createCloudChatMessage,
  createCloudNote,
  deleteCloudChatMessage,
  deleteCloudNote,
  fetchCloudChat,
  fetchUserNotes,
  saveCloudStudyArtifact,
  toggleCloudNotePin,
  updateCloudNoteBody,
  updateCloudNoteSummary,
} from './lib/firestoreNotes';
import {
  apiGenerateFlashcards,
  apiGenerateMindMap,
  apiGenerateQuiz,
  apiSummarizeNote,
  apiTranslateText,
} from './lib/api';
import {
  countWords,
  formatShortDate,
  NOTE_COLOR_LIST,
  NOTE_COLORS,
} from './lib/colors';
import {STARTER_NOTES} from './lib/starterNotes';
import type {
  ChatMessage,
  MainView,
  NoteColor,
  NoteItem,
  NoteSourceType,
  NoteStudyCache,
  NoteSummary,
  StudioTool,
} from './types';
import {PWAInstallButton, OfflineIndicator} from './components/PWAInstallButton';
import {VoiceNotePanel} from './components/VoiceNotePanel';
import {AIChatPanel} from './components/AIChatPanel';
import {StudioPanel} from './components/StudioPanel';

const LOCAL_NOTES_KEY = 'ainote-local-notes-v1';
const LOCAL_CHAT_KEY = 'ainote-local-chat-v1';
const LOCAL_STUDY_KEY = 'ainote-local-study-v1';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors gracefully
  }
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains('dark')
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [notes, setNotes] = useState<NoteItem[]>(() =>
    loadLocal<NoteItem[]>(LOCAL_NOTES_KEY, STARTER_NOTES)
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadLocal<ChatMessage[]>(LOCAL_CHAT_KEY, [])
  );
  const [studyCacheMap, setStudyCacheMap] = useState<Record<string, NoteStudyCache>>(() =>
    loadLocal<Record<string, NoteStudyCache>>(LOCAL_STUDY_KEY, {})
  );

  const [view, setView] = useState<MainView>('notes');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [studioTool, setStudioTool] = useState<StudioTool>('summary');
  const [showMobileStudio, setShowMobileStudio] = useState(false);
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [searchQuery, setSearchQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<NoteColor | 'all'>('all');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loadingTool, setLoadingTool] = useState<StudioTool | null>(null);
  const [studioError, setStudioError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Theme sync
  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('ainote-theme', next ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  // Persist local cache whenever offline/guest
  useEffect(() => {
    if (!user) {
      saveLocal(LOCAL_NOTES_KEY, notes);
    }
  }, [notes, user]);

  useEffect(() => {
    if (!user) {
      saveLocal(LOCAL_CHAT_KEY, chatMessages);
    }
  }, [chatMessages, user]);

  useEffect(() => {
    saveLocal(LOCAL_STUDY_KEY, studyCacheMap);
  }, [studyCacheMap]);

  // Handle PWA shortcut launch actions (?action=new / ?action=voice)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (action === 'voice') {
      setView('voice');
    } else if (action === 'new') {
      const fresh: NoteItem = {
        id: createId('note'),
        ownerId: 'local',
        title: 'New Note',
        content: '',
        color: 'indigo',
        category: '',
        sourceType: 'text',
        pinned: false,
        summary: {overview: '', keyPoints: [], actionItems: []},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setNotes((prev) => [fresh, ...prev]);
      setSelectedNoteId(fresh.id);
      setView('notes');
    }
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setSyncing(true);
        try {
          const [cloudNotes, cloudChat] = await Promise.all([
            fetchUserNotes(nextUser.uid),
            fetchCloudChat(nextUser.uid),
          ]);
          setNotes(cloudNotes);
          setChatMessages(cloudChat);
          setSelectedNoteId(null);
          showToast('Synced with AI Note Cloud');
        } catch (err) {
          console.error(err);
          showToast('Cloud sync failed — check connection');
        } finally {
          setSyncing(false);
        }
      } else {
        setNotes(loadLocal<NoteItem[]>(LOCAL_NOTES_KEY, STARTER_NOTES));
        setChatMessages(loadLocal<ChatMessage[]>(LOCAL_CHAT_KEY, []));
      }
    });
    return unsub;
  }, [showToast]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (colorFilter !== 'all' && n.color !== colorFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, searchQuery, colorFilter]);

  // Create Note
  const handleCreateNote = useCallback(
    (opts?: {
      title?: string;
      content?: string;
      color?: NoteColor;
      category?: string;
      sourceType?: NoteSourceType;
      summary?: NoteSummary;
    }) => {
      const now = Date.now();
      const fresh: NoteItem = {
        id: createId('note'),
        ownerId: user?.uid ?? 'local',
        title: opts?.title?.trim() || 'Untitled Note',
        content: opts?.content ?? '',
        color: opts?.color ?? 'indigo',
        category: opts?.category ?? '',
        sourceType: opts?.sourceType ?? 'text',
        pinned: false,
        summary: opts?.summary ?? {overview: '', keyPoints: [], actionItems: []},
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [fresh, ...prev]);
      setSelectedNoteId(fresh.id);
      setView('notes');
      setShowMobileStudio(false);
      setEditorMode(opts?.content ? 'preview' : 'write');
      if (user) {
        void createCloudNote(user.uid, fresh).catch(() =>
          showToast('Could not save note to cloud')
        );
      }
      showToast('Note created');
      return fresh;
    },
    [user, showToast]
  );

  // Debounced update for editing note
  const handleUpdateNote = useCallback(
    (noteId: string, patch: Partial<Pick<NoteItem, 'title' | 'content' | 'color' | 'category' | 'pinned'>>) => {
      let updatedSnapshot: NoteItem | null = null;
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== noteId) return n;
          updatedSnapshot = {...n, ...patch, updatedAt: Date.now()};
          return updatedSnapshot;
        })
      );

      if (user && updatedSnapshot) {
        const snapshot = updatedSnapshot as NoteItem;
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          void updateCloudNoteBody(user.uid, snapshot).catch(() =>
            showToast('Cloud save failed')
          );
        }, 1200);
      }
    },
    [user, showToast]
  );

  const handleTogglePin = useCallback(
    (note: NoteItem, e?: React.MouseEvent) => {
      e?.stopPropagation();
      const nextPin = !note.pinned;
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? {...n, pinned: nextPin, updatedAt: Date.now()} : n))
      );
      if (user) {
        void toggleCloudNotePin(user.uid, note.id, nextPin).catch(() =>
          showToast('Could not update pin status')
        );
      }
    },
    [user, showToast]
  );

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setNotes((prev) => prev.filter((n) => n.id !== target.id));
    if (selectedNoteId === target.id) {
      setSelectedNoteId(null);
    }
    if (user) {
      void deleteCloudNote(user.uid, target.id).catch(() =>
        showToast('Could not delete cloud note')
      );
    }
    showToast('Note deleted');
  }, [deleteTarget, selectedNoteId, user, showToast]);

  // Import local notes to cloud (explicit user button)
  const handleImportLocalToCloud = async () => {
    if (!user) return;
    const localNotes = loadLocal<NoteItem[]>(LOCAL_NOTES_KEY, []);
    if (localNotes.length === 0) {
      showToast('No local notes to import');
      return;
    }
    setSyncing(true);
    try {
      for (const n of localNotes.slice(0, 10)) {
        const imported: NoteItem = {
          ...n,
          id: createId('imp'),
          ownerId: user.uid,
        };
        await createCloudNote(user.uid, imported);
      }
      const refreshed = await fetchUserNotes(user.uid);
      setNotes(refreshed);
      showToast(`Imported ${Math.min(localNotes.length, 10)} notes to cloud`);
    } catch {
      showToast('Import failed');
    } finally {
      setSyncing(false);
    }
  };

  // Auth actions
  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      showToast('Sign-in was cancelled or blocked');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setSelectedNoteId(null);
      showToast('Signed out');
    } catch {
      showToast('Could not sign out');
    }
  };

  // AI Studio handlers
  const handleSummarize = async (language: 'auto' | 'en' | 'ta') => {
    if (!activeNote) return;
    setStudioError('');
    setLoadingTool('summary');
    try {
      const summary = await apiSummarizeNote(activeNote.title, activeNote.content, language);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === activeNote.id ? {...n, summary, updatedAt: Date.now()} : n
        )
      );
      if (user) {
        void updateCloudNoteSummary(user.uid, activeNote.id, summary);
      }
      showToast('Summary ready');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Summarization failed.');
    } finally {
      setLoadingTool(null);
    }
  };

  const handleGenerateQuiz = async (difficulty: 'easy' | 'medium' | 'hard', count: number) => {
    if (!activeNote) return;
    setStudioError('');
    setLoadingTool('quiz');
    try {
      const res = await apiGenerateQuiz({
        title: activeNote.title,
        content: activeNote.content,
        count,
        difficulty,
      });
      setStudyCacheMap((prev) => ({
        ...prev,
        [activeNote.id]: {...(prev[activeNote.id] || {}), quiz: res.questions},
      }));
      if (user) {
        void saveCloudStudyArtifact(user.uid, activeNote.id, 'quiz', {questions: res.questions});
      }
      showToast('Quiz generated');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setLoadingTool(null);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (!activeNote) return;
    setStudioError('');
    setLoadingTool('flashcards');
    try {
      const res = await apiGenerateFlashcards({
        title: activeNote.title,
        content: activeNote.content,
        count: 6,
      });
      setStudyCacheMap((prev) => ({
        ...prev,
        [activeNote.id]: {...(prev[activeNote.id] || {}), flashcards: res.cards},
      }));
      if (user) {
        void saveCloudStudyArtifact(user.uid, activeNote.id, 'flashcards', {cards: res.cards});
      }
      showToast('Flashcards ready');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Flashcard generation failed.');
    } finally {
      setLoadingTool(null);
    }
  };

  const handleGenerateMindMap = async () => {
    if (!activeNote) return;
    setStudioError('');
    setLoadingTool('mindmap');
    try {
      const res = await apiGenerateMindMap({
        title: activeNote.title,
        content: activeNote.content,
      });
      setStudyCacheMap((prev) => ({
        ...prev,
        [activeNote.id]: {...(prev[activeNote.id] || {}), mindmap: res},
      }));
      if (user) {
        void saveCloudStudyArtifact(user.uid, activeNote.id, 'mindmap', {
          rootLabel: res.rootLabel,
          branches: res.branches,
        });
      }
      showToast('Mind map built');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Mind map generation failed.');
    } finally {
      setLoadingTool(null);
    }
  };

  const handleTranslate = async (targetLanguage: 'en' | 'ta') => {
    if (!activeNote) return;
    setStudioError('');
    setLoadingTool('translate');
    try {
      const res = await apiTranslateText({
        title: activeNote.title,
        text: activeNote.content,
        targetLanguage,
      });
      const translation = {...res, targetLanguage};
      setStudyCacheMap((prev) => ({
        ...prev,
        [activeNote.id]: {...(prev[activeNote.id] || {}), translation},
      }));
      if (user) {
        void saveCloudStudyArtifact(user.uid, activeNote.id, 'translation', translation);
      }
      showToast(targetLanguage === 'ta' ? 'Translated to Tamil' : 'Translated to English');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoadingTool(null);
    }
  };

  // Chat handlers
  const handleAddChatMessage = (msg: ChatMessage) => {
    setChatMessages((prev) => [...prev, msg]);
    if (user) {
      void createCloudChatMessage(user.uid, msg).catch(() => {});
    }
  };

  const handleClearChat = () => {
    const old = [...chatMessages];
    setChatMessages([]);
    if (user) {
      for (const m of old) {
        void deleteCloudChatMessage(user.uid, m.id).catch(() => {});
      }
    }
    showToast('Chat cleared');
  };

  const openStudioWithTool = (tool: StudioTool) => {
    setStudioTool(tool);
    setStudioError('');
    setView('studio');
    setSidebarOpen(false);
  };

  const currentStudyCache: NoteStudyCache = activeNote ? studyCacheMap[activeNote.id] || {} : {};

  // Shared sidebar body
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full p-4 gap-5">
      {/* Brand mark */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setView('notes');
            setSelectedNoteId(null);
            setSidebarOpen(false);
          }}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <img
            src="/icon.svg"
            alt="AI Note logo"
            className="w-8 h-8 rounded-xl shadow-sm shrink-0"
          />
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            AI Note
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onClick={() => {
          handleCreateNote({color: colorFilter === 'all' ? 'indigo' : colorFilter});
          setSidebarOpen(false);
        }}
        className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>New Note</span>
      </button>

      {/* Primary Navigation */}
      <nav className="flex flex-col gap-1">
        {(
          [
            {id: 'notes', label: 'All Notes', icon: BookOpen, count: notes.length, accent: 'text-indigo-600 dark:text-indigo-400'},
            {id: 'voice', label: 'Voice Note', icon: Mic, accent: 'text-rose-600 dark:text-rose-400'},
            {id: 'chat', label: 'AI Chat', icon: MessageSquare, accent: 'text-violet-600 dark:text-violet-400'},
            {id: 'studio', label: 'Study Studio', icon: Sparkles, accent: 'text-amber-600 dark:text-amber-400'},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-indigo-50 dark:bg-indigo-950/55 text-slate-900 dark:text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${active ? item.accent : ''}`} />
                <span>{item.label}</span>
              </span>
              {'count' in item && (
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => openStudioWithTool('pdf')}
          className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <span>Summarize PDF</span>
        </button>
      </nav>

      {/* Color Swatch Filter */}
      <div>
        <p className="px-3 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          Color Filter
        </p>
        <div className="px-3 flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setColorFilter('all');
              setView('notes');
            }}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              colorFilter === 'all'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All
          </button>
          {NOTE_COLOR_LIST.filter((c) => c.id !== 'slate').map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setColorFilter(colorFilter === c.id ? 'all' : c.id);
                setView('notes');
              }}
              aria-label={`Filter by ${c.label}`}
              className={`w-6 h-6 rounded-full ${c.swatch} transition-transform hover:scale-110 cursor-pointer ${
                colorFilter === c.id ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#0F1629]' : ''
              }`}
            />
          ))}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="mt-auto flex flex-col gap-2.5 pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <PWAInstallButton />

        <button
          type="button"
          onClick={toggleDark}
          className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>
          </span>
          <span className="text-xs text-slate-400">{dark ? 'Dark' : 'Light'}</span>
        </button>

        {authReady && (
          user ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {user.displayName || 'Synced Account'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                    <Cloud className="w-3 h-3 text-emerald-500 shrink-0" />
                    <span>{syncing ? 'Syncing...' : 'Cloud sync active'}</span>
                  </p>
                </div>
              </div>
              {notes.length === 0 && (
                <button
                  type="button"
                  onClick={() => void handleImportLocalToCloud()}
                  disabled={syncing}
                  className="min-h-[34px] rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                >
                  Import Local Notes
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[34px] rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 flex items-center justify-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Sync with Google</span>
            </button>
          )
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FC] dark:bg-[#0B1020] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0F1629]/95 sticky top-0 h-screen overflow-y-auto">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{x: -290}}
              animate={{x: 0}}
              exit={{x: -290}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="lg:hidden fixed inset-y-0 left-0 z-50 w-[280px] bg-white dark:bg-[#0F1629] border-r border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto"
            >
              {renderSidebarContent()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Bar (Strict 1-row, clean 3 zones) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 lg:px-6 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1020]/85 backdrop-blur-md flex items-center justify-between gap-4">
          {/* Zone 1: Menu (mobile) + Brand / Back */}
          <div className="flex items-center gap-2 min-w-0">
            {activeNote && view === 'notes' ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedNoteId(null);
                  setShowMobileStudio(false);
                }}
                aria-label="Back to notes list"
                className="min-h-[40px] px-2.5 -ml-1 rounded-xl flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Notes</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open menu"
                  className="lg:hidden min-h-[40px] min-w-[40px] -ml-1.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <span className="lg:hidden font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  AI Note
                </span>
                <span className="hidden lg:inline font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  {view === 'notes'
                    ? 'Notes'
                    : view === 'voice'
                    ? 'Voice Note'
                    : view === 'chat'
                    ? 'AI Chat'
                    : 'Study Studio'}
                </span>
              </>
            )}
          </div>

          {/* Zone 2: Clean single-line search (desktop Notes view) */}
          {view === 'notes' && !activeNote ? (
            <div className="hidden sm:flex items-center relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, topics, Tamil or English..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-transparent focus:border-indigo-400 dark:focus:border-indigo-500 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Zone 3: Single crisp primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle theme"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {dark ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-indigo-500" />}
            </button>
            <button
              type="button"
              onClick={() => handleCreateNote()}
              className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 min-w-0">
          <AnimatePresence mode="wait">
            {/* VIEW: NOTES LIST */}
            {view === 'notes' && !activeNote && (
              <motion.div
                key="notes-grid"
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.2}}
                className="max-w-6xl mx-auto flex flex-col gap-6"
              >
                {/* Mobile Search */}
                <div className="sm:hidden relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes..."
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Quick Action Launch Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      {
                        label: 'Voice Note',
                        sub: 'Speak & transcribe',
                        icon: Mic,
                        bg: 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-900/60',
                        iconBg: 'bg-rose-500 text-white',
                        action: () => setView('voice'),
                      },
                      {
                        label: 'PDF Summary',
                        sub: 'Extract key notes',
                        icon: FileText,
                        bg: 'bg-sky-50/90 dark:bg-sky-950/35 border-sky-200/80 dark:border-sky-900/60',
                        iconBg: 'bg-sky-500 text-white',
                        action: () => openStudioWithTool('pdf'),
                      },
                      {
                        label: 'AI Chat',
                        sub: 'Ask in EN / தமிழ்',
                        icon: MessageSquare,
                        bg: 'bg-violet-50/90 dark:bg-violet-950/35 border-violet-200/80 dark:border-violet-900/60',
                        iconBg: 'bg-violet-500 text-white',
                        action: () => setView('chat'),
                      },
                      {
                        label: 'Study Studio',
                        sub: 'Quiz · Cards · Map',
                        icon: Sparkles,
                        bg: 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60',
                        iconBg: 'bg-amber-500 text-white',
                        action: () => {
                          if (!selectedNoteId && notes[0]) setSelectedNoteId(notes[0].id);
                          openStudioWithTool('quiz');
                        },
                      },
                    ] as const
                  ).map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.label}
                        type="button"
                        onClick={card.action}
                        className={`rounded-2xl border p-4 text-left flex items-center gap-3 hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer ${card.bg}`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${card.iconBg}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {card.label}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                            {card.sub}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Notes Count Heading */}
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {colorFilter === 'all' ? 'Your Notes' : `${NOTE_COLORS[colorFilter].label} Notes`}
                    <span className="ml-2 font-mono tabular-nums text-xs font-medium text-slate-400">
                      {filteredNotes.length}
                    </span>
                  </h2>
                  {colorFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setColorFilter('all')}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Clear filter
                    </button>
                  )}
                </div>

                {/* Notes Grid or Empty State */}
                {filteredNotes.length === 0 ? (
                  <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] overflow-hidden grid md:grid-cols-2 items-stretch">
                    <img
                      src="/src/assets/images/ainote_empty_desk_1797680851363.jpg"
                      alt="Blank notebook and colorful index tabs"
                      referrerPolicy="no-referrer"
                      className="w-full h-56 md:h-full object-cover"
                    />
                    <div className="p-8 flex flex-col justify-center items-start gap-3">
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                        {searchQuery ? 'No matching notes' : 'Start your first note'}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        Write ideas, record a voice note in English or Tamil, or upload a PDF to build summaries, quizzes, flashcards, and mind maps instantly.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCreateNote()}
                        className="mt-2 min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create Note</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredNotes.map((note, idx) => {
                      const theme = NOTE_COLORS[note.color] || NOTE_COLORS.indigo;
                      const previewText = note.content
                        .replace(/[#*_`>]/g, '')
                        .replace(/\n+/g, ' ')
                        .trim();
                      return (
                        <motion.article
                          key={note.id}
                          initial={{opacity: 0, y: 12}}
                          animate={{opacity: 1, y: 0}}
                          transition={{delay: Math.min(idx * 0.03, 0.24), duration: 0.24}}
                          onClick={() => {
                            setSelectedNoteId(note.id);
                            setEditorMode('write');
                            setShowMobileStudio(false);
                            setStudioError('');
                          }}
                          className={`group rounded-2xl border p-5 flex flex-col justify-between gap-4 min-h-[184px] hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer ${theme.cardBg} ${theme.cardBorder}`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                                {note.title || 'Untitled Note'}
                              </h3>
                              <button
                                type="button"
                                onClick={(e) => handleTogglePin(note, e)}
                                aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                                className={`min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  note.pinned
                                    ? `${theme.accentText} bg-white/70 dark:bg-slate-900/50`
                                    : 'text-slate-400 opacity-70 group-hover:opacity-100 hover:bg-white/60 dark:hover:bg-slate-900/40'
                                }`}
                              >
                                <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'fill-current' : ''}`} />
                              </button>
                            </div>

                            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                              {previewText || 'Empty note — tap to start writing.'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-900/6 dark:border-white/8">
                            <span className="truncate">
                              {note.category || (note.sourceType === 'voice' ? 'Voice' : note.sourceType === 'pdf' ? 'PDF' : 'Note')}
                              {' · '}
                              {formatShortDate(note.updatedAt)}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono tabular-nums">
                                {countWords(note.content)}w
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget(note);
                                }}
                                aria-label={`Delete ${note.title}`}
                                className="min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW: SPLIT NOTE EDITOR + LIVE AI STUDIO */}
            {view === 'notes' && activeNote && (
              <motion.div
                key={`editor-${activeNote.id}`}
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.2}}
                className="max-w-7xl mx-auto flex flex-col gap-4"
              >
                {/* Mobile toggle between Editor and AI Studio */}
                <div className="xl:hidden flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setShowMobileStudio(false)}
                    className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      !showMobileStudio
                        ? 'bg-white dark:bg-[#131A2E] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    <span>Editor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMobileStudio(true)}
                    className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      showMobileStudio
                        ? 'bg-white dark:bg-[#131A2E] text-indigo-700 dark:text-indigo-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Studio</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Editor Pane */}
                  <section
                    className={`xl:col-span-6 rounded-3xl border p-5 sm:p-6 flex flex-col gap-4 min-h-[540px] ${
                      NOTE_COLORS[activeNote.color].cardBg
                    } ${NOTE_COLORS[activeNote.color].cardBorder} ${
                      showMobileStudio ? 'hidden xl:flex' : 'flex'
                    }`}
                  >
                    {/* Note Toolbar */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {NOTE_COLOR_LIST.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleUpdateNote(activeNote.id, {color: c.id})}
                            aria-label={`Set color ${c.label}`}
                            className={`w-5 h-5 rounded-full ${c.swatch} transition-transform hover:scale-110 cursor-pointer ${
                              activeNote.color === c.id ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : ''
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70">
                          <button
                            type="button"
                            onClick={() => setEditorMode('write')}
                            className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              editorMode === 'write'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <PenLine className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorMode('preview')}
                            className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              editorMode === 'preview'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>Read</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleTogglePin(activeNote)}
                          aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                          className={`min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center cursor-pointer ${
                            activeNote.pinned
                              ? 'bg-white/80 dark:bg-slate-900/60 text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-500 hover:bg-white/60 dark:hover:bg-slate-900/40'
                          }`}
                        >
                          <Pin className={`w-4 h-4 ${activeNote.pinned ? 'fill-current' : ''}`} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(activeNote)}
                          aria-label="Delete note"
                          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={activeNote.title}
                      onChange={(e) => handleUpdateNote(activeNote.id, {title: e.target.value})}
                      placeholder="Note title..."
                      className="w-full bg-transparent font-display text-2xl font-extrabold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none leading-tight"
                    />

                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <input
                        type="text"
                        value={activeNote.category}
                        onChange={(e) => handleUpdateNote(activeNote.id, {category: e.target.value})}
                        placeholder="Add topic (e.g. Biology, Work)"
                        className="bg-transparent border-b border-transparent focus:border-indigo-400 text-xs text-slate-700 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none w-48"
                      />
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{countWords(activeNote.content)} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(activeNote.updatedAt)}</span>
                    </div>

                    {editorMode === 'write' ? (
                      <textarea
                        value={activeNote.content}
                        onChange={(e) => handleUpdateNote(activeNote.id, {content: e.target.value})}
                        placeholder="Write your note in English or Tamil... Markdown is supported."
                        className="flex-1 w-full min-h-[360px] bg-transparent text-[15px] text-slate-800 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed focus:outline-none resize-none"
                      />
                    ) : (
                      <div className="flex-1 prose-note text-[15px] text-slate-800 dark:text-slate-100 overflow-y-auto">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {activeNote.content || '*Nothing written yet.*'}
                        </ReactMarkdown>
                      </div>
                    )}
                  </section>

                  {/* Embedded AI Study Studio Pane */}
                  <section
                    className={`xl:col-span-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-5 sm:p-6 min-h-[540px] ${
                      showMobileStudio ? 'block' : 'hidden xl:block'
                    }`}
                  >
                    <StudioPanel
                      note={activeNote}
                      activeTool={studioTool}
                      onSelectTool={(t) => {
                        setStudioTool(t);
                        setStudioError('');
                      }}
                      studyCache={currentStudyCache}
                      loadingTool={loadingTool}
                      error={studioError}
                      onSummarize={(lang) => void handleSummarize(lang)}
                      onGenerateQuiz={(diff, c) => void handleGenerateQuiz(diff, c)}
                      onGenerateFlashcards={() => void handleGenerateFlashcards()}
                      onGenerateMindMap={() => void handleGenerateMindMap()}
                      onTranslate={(lang) => void handleTranslate(lang)}
                      onSaveNewNote={(t, c, s) =>
                        handleCreateNote({
                          title: t,
                          content: c,
                          summary: s,
                          sourceType: s ? 'pdf' : 'text',
                          color: s ? 'sky' : 'violet',
                        })
                      }
                      onReplaceActiveNote={(t, c) => {
                        handleUpdateNote(activeNote.id, {title: t, content: c});
                        showToast('Note replaced with translation');
                      }}
                    />
                  </section>
                </div>
              </motion.div>
            )}

            {/* VIEW: VOICE NOTE */}
            {view === 'voice' && (
              <motion.div
                key="voice-view"
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.2}}
                className="py-2"
              >
                <VoiceNotePanel
                  hasActiveNote={Boolean(activeNote)}
                  onSaveAsNote={(t, c) =>
                    handleCreateNote({
                      title: t,
                      content: c,
                      color: 'rose',
                      category: 'Voice',
                      sourceType: 'voice',
                    })
                  }
                  onAppendToActive={
                    activeNote
                      ? (text) => {
                          handleUpdateNote(activeNote.id, {
                            content: `${activeNote.content}\n\n${text}`.trim(),
                          });
                          setView('notes');
                          showToast('Transcript appended to note');
                        }
                      : undefined
                  }
                />
              </motion.div>
            )}

            {/* VIEW: AI CHAT */}
            {view === 'chat' && (
              <motion.div
                key="chat-view"
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.2}}
                className="h-[calc(100vh-148px)] lg:h-[calc(100vh-120px)] flex flex-col"
              >
                <AIChatPanel
                  activeNote={activeNote}
                  messages={chatMessages}
                  onAddMessage={handleAddChatMessage}
                  onClearChat={handleClearChat}
                />
              </motion.div>
            )}

            {/* VIEW: STANDALONE STUDY STUDIO */}
            {view === 'studio' && (
              <motion.div
                key="studio-view"
                initial={{opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.2}}
                className="max-w-4xl mx-auto flex flex-col gap-5"
              >
                {/* Note selector when inside Studio */}
                {notes.length > 0 && studioTool !== 'pdf' && (
                  <div className="flex items-center gap-3 flex-wrap">
                    <label
                      htmlFor="studio-note-select"
                      className="text-xs font-semibold text-slate-500 dark:text-slate-400"
                    >
                      Source note
                    </label>
                    <select
                      id="studio-note-select"
                      value={activeNote?.id ?? notes[0]?.id ?? ''}
                      onChange={(e) => {
                        setSelectedNoteId(e.target.value);
                        setStudioError('');
                      }}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A2E] text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-xs truncate"
                    >
                      {notes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-5 sm:p-6">
                  <StudioPanel
                    note={activeNote ?? notes[0] ?? null}
                    activeTool={studioTool}
                    onSelectTool={(t) => {
                      setStudioTool(t);
                      setStudioError('');
                    }}
                    studyCache={
                      (activeNote ?? notes[0])
                        ? studyCacheMap[(activeNote ?? notes[0]).id] || {}
                        : {}
                    }
                    loadingTool={loadingTool}
                    error={studioError}
                    onSummarize={(lang) => {
                      if (!activeNote && notes[0]) setSelectedNoteId(notes[0].id);
                      void handleSummarize(lang);
                    }}
                    onGenerateQuiz={(d, c) => {
                      if (!activeNote && notes[0]) setSelectedNoteId(notes[0].id);
                      void handleGenerateQuiz(d, c);
                    }}
                    onGenerateFlashcards={() => {
                      if (!activeNote && notes[0]) setSelectedNoteId(notes[0].id);
                      void handleGenerateFlashcards();
                    }}
                    onGenerateMindMap={() => {
                      if (!activeNote && notes[0]) setSelectedNoteId(notes[0].id);
                      void handleGenerateMindMap();
                    }}
                    onTranslate={(lang) => {
                      if (!activeNote && notes[0]) setSelectedNoteId(notes[0].id);
                      void handleTranslate(lang);
                    }}
                    onSaveNewNote={(t, c, s) =>
                      handleCreateNote({
                        title: t,
                        content: c,
                        summary: s,
                        sourceType: s ? 'pdf' : 'text',
                        color: s ? 'sky' : 'violet',
                      })
                    }
                    onReplaceActiveNote={(t, c) => {
                      const target = activeNote ?? notes[0];
                      if (!target) return;
                      handleUpdateNote(target.id, {title: t, content: c});
                      showToast('Note replaced with translation');
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Android-Friendly Fixed Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0F1629]/95 backdrop-blur-md safe-bottom"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {(
            [
              {id: 'notes', label: 'Notes', icon: BookOpen, activeColor: 'text-indigo-600 dark:text-indigo-400'},
              {id: 'voice', label: 'Voice', icon: Mic, activeColor: 'text-rose-600 dark:text-rose-400'},
              {id: 'chat', label: 'AI Chat', icon: MessageSquare, activeColor: 'text-violet-600 dark:text-violet-400'},
              {id: 'studio', label: 'Studio', icon: Sparkles, activeColor: 'text-amber-600 dark:text-amber-400'},
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setView(tab.id);
                  if (tab.id === 'notes') setShowMobileStudio(false);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? tab.activeColor : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Delete note confirmation"
          >
            <motion.div
              initial={{scale: 0.94, opacity: 0}}
              animate={{scale: 1, opacity: 1}}
              exit={{scale: 0.94, opacity: 0}}
              className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Delete note?
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                “{deleteTarget.title}” will be permanently removed.
              </p>
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{opacity: 0, y: 18}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 12}}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-xs font-semibold shadow-lg whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
    </div>
  );
}
