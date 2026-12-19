import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './firebase';
import type {
  ChatMessage,
  NoteColor,
  NoteItem,
  NoteSourceType,
  NoteSummary,
} from '../types';

function tsToMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

export function sanitizeNoteId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  return cleaned || `note-${Date.now()}`;
}

export async function fetchUserNotes(userId: string): Promise<NoteItem[]> {
  const path = `users/${userId}/notes`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? userId),
        title: String(data.title ?? 'Untitled'),
        content: String(data.content ?? ''),
        color: (data.color as NoteColor) || 'indigo',
        category: String(data.category ?? ''),
        sourceType: (data.sourceType as NoteSourceType) || 'text',
        pinned: Boolean(data.pinned),
        summary: {
          overview: String(data.summaryOverview ?? ''),
          keyPoints: Array.isArray(data.summaryKeyPoints) ? data.summaryKeyPoints.map(String) : [],
          actionItems: Array.isArray(data.summaryActionItems) ? data.summaryActionItems.map(String) : [],
        },
        createdAt: tsToMillis(data.createdAt),
        updatedAt: tsToMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudNote(userId: string, note: NoteItem): Promise<void> {
  const id = sanitizeNoteId(note.id);
  const path = `users/${userId}/notes/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'notes', id), {
      ownerId: userId,
      title: note.title.trim().slice(0, 200) || 'Untitled Note',
      content: note.content.slice(0, 60000),
      color: note.color,
      category: note.category.trim().slice(0, 40),
      sourceType: note.sourceType,
      pinned: Boolean(note.pinned),
      summaryOverview: (note.summary.overview || '').slice(0, 4000),
      summaryKeyPoints: note.summary.keyPoints.slice(0, 12).map((s) => s.slice(0, 1000)),
      summaryActionItems: note.summary.actionItems.slice(0, 10).map((s) => s.slice(0, 1000)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudNoteBody(
  userId: string,
  note: Pick<NoteItem, 'id' | 'title' | 'content' | 'color' | 'category' | 'sourceType' | 'pinned'>
): Promise<void> {
  const id = sanitizeNoteId(note.id);
  const path = `users/${userId}/notes/${id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', id), {
      title: note.title.trim().slice(0, 200) || 'Untitled Note',
      content: note.content.slice(0, 60000),
      color: note.color,
      category: note.category.trim().slice(0, 40),
      sourceType: note.sourceType,
      pinned: Boolean(note.pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudNoteSummary(
  userId: string,
  noteId: string,
  summary: NoteSummary
): Promise<void> {
  const id = sanitizeNoteId(noteId);
  const path = `users/${userId}/notes/${id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', id), {
      summaryOverview: summary.overview.slice(0, 4000),
      summaryKeyPoints: summary.keyPoints.slice(0, 12).map((s) => s.slice(0, 1000)),
      summaryActionItems: summary.actionItems.slice(0, 10).map((s) => s.slice(0, 1000)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCloudNotePin(
  userId: string,
  noteId: string,
  pinned: boolean
): Promise<void> {
  const id = sanitizeNoteId(noteId);
  const path = `users/${userId}/notes/${id}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', id), {
      pinned: Boolean(pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudNote(userId: string, noteId: string): Promise<void> {
  const id = sanitizeNoteId(noteId);
  const path = `users/${userId}/notes/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudChat(userId: string): Promise<ChatMessage[]> {
  const path = `users/${userId}/chatMessages`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', userId),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        noteId: String(data.noteId ?? ''),
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content ?? ''),
        createdAt: tsToMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudChatMessage(
  userId: string,
  msg: ChatMessage
): Promise<void> {
  const id = sanitizeNoteId(msg.id);
  const path = `users/${userId}/chatMessages/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'chatMessages', id), {
      ownerId: userId,
      noteId: msg.noteId.slice(0, 128),
      role: msg.role,
      content: msg.content.slice(0, 20000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudChatMessage(
  userId: string,
  messageId: string
): Promise<void> {
  const id = sanitizeNoteId(messageId);
  const path = `users/${userId}/chatMessages/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'chatMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudStudyArtifact(
  userId: string,
  noteId: string,
  type: 'quiz' | 'flashcards' | 'mindmap' | 'translation',
  payload: Record<string, unknown>
): Promise<void> {
  const safeNoteId = sanitizeNoteId(noteId);
  const studyId = `${safeNoteId}-${type}`;
  const path = `users/${userId}/study/${studyId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'study', studyId), {
      ownerId: userId,
      noteId: safeNoteId,
      type,
      payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
