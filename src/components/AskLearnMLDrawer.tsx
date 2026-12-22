import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Edit3,
  History,
  Link2,
  Link2Off,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Minus,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useAskLearnML } from '../services/AskLearnMLContext';
import { SafeMarkdown } from './SafeMarkdown';
import { validateInternalRoute } from '../tutor/curriculumIndex';
import type { TutorDepth } from '../tutor/types';
import { useMobileUI } from './mobile/MobileUIContext';
import { BittyMascot } from '../brand/BittyMascot';

function getContextualSuggestions(pageType: string, language: 'english' | 'hinglish'): string[] {
  if (pageType === 'visualiser') {
    return language === 'hinglish'
      ? ['Is graph ko simple samjhao.', 'Parameters ka kya asar hai?', 'Real-life example do.']
      : ['Explain this graph simply.', 'What do these parameters do?', 'Give a real-life example.'];
  }
  if (pageType === 'playground') {
    return language === 'hinglish'
      ? ['Ek chhota hint do.', 'Python ML tips batao.', 'Output kaise check karun?']
      : ['Give me a small hint.', 'How should I debug this?', 'Explain the concept behind it.'];
  }
  if (pageType === 'studio') {
    return language === 'hinglish'
      ? ['Mere model scores samjhao.', 'Overfitting kaise pehchanun?', 'Model improve kaise karun?']
      : ['Explain my model score.', 'Is my model overfitting?', 'How can I improve accuracy?'];
  }
  if (pageType === 'lesson') {
    return language === 'hinglish'
      ? ['Is lesson ka summary do.', 'Simple analogy se samjhao.', 'Ek quick check question do.']
      : ['Summarise this lesson.', 'Explain with an analogy.', 'Quiz me on this concept.'];
  }
  return language === 'hinglish'
    ? ['Machine Learning kya hai?', 'Overfitting simply samjhao.', 'Kahan se start karun?']
    : ['What is Machine Learning?', 'Explain overfitting simply.', 'Where should I start learning?'];
}

export const AskLearnMLDrawer: React.FC = () => {
  const { setFullscreenOverlay } = useMobileUI();
  const {
    isOpen,
    setIsOpen,
    isMinimized,
    setIsMinimized,
    isExpanded,
    setIsExpanded,
    hideTrigger,
    conversations,
    activeConversationId,
    messages,
    selectConversation,
    newConversation,
    renameConversation,
    deleteConversation,
    clearAllHistory,
    tutorContext,
    toggleContextDetached,
    preferences,
    setLanguage,
    setDepth,
    sendMessage,
    stopGenerating,
    retryLastMessage,
    setMessageFeedback,
    pendingCodeShare,
    confirmCodeShare,
    cancelCodeShare,
    insertCodeIntoEditor,
    isLoading,
    aiAvailable,
    usage,
    remainingRequests,
  } = useAskLearnML();

  const [inputVal, setInputVal] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editTitleVal, setEditTitleVal] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingInsertCode, setPendingInsertCode] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = isOpen && !isMinimized;
    setFullscreenOverlay(active);
    return () => {
      if (active) setFullscreenOverlay(false);
    };
  }, [isOpen, isMinimized, setFullscreenOverlay]);

  useEffect(() => {
    if (isOpen && !isMinimized && !showHistory) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, showHistory, pendingCodeShare]);

  const suggestions = useMemo(
    () => getContextualSuggestions(tutorContext.pageType, preferences.language),
    [tutorContext.pageType, preferences.language],
  );

  // Close drawer cleanly on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setIsOpen]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim() || isLoading) return;
    const txt = inputVal;
    setInputVal('');
    await sendMessage(txt);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  if (!isOpen) {
    if (hideTrigger) return null;
    return (
      <button
        type="button"
        onClick={() => {
          setIsMinimized(false);
          setIsOpen(true);
        }}
        className="hidden md:inline-flex fixed bottom-6 right-6 z-40 items-center gap-2.5 pl-2.5 pr-4 py-2 bg-[#6842FA] text-white rounded-full shadow-lg hover:bg-[#522EE0] transition-all active:scale-95 border-2 border-[#C1FA48] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6842FA] focus-visible:ring-offset-2 cursor-pointer"
        aria-label="Open Ask Bitty Assistant"
      >
        <span className="w-8 h-8 rounded-full bg-[#FCFAF6] flex items-center justify-center shrink-0">
          <BittyMascot expression="winking" size={24} showSparkles={false} />
        </span>
        <span className="text-xs font-bold tracking-wide">Ask Bitty</span>
      </button>
    );
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 flex items-center gap-2 bg-white border border-[#E4E0F0] rounded-full shadow-xl px-3.5 py-2">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 text-xs font-semibold text-[#141329] cursor-pointer"
        >
          <span className="w-7 h-7 rounded-full bg-[#F1EDFF] flex items-center justify-center">
            <BittyMascot expression="happy" size={22} showSparkles={false} />
          </span>
          <span>Ask Bitty</span>
        </button>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close Ask Bitty"
          className="p-1 rounded-full text-[#5C5A76] hover:bg-[#F1EDFF]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const contextLabel = tutorContext.contextDetached
    ? 'General chat (detached)'
    : tutorContext.algorithm ||
      tutorContext.lessonTitle ||
      tutorContext.moduleTitle ||
      tutorContext.pageType;

  const panelSizeClass = isExpanded
    ? 'inset-0 h-[100dvh] md:inset-auto md:bottom-6 md:right-6 md:w-[620px] md:h-[82vh]'
    : 'inset-0 h-[100dvh] md:inset-auto md:bottom-6 md:right-6 md:w-[410px] md:h-[600px]';

  const resetLabel = usage?.resetsAtUtc
    ? `Resets ${new Date(usage.resetsAtUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} UTC`
    : 'Daily UTC reset';

  return (
    <aside
      role="dialog"
      aria-label="Ask Bitty learning assistant"
      className={`fixed z-50 ${panelSizeClass} bg-white md:rounded-[24px] md:border md:border-[#E4E0F0] shadow-2xl flex flex-col overflow-hidden`}
    >
      {/* Header */}
      <div className="bg-[#6842FA] text-white px-4 py-3 safe-top-pad flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#FCFAF6] flex items-center justify-center shrink-0 ring-2 ring-[#C1FA48]/80">
            <BittyMascot
              expression={isLoading ? 'thinking' : 'happy'}
              animation={isLoading ? 'blink' : 'none'}
              size={28}
              showSparkles={false}
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight truncate text-white">Ask Bitty</h2>
            <p className="text-[11px] text-[#E9E2FF] truncate">
              Your personal learning buddy
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            title="Conversation history"
            aria-label="Toggle conversation history"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              showHistory ? 'bg-white/20 text-white' : 'text-white/85 hover:bg-white/10 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              newConversation();
              setShowHistory(false);
            }}
            title="New conversation"
            aria-label="Start new conversation"
            className="p-1.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? 'Standard size' : 'Expand panel'}
            aria-label={isExpanded ? 'Shrink panel' : 'Expand panel'}
            className="hidden sm:flex p-1.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            title="Minimise"
            aria-label="Minimise assistant"
            className="p-1.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            title="Close"
            aria-label="Close assistant"
            className="p-1.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls & Context Bar */}
      <div className="bg-[#FCFAF6] px-3 py-2 border-b border-[#E4E0F0] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 max-w-[56%]">
          <button
            type="button"
            onClick={toggleContextDetached}
            title={
              tutorContext.contextDetached
                ? 'Re-attach current page context'
                : 'Detach current page context'
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E4E0F0] text-[#6842FA] font-medium hover:bg-[#F1EDFF] truncate max-w-full cursor-pointer"
          >
            {tutorContext.contextDetached ? (
              <Link2Off className="w-3 h-3 shrink-0 text-[#5C5A76]" />
            ) : (
              <Link2 className="w-3 h-3 shrink-0" />
            )}
            <span className="truncate capitalize">{contextLabel}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Tutor explanation depth"
            value={preferences.experienceLevel}
            onChange={(e) => setDepth(e.target.value as TutorDepth)}
            className="px-1.5 py-0.5 rounded-md bg-white border border-[#E4E0F0] text-[#141329] font-medium focus:outline-none focus:border-[#6842FA]"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setLanguage(preferences.language === 'english' ? 'hinglish' : 'english')
            }
            className="px-2 py-0.5 rounded-md bg-white border border-[#E4E0F0] font-semibold text-[#141329] hover:bg-[#F1EDFF] cursor-pointer"
          >
            {preferences.language === 'english' ? 'EN' : 'Hinglish'}
          </button>
        </div>
      </div>

      {/* Honest Availability Notice (only when server confirmed AI is unavailable) */}
      {aiAvailable === false && (
        <div className="px-3.5 py-2 bg-[#FFF8EB] border-b border-[#EFE0B9] text-[11px] text-[#6B4E16] flex items-center justify-between gap-2 shrink-0">
          <span>
            Live AI is not connected right now. Learnbit learning resources remain available below.
          </span>
          <Link
            to="/learn/glossary"
            onClick={() => setIsOpen(false)}
            className="font-semibold text-[#6842FA] underline whitespace-nowrap"
          >
            Glossary
          </Link>
        </div>
      )}

      {/* Main Content Area: History OR Messages */}
      {showHistory ? (
        <div className="flex-1 overflow-y-auto p-3.5 bg-[#FCFAF6]/70 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-[#141329]">Recent Conversations</h3>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-[11px] text-[#991B1B] hover:underline font-medium"
              >
                Clear all
              </button>
            ) : (
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={async () => {
                    await clearAllHistory();
                    setConfirmClear(false);
                    setShowHistory(false);
                  }}
                  className="font-semibold text-[#991B1B] underline"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-[#5C5A76]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`rounded-xl border p-2.5 transition-colors ${
                conv.id === activeConversationId
                  ? 'bg-[#F1EDFF] border-[#6842FA]/40'
                  : 'bg-white border-[#E4E0F0] hover:border-[#6842FA]/30'
              }`}
            >
              {editingConvId === conv.id ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editTitleVal}
                    onChange={(e) => setEditTitleVal(e.target.value)}
                    className="flex-1 px-2 py-1 text-xs rounded border border-[#6842FA] bg-white focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      renameConversation(conv.id, editTitleVal);
                      setEditingConvId(null);
                    }}
                    className="px-2 py-1 text-[11px] font-semibold bg-[#6842FA] text-white rounded"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      selectConversation(conv.id);
                      setShowHistory(false);
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="text-xs font-semibold text-[#141329] truncate">{conv.title}</p>
                    <p className="text-[10px] text-[#5C5A76] mt-0.5">
                      {conv.messages.length} messages ·{' '}
                      {new Date(conv.updatedAt).toLocaleDateString()}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingConvId(conv.id);
                        setEditTitleVal(conv.title);
                      }}
                      aria-label="Rename conversation"
                      className="p-1 text-[#5C5A76] hover:text-[#141329] rounded hover:bg-black/5"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteConversation(conv.id)}
                      aria-label="Delete conversation"
                      className="p-1 text-[#5C5A76] hover:text-[#991B1B] rounded hover:bg-black/5"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FCFAF6]/70">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-[18px] px-3.5 py-2.5 shadow-xs ${
                  m.role === 'user'
                    ? 'bg-[#6842FA] text-white rounded-br-sm text-[12.5px] leading-relaxed'
                    : m.status === 'unavailable'
                      ? 'bg-[#FFFDF6] text-[#141329] border border-[#E7D8B1] rounded-bl-sm'
                      : m.status === 'error'
                        ? 'bg-[#FFF7F5] text-[#141329] border border-[#EAC6BF] rounded-bl-sm'
                        : 'bg-white text-[#141329] border border-[#E4E0F0] rounded-bl-sm'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                ) : (
                  <>
                    {m.hintLevel && (
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#6842FA] mb-1 font-semibold">
                        Progressive Hint · Level {m.hintLevel} of 4
                      </div>
                    )}
                    {m.status === 'unavailable' && (
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8C6418] mb-1 font-semibold">
                        Learnbit learning resources
                      </div>
                    )}
                    <SafeMarkdown
                      content={m.text}
                      onInsertCode={
                        insertCodeIntoEditor
                          ? (code) => setPendingInsertCode(code)
                          : undefined
                      }
                    />
                  </>
                )}
              </div>

              {/* Verified Learnbit Resource Chips */}
              {m.role === 'model' && m.resources && m.resources.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[92%]">
                  {m.resources
                    .filter((r) => validateInternalRoute(r.route))
                    .slice(0, 3)
                    .map((res) => (
                      <Link
                        key={res.id}
                        to={res.route}
                        onClick={() => {
                          if (window.innerWidth < 640) setIsOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F1EDFF] border border-[#D2C6FC] text-[10.5px] font-medium text-[#6842FA] hover:bg-[#E4DCFF]"
                      >
                        <BookOpen className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[170px]">{res.title}</span>
                        <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
                      </Link>
                    ))}
                </div>
              )}

              {/* Message Utility Actions */}
              {m.role === 'model' && m.id !== messages[0]?.id && (
                <div className="mt-1 flex items-center gap-2 px-1 text-[#5C5A76]">
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(m.id, m.text)}
                    aria-label="Copy message"
                    className="inline-flex items-center gap-1 text-[10px] hover:text-[#141329]"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="w-3 h-3 text-[#6842FA]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                  {m.status === 'error' && (
                    <button
                      type="button"
                      onClick={retryLastMessage}
                      className="inline-flex items-center gap-1 text-[10px] text-[#6842FA] hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" /> Retry
                    </button>
                  )}
                  {m.status === 'ok' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setMessageFeedback(m.id, 'helpful')}
                        aria-label="Mark helpful"
                        className={`p-0.5 rounded ${
                          m.feedback === 'helpful' ? 'text-[#6842FA]' : 'hover:text-[#141329]'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMessageFeedback(m.id, 'unhelpful')}
                        aria-label="Mark unhelpful"
                        className={`p-0.5 rounded ${
                          m.feedback === 'unhelpful' ? 'text-[#991B1B]' : 'hover:text-[#141329]'
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Explicit Code Share Preview Confirmation Card */}
          {pendingCodeShare && (
            <div className="rounded-xl border border-[#6842FA]/40 bg-[#F1EDFF]/70 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6842FA]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Preview code excerpt before sharing</span>
              </div>
              <p className="text-[11px] text-[#363450]">
                Only the excerpt below will be sent for tutoring
                {pendingCodeShare.redactedCount > 0
                  ? ` (${pendingCodeShare.redactedCount} sensitive value(s) auto-redacted).`
                  : '.'}
              </p>
              <pre className="max-h-32 overflow-auto rounded-lg bg-[#141329] text-[#F1EDFF] p-2 text-[10.5px] font-mono">
                <code>{pendingCodeShare.codeSnippet}</code>
              </pre>
              {pendingCodeShare.errorMessage && (
                <p className="text-[10.5px] font-mono text-[#991B1B] truncate">
                  Error: {pendingCodeShare.errorMessage}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={confirmCodeShare}
                  className="px-3 py-1.5 rounded-lg bg-[#6842FA] text-white text-[11px] font-semibold hover:bg-[#522EE0]"
                >
                  Share & Ask Bitty
                </button>
                <button
                  type="button"
                  onClick={cancelCodeShare}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0F0] text-[#5C5A76] text-[11px] font-medium hover:bg-[#F5F2FB]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Code Insert Confirmation Card */}
          {pendingInsertCode && insertCodeIntoEditor && (
            <div className="rounded-xl border border-[#E4E0F0] bg-white p-3 space-y-2 shadow-sm">
              <p className="text-[11px] font-semibold text-[#141329]">
                Insert this snippet into your Python editor? (It will NOT run automatically.)
              </p>
              <pre className="max-h-24 overflow-auto rounded bg-[#FCFAF6] p-2 text-[10.5px] font-mono text-[#141329]">
                <code>{pendingInsertCode}</code>
              </pre>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    insertCodeIntoEditor(pendingInsertCode);
                    setPendingInsertCode(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#6842FA] text-white text-[11px] font-semibold"
                >
                  Insert safely
                </button>
                <button
                  type="button"
                  onClick={() => setPendingInsertCode(null)}
                  className="px-2.5 py-1 rounded-lg border border-[#E4E0F0] text-[11px] text-[#5C5A76]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="bg-white text-[#5C5A76] border border-[#E4E0F0] rounded-[18px] rounded-bl-sm px-3.5 py-2.5 text-xs flex items-center gap-2">
                <BittyMascot expression="thinking" animation="blink" size={20} showSparkles={false} />
                <span>Bitty is thinking through your question…</span>
              </div>
              <button
                type="button"
                onClick={stopGenerating}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E0F0] text-[11px] font-medium text-[#991B1B] hover:bg-[#FFF5F3]"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                Stop
              </button>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Contextual Suggestions (max 3) */}
      {!showHistory && (
        <div className="px-3 py-2 bg-white border-t border-[#E4E0F0] flex flex-wrap gap-1.5 shrink-0">
          {suggestions.slice(0, 3).map((s) => (
            <button
              key={s}
              type="button"
              disabled={isLoading}
              onClick={() => sendMessage(s)}
              className="px-2.5 py-1 bg-[#FCFAF6] hover:bg-[#F1EDFF] text-[#6842FA] border border-[#E4E0F0] rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input Footer */}
      {!showHistory && (
        <form onSubmit={handleSend} className="p-3 safe-bottom-pad bg-white border-t border-[#E4E0F0] shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              maxLength={4000}
              placeholder={
                preferences.language === 'hinglish'
                  ? 'Bitty se ML concept, graph ya code ke baare mein poochhein…'
                  : 'Ask Bitty about a concept, graph, error, or metric…'
              }
              aria-label="Ask Bitty question"
              className="flex-1 bg-[#FCFAF6] border border-[#E4E0F0] rounded-xl px-3 py-2 text-xs text-[#141329] placeholder:text-[#787594] focus:outline-none focus:border-[#6842FA]"
            />
            {isLoading ? (
              <button
                type="button"
                onClick={stopGenerating}
                aria-label="Stop generating"
                className="p-2.5 bg-[#991B1B] text-white rounded-xl hover:bg-[#7F1D1D] transition-colors shrink-0 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputVal.trim()}
                aria-label="Send message"
                className="p-2.5 bg-[#6842FA] text-white rounded-xl hover:bg-[#522EE0] transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#5C5A76] px-0.5">
            <span>
              {aiAvailable === false
                ? 'Live AI unavailable · browse study links'
                : `${remainingRequests} chats left today · ${resetLabel}`}
            </span>
            <span>Ask Bitty · verify key math</span>
          </div>
        </form>
      )}
    </aside>
  );
};

export const AskBittyDrawer = AskLearnMLDrawer;
