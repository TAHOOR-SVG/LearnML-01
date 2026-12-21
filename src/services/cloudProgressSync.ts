import { collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { readLearningProgress, readQuizResults, type StorageBackend } from './storage';
import {
  readAcademyProgress,
  readBookmarks,
  readStudyNotes,
} from '../learning/services/curriculumStorage';

function sanitizeDocId(raw: string): string {
  const cleaned = raw
    .replace(/::/g, '--')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || 'item';
}

/**
 * Idempotently merges local browser learning records (lessons, quizzes, bookmarks, notes)
 * into the authenticated student's private Firestore subcollections.
 * Strictly adheres to firestore.rules key allowlists and field size bounds.
 */
export async function mergeLocalProgressToCloud(
  uid: string,
  backend?: StorageBackend | null,
): Promise<{ syncedCount: number }> {
  if (!db || !uid) {
    return { syncedCount: 0 };
  }

  const nowIso = new Date().toISOString();
  const legacyProgress = readLearningProgress(backend);
  const academyProgress = readAcademyProgress(backend);
  const quizzes = readQuizResults(backend);
  const bookmarks = readBookmarks(backend);
  const notes = readStudyNotes(backend);

  const operations: Array<{
    path: [string, string, string, string];
    data: Record<string, unknown>;
  }> = [];

  for (const lessonId of legacyProgress.completedLessonIds) {
    const docId = sanitizeDocId(`legacy--${lessonId}`);
    operations.push({
      path: ['users', uid, 'lessonProgress', docId],
      data: {
        lessonId: lessonId.slice(0, 128),
        moduleId: 'foundation',
        completed: true,
        completedAt: legacyProgress.updatedAtIso || nowIso,
      },
    });
  }

  for (const compositeKey of academyProgress.completedLessonKeys) {
    const [modRaw, lesRaw] = compositeKey.split('::');
    const docId = sanitizeDocId(compositeKey);
    operations.push({
      path: ['users', uid, 'lessonProgress', docId],
      data: {
        lessonId: (lesRaw || compositeKey).slice(0, 128),
        moduleId: (modRaw || 'academy').slice(0, 128),
        completed: true,
        completedAt: academyProgress.updatedAtIso || nowIso,
      },
    });
  }

  quizzes.slice(0, 20).forEach((quiz, idx) => {
    const attemptId = sanitizeDocId(`quiz-${quiz.id || quiz.completedAtIso || idx}`);
    operations.push({
      path: ['users', uid, 'quizAttempts', attemptId],
      data: {
        attemptId,
        quizId: 'core-knowledge-quiz',
        score: Number(quiz.correctCount || 0),
        totalQuestions: Math.max(1, Number(quiz.totalQuestions || 1)),
        completedAt: quiz.completedAtIso || nowIso,
      },
    });
  });

  bookmarks.slice(0, 60).forEach((bm) => {
    const bookmarkId = sanitizeDocId(bm.id);
    operations.push({
      path: ['users', uid, 'bookmarks', bookmarkId],
      data: {
        bookmarkId,
        targetType: String(bm.kind || 'lesson').slice(0, 64),
        targetId: String(bm.id).slice(0, 128),
        title: String(bm.title || 'Saved Item').slice(0, 256),
        createdAt: bm.savedAtIso || nowIso,
      },
    });
  });

  notes.slice(0, 60).forEach((note) => {
    const noteId = sanitizeDocId(note.id);
    const content = String(note.content || '').slice(0, 10000);
    if (!content) return;
    operations.push({
      path: ['users', uid, 'notes', noteId],
      data: {
        noteId,
        lessonId: String(note.lessonId || note.moduleId || 'general').slice(0, 128),
        title: String(note.lessonTitle || note.moduleTitle || 'Study Note').slice(0, 256),
        content,
        updatedAt: note.updatedAtIso || nowIso,
      },
    });
  });

  // Chunk into Firestore batches of <= 400 writes
  for (let i = 0; i < operations.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of operations.slice(i, i + 400)) {
      batch.set(doc(db, ...op.path), op.data, { merge: true });
    }
    await batch.commit();
  }

  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        updatedAt: nowIso,
      },
      { merge: true },
    );
  } catch {
    // Non-blocking root timestamp touch
  }

  return { syncedCount: operations.length };
}

/**
 * Deletes owner-managed subcollections in Firestore during user-initiated account deletion.
 */
export async function purgeOwnerFirestoreRecords(uid: string): Promise<void> {
  if (!db || !uid) return;
  const subcollections = [
    'lessonProgress',
    'quizAttempts',
    'bookmarks',
    'notes',
    'projects',
    'achievements',
    'dailyActivity',
    'tutorPreferences',
    'conversations',
    'practiceSessions',
    'interviewSessions',
    'revisionInsights',
  ];

  for (const sub of subcollections) {
    try {
      const snap = await getDocs(collection(db, 'users', uid, sub));
      if (snap.empty) continue;
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const d of snap.docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    } catch {
      // Continue best-effort deletion of remaining subcollections
    }
  }
}
