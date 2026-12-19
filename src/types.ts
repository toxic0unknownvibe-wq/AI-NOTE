export type NoteColor = 'indigo' | 'sky' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
export type NoteSourceType = 'text' | 'voice' | 'pdf';
export type MainView = 'notes' | 'voice' | 'chat' | 'studio';
export type StudioTool = 'summary' | 'quiz' | 'flashcards' | 'mindmap' | 'translate' | 'pdf';

export interface NoteSummary {
  overview: string;
  keyPoints: string[];
  actionItems: string[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
  hint: string;
}

export interface MindMapChild {
  label: string;
  detail: string;
}

export interface MindMapBranch {
  label: string;
  detail: string;
  color: string;
  children: MindMapChild[];
}

export interface MindMapData {
  rootLabel: string;
  branches: MindMapBranch[];
}

export interface TranslationData {
  translatedTitle: string;
  translatedText: string;
  detectedLanguage: string;
  targetLanguage: 'en' | 'ta';
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  color: NoteColor;
  category: string;
  sourceType: NoteSourceType;
  pinned: boolean;
  summary: NoteSummary;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  noteId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export interface NoteStudyCache {
  quiz?: QuizQuestion[];
  flashcards?: FlashcardItem[];
  mindmap?: MindMapData;
  translation?: TranslationData;
}
