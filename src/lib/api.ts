import type {
  FlashcardItem,
  MindMapData,
  NoteSummary,
  QuizQuestion,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Request failed (${response.status})`
    );
  }
  return data as T;
}

export async function apiSummarizeNote(
  title: string,
  content: string,
  language: 'auto' | 'en' | 'ta' = 'auto'
): Promise<NoteSummary> {
  return postJson<NoteSummary>('/api/ai/summarize', {title, content, language});
}

export async function apiChatWithAI(params: {
  message: string;
  noteTitle?: string;
  noteContent?: string;
  history: {role: 'user' | 'assistant'; content: string}[];
}): Promise<{reply: string}> {
  return postJson<{reply: string}>('/api/ai/chat', params);
}

export async function apiTranscribeAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: 'auto' | 'en' | 'ta';
}): Promise<{transcript: string}> {
  return postJson<{transcript: string}>('/api/ai/transcribe', params);
}

export async function apiSummarizePdf(params: {
  fileName: string;
  pdfBase64: string;
  language: 'en' | 'ta';
}): Promise<{
  title: string;
  overview: string;
  keyPoints: string[];
  noteContent: string;
}> {
  return postJson('/api/ai/pdf-summarize', params);
}

export async function apiGenerateQuiz(params: {
  title: string;
  content: string;
  count: number;
  difficulty: 'easy' | 'medium' | 'hard';
}): Promise<{questions: QuizQuestion[]}> {
  return postJson('/api/ai/quiz', params);
}

export async function apiGenerateFlashcards(params: {
  title: string;
  content: string;
  count: number;
}): Promise<{cards: FlashcardItem[]}> {
  return postJson('/api/ai/flashcards', params);
}

export async function apiGenerateMindMap(params: {
  title: string;
  content: string;
}): Promise<MindMapData> {
  return postJson('/api/ai/mindmap', params);
}

export async function apiTranslateText(params: {
  title: string;
  text: string;
  targetLanguage: 'en' | 'ta';
}): Promise<{
  translatedTitle: string;
  translatedText: string;
  detectedLanguage: string;
}> {
  return postJson('/api/ai/translate', params);
}
