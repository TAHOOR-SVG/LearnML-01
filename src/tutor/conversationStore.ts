import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import type { ChatMessage, Conversation, TutorPreferences } from './types';

const CONVERSATIONS_KEY = 'learnml_tutor_conversations_v1';
const PREFS_KEY = 'learnml_tutor_prefs_v1';
const MAX_LOCAL_CONVERSATIONS = 20;
const MAX_MESSAGES_PER_CONVERSATION = 60;

export const DEFAULT_TUTOR_PREFS: TutorPreferences = {
  language: 'english',
  experienceLevel: 'beginner',
  cloudHistoryEnabled: false,
};

export function loadLocalPreferences(): TutorPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_TUTOR_PREFS };
    const parsed = JSON.parse(raw) as Partial<TutorPreferences>;
    return {
      language: parsed.language === 'hinglish' ? 'hinglish' : 'english',
      experienceLevel:
        parsed.experienceLevel === 'intermediate' || parsed.experienceLevel === 'advanced'
          ? parsed.experienceLevel
          : 'beginner',
      cloudHistoryEnabled: Boolean(parsed.cloudHistoryEnabled),
    };
  } catch {
    return { ...DEFAULT_TUTOR_PREFS };
  }
}

export function saveLocalPreferences(prefs: TutorPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_LOCAL_CONVERSATIONS);
  } catch {
    return [];
  }
}

export function saveLocalConversations(conversations: Conversation[]): void {
  try {
    const bounded = conversations.slice(0, MAX_LOCAL_CONVERSATIONS).map((c) => ({
      ...c,
      messages: c.messages.slice(-MAX_MESSAGES_PER_CONVERSATION),
    }));
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalConversations(): void {
  try {
    localStorage.removeItem(CONVERSATIONS_KEY);
  } catch {
    // Ignore
  }
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || `id_${Date.now()}`;
}

export async function syncPreferencesToCloud(uid: string, prefs: TutorPreferences): Promise<void> {
  if (!uid) return;
  const ref = doc(db, 'users', uid, 'tutorPreferences', 'default');
  await setDoc(ref, {
    language: prefs.language,
    experienceLevel: prefs.experienceLevel,
    cloudHistoryEnabled: prefs.cloudHistoryEnabled,
    updatedAt: new Date().toISOString(),
  }, { merge: true });
}

export async function syncConversationToCloud(uid: string, conversation: Conversation): Promise<void> {
  if (!uid) return;
  const cid = sanitizeId(conversation.id);
  const convRef = doc(db, 'users', uid, 'conversations', cid);
  await setDoc(convRef, {
    id: cid,
    title: conversation.title.slice(0, 120),
    language: conversation.language,
    messageCount: conversation.messages.length,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  }, { merge: true });

  const recentMsgs = conversation.messages.slice(-20);
  const batch = writeBatch(db);
  for (const msg of recentMsgs) {
    const mid = sanitizeId(msg.id);
    const msgRef = doc(db, 'users', uid, 'conversations', cid, 'messages', mid);
    batch.set(msgRef, {
      id: mid,
      role: msg.role,
      text: msg.text.slice(0, 4000),
      timestamp: msg.timestamp,
      status: msg.status || 'ok',
    }, { merge: true });
  }
  await batch.commit();
}

export async function fetchCloudConversations(uid: string): Promise<Conversation[]> {
  if (!uid) return [];
  const q = query(
    collection(db, 'users', uid, 'conversations'),
    orderBy('updatedAt', 'desc'),
    limit(15),
  );
  const snap = await getDocs(q);
  const results: Conversation[] = [];
  for (const d of snap.docs) {
    const data = d.data();
    const msgsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'conversations', d.id, 'messages'),
        orderBy('timestamp', 'asc'),
        limit(40),
      ),
    );
    const messages: ChatMessage[] = msgsSnap.docs.map((md) => {
      const m = md.data();
      return {
        id: String(m.id || md.id),
        role: m.role === 'user' ? 'user' : 'model',
        text: String(m.text || ''),
        timestamp: String(m.timestamp || new Date().toISOString()),
        status: m.status === 'unavailable' || m.status === 'error' || m.status === 'stopped' ? m.status : 'ok',
      };
    });
    results.push({
      id: d.id,
      title: String(data.title || 'Learnbit Conversation'),
      createdAt: String(data.createdAt || new Date().toISOString()),
      updatedAt: String(data.updatedAt || new Date().toISOString()),
      language: data.language === 'hinglish' ? 'hinglish' : 'english',
      messages,
    });
  }
  return results;
}

export async function deleteCloudConversation(uid: string, conversationId: string): Promise<void> {
  if (!uid) return;
  const cid = sanitizeId(conversationId);
  const msgsSnap = await getDocs(collection(db, 'users', uid, 'conversations', cid, 'messages'));
  const batch = writeBatch(db);
  for (const md of msgsSnap.docs) {
    batch.delete(md.ref);
  }
  batch.delete(doc(db, 'users', uid, 'conversations', cid));
  await batch.commit();
}

export async function clearAllCloudConversations(uid: string): Promise<void> {
  if (!uid) return;
  const snap = await getDocs(collection(db, 'users', uid, 'conversations'));
  for (const d of snap.docs) {
    await deleteCloudConversation(uid, d.id);
  }
}

export async function saveInterviewSessionToCloud(
  uid: string,
  session: {
    id: string;
    track: string;
    difficulty: string;
    questionCount: number;
    finalScore: number;
  },
): Promise<void> {
  if (!uid) return;
  const sid = sanitizeId(session.id);
  await setDoc(doc(db, 'users', uid, 'interviewSessions', sid), {
    id: sid,
    track: session.track.slice(0, 100),
    difficulty: session.difficulty.slice(0, 32),
    questionCount: session.questionCount,
    finalScore: session.finalScore,
    completedAt: new Date().toISOString(),
  });
}

export async function savePracticeSessionToCloud(
  uid: string,
  session: {
    id: string;
    topic: string;
    difficulty: string;
    totalQuestions: number;
    score: number;
    isAiGenerated: boolean;
  },
): Promise<void> {
  if (!uid) return;
  const sid = sanitizeId(session.id);
  await setDoc(doc(db, 'users', uid, 'practiceSessions', sid), {
    id: sid,
    topic: session.topic.slice(0, 120),
    difficulty: session.difficulty.slice(0, 32),
    totalQuestions: session.totalQuestions,
    score: session.score,
    isAiGenerated: session.isAiGenerated,
    completedAt: new Date().toISOString(),
  });
}

export async function deleteSingleCloudDoc(pathParts: string[]): Promise<void> {
  if (pathParts.length < 2 || pathParts.length % 2 !== 0) return;
  await deleteDoc(doc(db, pathParts[0], ...pathParts.slice(1)));
}
