import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { buildAuthHeadersForUser, fetchWithAuthRetry, waitForAuthUser } from './authFetch';
import { buildPrivacySafePayload } from '../tutor/contextSanitizer';
import { retrieveCurriculumRefs } from '../tutor/curriculumIndex';
import {
  clearAllCloudConversations,
  clearLocalConversations,
  deleteCloudConversation,
  fetchCloudConversations,
  loadLocalConversations,
  loadLocalPreferences,
  saveLocalConversations,
  saveLocalPreferences,
  syncConversationToCloud,
  syncPreferencesToCloud,
} from '../tutor/conversationStore';
import type {
  ChatMessage,
  Conversation,
  PendingCodeShare,
  TutorContext,
  TutorDepth,
  TutorLanguage,
  TutorPreferences,
  TutorUsage,
} from '../tutor/types';

function makeWelcomeMessage(language: TutorLanguage): ChatMessage {
  return {
    id: `welcome_${Date.now()}`,
    role: 'model',
    text:
      language === 'hinglish'
        ? 'Namaste! Main Bitty hoon — Learnbit par aapka personal AI learning companion. Koi bhi concept, visualiser graph, Python error ya model score poochhein!'
        : "Hi, I'm Bitty, your AI learning companion from Learnbit. Ask me to explain any concept, visualiser graph, Python error, or model score step by step.",
    timestamp: new Date().toISOString(),
    status: 'ok',
  };
}

function createEmptyConversation(language: TutorLanguage): Conversation {
  const now = new Date().toISOString();
  return {
    id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Study Chat',
    createdAt: now,
    updatedAt: now,
    language,
    messages: [makeWelcomeMessage(language)],
  };
}

function deriveTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  return cleaned.length > 42 ? `${cleaned.slice(0, 42)}…` : cleaned || 'Study Chat';
}

interface AskLearnMLContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  isMinimized: boolean;
  setIsMinimized: (min: boolean) => void;
  isExpanded: boolean;
  setIsExpanded: (exp: boolean) => void;
  hideTrigger: boolean;
  setHideTrigger: (hidden: boolean) => void;

  conversations: Conversation[];
  activeConversationId: string;
  messages: ChatMessage[];
  selectConversation: (id: string) => void;
  newConversation: () => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => Promise<void>;
  clearAllHistory: () => Promise<void>;

  tutorContext: TutorContext;
  updateTutorContext: (ctx: Partial<TutorContext>) => void;
  toggleContextDetached: () => void;

  preferences: TutorPreferences;
  setLanguage: (lang: TutorLanguage) => void;
  setDepth: (depth: TutorDepth) => void;
  setCloudHistoryEnabled: (enabled: boolean) => Promise<void>;

  sendMessage: (
    prompt: string,
    options?: {
      contextOverride?: Partial<TutorContext>;
      allowCodeSnippet?: boolean;
      endpoint?: '/api/tutor/chat' | '/api/tutor/code-review' | '/api/tutor/hint';
      extraBody?: Record<string, unknown>;
    },
  ) => Promise<void>;
  stopGenerating: () => void;
  retryLastMessage: () => Promise<void>;
  setMessageFeedback: (messageId: string, feedback: 'helpful' | 'unhelpful') => void;
  openWithPrompt: (prompt: string, contextOverride?: Partial<TutorContext>) => void;

  pendingCodeShare: PendingCodeShare | null;
  requestCodeShare: (share: PendingCodeShare) => void;
  confirmCodeShare: () => Promise<void>;
  cancelCodeShare: () => void;

  registerCodeInserter: (fn: ((code: string) => void) | null) => void;
  insertCodeIntoEditor: ((code: string) => void) | undefined;

  isLoading: boolean;
  aiAvailable: boolean | null;
  aiModel: string;
  usage: TutorUsage | null;
  remainingRequests: number;
  refreshStatusAndUsage: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const AskLearnMLContext = createContext<AskLearnMLContextValue | undefined>(undefined);

export const AskLearnMLProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, firebaseUser } = useAuth();
  const [preferences, setPreferences] = useState<TutorPreferences>(() => loadLocalPreferences());
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hideTrigger, setHideTrigger] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState<string>('gemini-3.5-flash-lite');
  const [usage, setUsage] = useState<TutorUsage | null>(null);
  const [pendingCodeShare, setPendingCodeShare] = useState<PendingCodeShare | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = loadLocalConversations();
    if (saved.length > 0) return saved;
    return [createEmptyConversation(loadLocalPreferences().language)];
  });
  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const saved = loadLocalConversations();
    return saved[0]?.id || '';
  });

  const [tutorContext, setTutorContext] = useState<TutorContext>(() => ({
    pageType: 'home',
    language: loadLocalPreferences().language,
    experienceLevel: loadLocalPreferences().experienceLevel,
    learningObjective: 'Understand machine learning fundamentals',
    contextDetached: false,
  }));

  const abortRef = useRef<AbortController | null>(null);
  const lastPromptRef = useRef<string | null>(null);
  const codeInserterRef = useRef<((code: string) => void) | null>(null);
  const [hasCodeInserter, setHasCodeInserter] = useState(false);

  // Ensure activeConversationId always points to an existing conversation
  useEffect(() => {
    if (!activeConversationId && conversations[0]) {
      setActiveConversationId(conversations[0].id);
    } else if (
      activeConversationId &&
      conversations.length > 0 &&
      !conversations.some((c) => c.id === activeConversationId)
    ) {
      setActiveConversationId(conversations[0].id);
    }
  }, [activeConversationId, conversations]);

  useEffect(() => {
    saveLocalConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveLocalPreferences(preferences);
  }, [preferences]);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const activeUser = firebaseUser ?? (await waitForAuthUser());
    if (!activeUser) {
      return { 'Content-Type': 'application/json' };
    }
    return buildAuthHeadersForUser(activeUser, { includeJsonContentType: true });
  }, [firebaseUser]);

  const refreshStatusAndUsage = useCallback(async () => {
    try {
      const healthRes = await fetch('/api/tutor/health');
      if (healthRes.ok) {
        const h = await healthRes.json();
        setAiAvailable(Boolean(h.aiEnabled && h.hasApiKey));
        if (typeof h.model === 'string') setAiModel(h.model);
      }

      const activeUser = firebaseUser ?? (await waitForAuthUser());
      if (!activeUser) {
        setUsage(null);
        return;
      }

      const { response: usageRes } = await fetchWithAuthRetry(
        '/api/tutor/usage',
        { method: 'GET' },
        { user: activeUser, includeJsonContentType: false, accept: 'application/json' },
      );
      if (usageRes.ok) {
        const u = await usageRes.json();
        if (u.usage) setUsage(u.usage);
        if (typeof u.available === 'boolean') setAiAvailable(u.available);
      }
    } catch {
      // Leave aiAvailable unknown on transient network errors rather than assuming missing API key
    }
  }, [firebaseUser]);

  useEffect(() => {
    refreshStatusAndUsage();
  }, [firebaseUser, refreshStatusAndUsage]);

  // Load opted-in cloud conversations on sign-in
  useEffect(() => {
    if (!user?.uid || !preferences.cloudHistoryEnabled) return;
    let active = true;
    fetchCloudConversations(user.uid)
      .then((cloudConvs) => {
        if (!active || cloudConvs.length === 0) return;
        setConversations((prev) => {
          const map = new Map<string, Conversation>();
          for (const c of cloudConvs) map.set(c.id, c);
          for (const c of prev) {
            const existing = map.get(c.id);
            if (!existing || c.updatedAt > existing.updatedAt) {
              map.set(c.id, c);
            }
          }
          return Array.from(map.values())
            .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
            .slice(0, 20);
        });
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [user?.uid, preferences.cloudHistoryEnabled]);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeConversationId) || conversations[0];
  }, [conversations, activeConversationId]);

  const messages = activeConversation?.messages || [];

  const updateTutorContext = useCallback((ctx: Partial<TutorContext>) => {
    setTutorContext((prev) => ({
      ...prev,
      ...ctx,
      language: ctx.language ?? prev.language,
      experienceLevel: ctx.experienceLevel ?? prev.experienceLevel,
    }));
  }, []);

  const toggleContextDetached = useCallback(() => {
    setTutorContext((prev) => ({ ...prev, contextDetached: !prev.contextDetached }));
  }, []);

  const setLanguage = useCallback(
    (language: TutorLanguage) => {
      setPreferences((prev) => {
        const next = { ...prev, language };
        if (user?.uid) syncPreferencesToCloud(user.uid, next).catch(() => undefined);
        return next;
      });
      setTutorContext((prev) => ({ ...prev, language }));
    },
    [user?.uid],
  );

  const setDepth = useCallback(
    (experienceLevel: TutorDepth) => {
      setPreferences((prev) => {
        const next = { ...prev, experienceLevel };
        if (user?.uid) syncPreferencesToCloud(user.uid, next).catch(() => undefined);
        return next;
      });
      setTutorContext((prev) => ({ ...prev, experienceLevel }));
    },
    [user?.uid],
  );

  const setCloudHistoryEnabled = useCallback(
    async (enabled: boolean) => {
      const next: TutorPreferences = { ...preferences, cloudHistoryEnabled: enabled };
      setPreferences(next);
      if (user?.uid) {
        await syncPreferencesToCloud(user.uid, next).catch(() => undefined);
      }
    },
    [preferences, user?.uid],
  );

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const newConversation = useCallback(() => {
    const fresh = createEmptyConversation(preferences.language);
    setConversations((prev) => [fresh, ...prev].slice(0, 20));
    setActiveConversationId(fresh.id);
    setPendingCodeShare(null);
  }, [preferences.language]);

  const renameConversation = useCallback(
    (id: string, title: string) => {
      const safeTitle = title.trim().slice(0, 80);
      if (!safeTitle) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const updated = { ...c, title: safeTitle, updatedAt: new Date().toISOString() };
          if (user?.uid && preferences.cloudHistoryEnabled) {
            syncConversationToCloud(user.uid, updated).catch(() => undefined);
          }
          return updated;
        }),
      );
    },
    [user?.uid, preferences.cloudHistoryEnabled],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== id);
        if (filtered.length === 0) {
          const fresh = createEmptyConversation(preferences.language);
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (activeConversationId === id) {
          setActiveConversationId(filtered[0].id);
        }
        return filtered;
      });
      if (user?.uid && preferences.cloudHistoryEnabled) {
        await deleteCloudConversation(user.uid, id).catch(() => undefined);
      }
    },
    [activeConversationId, preferences.language, preferences.cloudHistoryEnabled, user?.uid],
  );

  const clearAllHistory = useCallback(async () => {
    clearLocalConversations();
    const fresh = createEmptyConversation(preferences.language);
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
    if (user?.uid) {
      await clearAllCloudConversations(user.uid).catch(() => undefined);
    }
  }, [preferences.language, user?.uid]);

  const appendMessageToActive = useCallback(
    (msg: ChatMessage, autoTitlePrompt?: string) => {
      const targetId = activeConversation?.id;
      if (!targetId) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          const nextMsgs = [...c.messages, msg].slice(-60);
          const nextTitle =
            autoTitlePrompt && c.title === 'New Study Chat'
              ? deriveTitle(autoTitlePrompt)
              : c.title;
          const updated: Conversation = {
            ...c,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: nextMsgs,
          };
          if (user?.uid && preferences.cloudHistoryEnabled && msg.role === 'model' && msg.status === 'ok') {
            syncConversationToCloud(user.uid, updated).catch(() => undefined);
          }
          return updated;
        }),
      );
    },
    [activeConversation?.id, preferences.cloudHistoryEnabled, user?.uid],
  );

  const setMessageFeedback = useCallback(
    (messageId: string, feedback: 'helpful' | 'unhelpful') => {
      const targetId = activeConversation?.id;
      if (!targetId) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== targetId
            ? c
            : {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, feedback: m.feedback === feedback ? null : feedback }
                    : m,
                ),
              },
        ),
      );
    },
    [activeConversation?.id],
  );

  const stopGenerating = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setIsLoading(false);
    }
  }, []);

  const sendMessage = useCallback(
    async (
      prompt: string,
      options?: {
        contextOverride?: Partial<TutorContext>;
        allowCodeSnippet?: boolean;
        endpoint?: '/api/tutor/chat' | '/api/tutor/code-review' | '/api/tutor/hint';
        extraBody?: Record<string, unknown>;
      },
    ) => {
      const trimmed = prompt.trim();
      if (!trimmed || isLoading) return;
      lastPromptRef.current = trimmed;

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
        status: 'ok',
      };
      appendMessageToActive(userMsg, trimmed);
      setIsLoading(true);

      const mergedCtx: TutorContext = {
        ...tutorContext,
        ...(options?.contextOverride || {}),
      };
      const safeContext = buildPrivacySafePayload(mergedCtx, {
        allowCodeSnippet: Boolean(options?.allowCodeSnippet),
      });
      const relatedRefs = retrieveCurriculumRefs(
        `${mergedCtx.algorithm || ''} ${mergedCtx.lessonTitle || ''} ${trimmed}`,
        4,
      );

      if (aiAvailable === false) {
        appendMessageToActive({
          id: `m_${Date.now()}`,
          role: 'model',
          text: 'Live AI tutoring is not connected yet because the server API key is not configured.',
          timestamp: new Date().toISOString(),
          status: 'unavailable',
          resources: relatedRefs,
        });
        setIsLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const activeUser = firebaseUser ?? (await waitForAuthUser());
        const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const endpoint = options?.endpoint || '/api/tutor/chat';

        let body: Record<string, unknown>;
        if (endpoint === '/api/tutor/code-review') {
          body = {
            requestId,
            language: mergedCtx.language,
            experienceLevel: mergedCtx.experienceLevel,
            ...(options?.extraBody || {}),
          };
        } else if (endpoint === '/api/tutor/hint') {
          body = {
            requestId,
            language: mergedCtx.language,
            experienceLevel: mergedCtx.experienceLevel,
            ...(options?.extraBody || {}),
          };
        } else {
          body = {
            requestId,
            prompt: trimmed,
            context: {
              ...safeContext,
              curriculumRefs: relatedRefs.map((r) => ({
                title: r.title,
                route: r.route,
                kind: r.kind,
              })),
            },
            chatHistory: messages
              .filter((m) => m.status !== 'unavailable' && m.status !== 'error')
              .slice(-8)
              .map((m) => ({ role: m.role, text: m.text })),
          };
        }

        const { response: res } = await fetchWithAuthRetry(
          endpoint,
          {
            method: 'POST',
            body: JSON.stringify(body),
            signal: controller.signal,
          },
          { user: activeUser, includeJsonContentType: true, accept: 'application/json' },
        );

        const data = await res.json().catch(() => ({}));
        if (data.usage) setUsage(data.usage);

        if (!res.ok) {
          if (
            res.status === 401 &&
            (data?.code === 'token_revoked' || data?.revoked === true) &&
            typeof window !== 'undefined'
          ) {
            window.dispatchEvent(new Event('learnml:token-revoked'));
          }
          const isAuthInfrastructureError =
            res.status === 503 &&
            (data?.code === 'server_config_error' || data?.code === 'auth_provider_unreachable');
          const isAiUnavailable =
            !isAuthInfrastructureError &&
            (data?.code === 'ai_unavailable' || (res.status === 503 && data?.unavailable === true));
          if (isAiUnavailable) setAiAvailable(false);

          appendMessageToActive({
            id: `m_${Date.now()}`,
            role: 'model',
            text:
              data.error ||
              (isAiUnavailable
                ? 'Live AI tutoring is currently unavailable on this server.'
                : 'Could not get a tutor response right now. Please try again.'),
            timestamp: new Date().toISOString(),
            status: isAiUnavailable ? 'unavailable' : 'error',
            resources: relatedRefs,
          });
          return;
        }

        setAiAvailable(true);
        appendMessageToActive({
          id: `m_${Date.now()}`,
          role: 'model',
          text: String(data.reply || ''),
          timestamp: new Date().toISOString(),
          status: 'ok',
          resources: relatedRefs.slice(0, 3),
          hintLevel: typeof data.hintLevel === 'number' ? data.hintLevel : undefined,
        });
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') {
          appendMessageToActive({
            id: `m_${Date.now()}`,
            role: 'model',
            text: 'Response stopped. Ask a follow-up question anytime.',
            timestamp: new Date().toISOString(),
            status: 'stopped',
          });
          return;
        }
        appendMessageToActive({
          id: `m_${Date.now()}`,
          role: 'model',
          text: 'Network interruption while contacting Ask Bitty. You can explore the related Learnbit learning resources below while offline.',
          timestamp: new Date().toISOString(),
          status: 'error',
          resources: relatedRefs,
        });
      } finally {
        abortRef.current = null;
        setIsLoading(false);
      }
    },
    [aiAvailable, appendMessageToActive, firebaseUser, isLoading, messages, tutorContext],
  );

  const retryLastMessage = useCallback(async () => {
    if (!lastPromptRef.current || isLoading) return;
    await sendMessage(lastPromptRef.current);
  }, [isLoading, sendMessage]);

  const openWithPrompt = useCallback(
    (prompt: string, contextOverride?: Partial<TutorContext>) => {
      if (contextOverride) {
        updateTutorContext(contextOverride);
      }
      setIsMinimized(false);
      setIsOpen(true);
      setTimeout(() => {
        sendMessage(prompt, { contextOverride });
      }, 60);
    },
    [sendMessage, updateTutorContext],
  );

  const requestCodeShare = useCallback((share: PendingCodeShare) => {
    setIsMinimized(false);
    setIsOpen(true);
    setPendingCodeShare(share);
  }, []);

  const confirmCodeShare = useCallback(async () => {
    if (!pendingCodeShare) return;
    const share = pendingCodeShare;
    setPendingCodeShare(null);
    if (share.mode === 'hint') {
      await sendMessage(share.prompt, {
        endpoint: '/api/tutor/hint',
        allowCodeSnippet: true,
        extraBody: {
          taskDescription: share.taskDescription || share.prompt,
          hintLevel: share.hintLevel || 1,
          codeSnippet: share.codeSnippet,
          errorMessage: share.errorMessage,
        },
      });
    } else {
      await sendMessage(share.prompt, {
        endpoint: '/api/tutor/code-review',
        allowCodeSnippet: true,
        extraBody: {
          mode: share.mode,
          codeSnippet: share.codeSnippet,
          errorMessage: share.errorMessage,
          outputExcerpt: share.outputExcerpt,
          taskDescription: share.taskDescription,
        },
      });
    }
  }, [pendingCodeShare, sendMessage]);

  const cancelCodeShare = useCallback(() => {
    setPendingCodeShare(null);
  }, []);

  const registerCodeInserter = useCallback((fn: ((code: string) => void) | null) => {
    codeInserterRef.current = fn;
    setHasCodeInserter(Boolean(fn));
  }, []);

  const insertCodeIntoEditor = useMemo(() => {
    if (!hasCodeInserter) return undefined;
    return (code: string) => {
      codeInserterRef.current?.(code);
    };
  }, [hasCodeInserter]);

  const remainingRequests = usage?.chat.remaining ?? 20;

  const value: AskLearnMLContextValue = {
    isOpen,
    setIsOpen,
    isMinimized,
    setIsMinimized,
    isExpanded,
    setIsExpanded,
    hideTrigger,
    setHideTrigger,
    conversations,
    activeConversationId: activeConversation?.id || '',
    messages,
    selectConversation,
    newConversation,
    renameConversation,
    deleteConversation,
    clearAllHistory,
    tutorContext,
    updateTutorContext,
    toggleContextDetached,
    preferences,
    setLanguage,
    setDepth,
    setCloudHistoryEnabled,
    sendMessage,
    stopGenerating,
    retryLastMessage,
    setMessageFeedback,
    openWithPrompt,
    pendingCodeShare,
    requestCodeShare,
    confirmCodeShare,
    cancelCodeShare,
    registerCodeInserter,
    insertCodeIntoEditor,
    isLoading,
    aiAvailable,
    aiModel,
    usage,
    remainingRequests,
    refreshStatusAndUsage,
    getAuthHeaders,
  };

  return <AskLearnMLContext.Provider value={value}>{children}</AskLearnMLContext.Provider>;
};

export function useAskLearnML(): AskLearnMLContextValue {
  const ctx = useContext(AskLearnMLContext);
  if (!ctx) {
    throw new Error('useAskLearnML must be used within an AskLearnMLProvider');
  }
  return ctx;
}

export const useAskBitty = useAskLearnML;
export const AskBittyProvider = AskLearnMLProvider;
