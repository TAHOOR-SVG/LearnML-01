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
  Sparkles,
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
        className="fixed bottom-20 right-3.5 md:bottom-6 md:right-6 z-40 flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-[#086B57] text-white rounded-full shadow-lg hover:bg-[#065444] transition-all active:scale-95 border border-[#C4EF91]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#086B57] focus-visible:ring-offset-2"
        aria-label="Open Ask LearnML Assistant"
      >
        <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center text-[#C4EF91]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <span className="text-xs font-semibold tracking-wide sm:hidden">Ask</span>
        <span className="text-xs font-semibold tracking-wide hidden sm:inline">Ask LearnML</span>
      </button>
    );
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 flex items-center gap-2 bg-white border border-[#DCE4DF] rounded-full shadow-xl px-3.5 py-2">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 text-xs font-semibold text-[#14213D]"
        >
          <span className="w-6 h-6 rounded-full bg-[#086B57] text-[#C4EF91] flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span>Ask LearnML</span>
        </button>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close Ask LearnML"
          className="p-1 rounded-full text-[#52615D] hover:bg-[#EEF3EF]"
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
    ? 'inset-x-0 bottom-0 h-[92dvh] sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[620px] sm:h-[82vh]'
    : 'inset-x-0 bottom-0 h-[86dvh] sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[410px] sm:h-[600px]';

  const resetLabel = usage?.resetsAtUtc
    ? `Resets ${new Date(usage.resetsAtUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} UTC`
    : 'Daily UTC reset';

  return (
    <aside
      role="dialog"
      aria-label="Ask LearnML learning assistant"
      className={`fixed z-50 ${panelSizeClass} bg-white rounded-t-[24px] sm:rounded-[24px] border border-[#DCE4DF] shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]`}
    >
      {/* Header */}
      <div className="bg-[#086B57] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-[#C4EF91] shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight truncate text-white">Ask LearnML</h2>
            <p className="text-[11px] text-[#DCEFE5] truncate">
              Your personal learning assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            title="Conversation history"
            aria-label="Toggle conversation history"
            className={`p-1.5 rounded-lg transition-colors ${
              showHistory ? 'bg-white/20 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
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
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? 'Standard size' : 'Expand panel'}
            aria-label={isExpanded ? 'Shrink panel' : 'Expand panel'}
            className="hidden sm:flex p-1.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            title="Minimise"
            aria-label="Minimise assistant"
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            title="Close"
            aria-label="Close assistant"
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Controls & Context Bar */}
      <div className="bg-[#F9FAF7] px-3 py-2 border-b border-[#E5ECE8] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 max-w-[56%]">
          <button
            type="button"
            onClick={toggleContextDetached}
            title={
              tutorContext.contextDetached
                ? 'Re-attach current page context'
                : 'Detach current page context'
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#DCE4DF] text-[#086B57] font-medium hover:bg-[#E8F6F0] truncate max-w-full"
          >
            {tutorContext.contextDetached ? (
              <Link2Off className="w-3 h-3 shrink-0 text-[#52615D]" />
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
            className="px-1.5 py-0.5 rounded-md bg-white border border-[#DCE4DF] text-[#14213D] font-medium focus:outline-none focus:border-[#086B57]"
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
            className="px-2 py-0.5 rounded-md bg-white border border-[#DCE4DF] font-semibold text-[#14213D] hover:bg-[#E8F6F0]"
          >
            {preferences.language === 'english' ? 'EN' : 'Hinglish'}
          </button>
        </div>
      </div>

      {/* Honest Availability Notice (only when server confirmed AI is unavailable) */}
      {aiAvailable === false && (
        <div className="px-3.5 py-2 bg-[#FFF8EB] border-b border-[#EFE0B9] text-[11px] text-[#6B4E16] flex items-center justify-between gap-2 shrink-0">
          <span>
            Live AI is not connected right now. LearnML learning resources remain available below.
          </span>
          <Link
            to="/learn/glossary"
            onClick={() => setIsOpen(false)}
            className="font-semibold text-[#086B57] underline whitespace-nowrap"
          >
            Glossary
          </Link>
        </div>
      )}

      {/* Main Content Area: History OR Messages */}
      {showHistory ? (
        <div className="flex-1 overflow-y-auto p-3.5 bg-[#F9FAF7]/60 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-[#14213D]">Recent Conversations</h3>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-[11px] text-[#8F3A2B] hover:underline font-medium"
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
                  className="font-semibold text-[#8F3A2B] underline"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-[#52615D]"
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
                  ? 'bg-[#E8F6F0] border-[#086B57]/40'
                  : 'bg-white border-[#DCE4DF] hover:border-[#086B57]/30'
              }`}
            >
              {editingConvId === conv.id ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editTitleVal}
                    onChange={(e) => setEditTitleVal(e.target.value)}
                    className="flex-1 px-2 py-1 text-xs rounded border border-[#086B57] bg-white focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      renameConversation(conv.id, editTitleVal);
                      setEditingConvId(null);
                    }}
                    className="px-2 py-1 text-[11px] font-semibold bg-[#086B57] text-white rounded"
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
                    <p className="text-xs font-semibold text-[#14213D] truncate">{conv.title}</p>
                    <p className="text-[10px] text-[#52615D] mt-0.5">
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
                      className="p-1 text-[#52615D] hover:text-[#14213D] rounded hover:bg-black/5"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteConversation(conv.id)}
                      aria-label="Delete conversation"
                      className="p-1 text-[#52615D] hover:text-[#8F3A2B] rounded hover:bg-black/5"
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
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F9FAF7]/60">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-[18px] px-3.5 py-2.5 shadow-xs ${
                  m.role === 'user'
                    ? 'bg-[#086B57] text-white rounded-br-sm text-[12.5px] leading-relaxed'
                    : m.status === 'unavailable'
                      ? 'bg-[#FFFDF6] text-[#14213D] border border-[#E7D8B1] rounded-bl-sm'
                      : m.status === 'error'
                        ? 'bg-[#FFF7F5] text-[#14213D] border border-[#EAC6BF] rounded-bl-sm'
                        : 'bg-white text-[#14213D] border border-[#DCE4DF] rounded-bl-sm'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                ) : (
                  <>
                    {m.hintLevel && (
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#086B57] mb-1 font-semibold">
                        Progressive Hint · Level {m.hintLevel} of 4
                      </div>
                    )}
                    {m.status === 'unavailable' && (
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#8C6418] mb-1 font-semibold">
                        LearnML learning resources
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

              {/* Verified LearnML Resource Chips */}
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
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F6F0] border border-[#CBE5D8] text-[10.5px] font-medium text-[#086B57] hover:bg-[#D7EEE3]"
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
                <div className="mt-1 flex items-center gap-2 px-1 text-[#52615D]">
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(m.id, m.text)}
                    aria-label="Copy message"
                    className="inline-flex items-center gap-1 text-[10px] hover:text-[#14213D]"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="w-3 h-3 text-[#086B57]" /> Copied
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
                      className="inline-flex items-center gap-1 text-[10px] text-[#086B57] hover:underline"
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
                          m.feedback === 'helpful' ? 'text-[#086B57]' : 'hover:text-[#14213D]'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMessageFeedback(m.id, 'unhelpful')}
                        aria-label="Mark unhelpful"
                        className={`p-0.5 rounded ${
                          m.feedback === 'unhelpful' ? 'text-[#8F3A2B]' : 'hover:text-[#14213D]'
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
            <div className="rounded-xl border border-[#086B57]/40 bg-[#F2F8F5] p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#086B57]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Preview code excerpt before sharing</span>
              </div>
              <p className="text-[11px] text-[#30403C]">
                Only the excerpt below will be sent for tutoring
                {pendingCodeShare.redactedCount > 0
                  ? ` (${pendingCodeShare.redactedCount} sensitive value(s) auto-redacted).`
                  : '.'}
              </p>
              <pre className="max-h-32 overflow-auto rounded-lg bg-[#14211E] text-[#E6F1ED] p-2 text-[10.5px] font-mono">
                <code>{pendingCodeShare.codeSnippet}</code>
              </pre>
              {pendingCodeShare.errorMessage && (
                <p className="text-[10.5px] font-mono text-[#8F3A2B] truncate">
                  Error: {pendingCodeShare.errorMessage}
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={confirmCodeShare}
                  className="px-3 py-1.5 rounded-lg bg-[#086B57] text-white text-[11px] font-semibold hover:bg-[#065444]"
                >
                  Share & Ask Tutor
                </button>
                <button
                  type="button"
                  onClick={cancelCodeShare}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE4DF] text-[#52615D] text-[11px] font-medium hover:bg-[#EEF2EF]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Code Insert Confirmation Card */}
          {pendingInsertCode && insertCodeIntoEditor && (
            <div className="rounded-xl border border-[#DCE4DF] bg-white p-3 space-y-2 shadow-sm">
              <p className="text-[11px] font-semibold text-[#14213D]">
                Insert this snippet into your Python editor? (It will NOT run automatically.)
              </p>
              <pre className="max-h-24 overflow-auto rounded bg-[#F5F7F5] p-2 text-[10.5px] font-mono text-[#14213D]">
                <code>{pendingInsertCode}</code>
              </pre>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    insertCodeIntoEditor(pendingInsertCode);
                    setPendingInsertCode(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#086B57] text-white text-[11px] font-semibold"
                >
                  Insert safely
                </button>
                <button
                  type="button"
                  onClick={() => setPendingInsertCode(null)}
                  className="px-2.5 py-1 rounded-lg border border-[#DCE4DF] text-[11px] text-[#52615D]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="bg-white text-[#52615D] border border-[#DCE4DF] rounded-[18px] rounded-bl-sm px-3.5 py-2.5 text-xs flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#086B57] animate-pulse" />
                <span>Thinking through your question…</span>
              </div>
              <button
                type="button"
                onClick={stopGenerating}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE4DF] text-[11px] font-medium text-[#8F3A2B] hover:bg-[#FFF5F3]"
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
        <div className="px-3 py-2 bg-white border-t border-[#E5ECE8] flex flex-wrap gap-1.5 shrink-0">
          {suggestions.slice(0, 3).map((s) => (
            <button
              key={s}
              type="button"
              disabled={isLoading}
              onClick={() => sendMessage(s)}
              className="px-2.5 py-1 bg-[#F9FAF7] hover:bg-[#E8F6F0] text-[#086B57] border border-[#DCE4DF] rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input Footer */}
      {!showHistory && (
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#DCE4DF] shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              maxLength={4000}
              placeholder={
                preferences.language === 'hinglish'
                  ? 'ML concept, graph ya code ke baare mein poochhein…'
                  : 'Ask about a concept, graph, error, or metric…'
              }
              aria-label="Ask LearnML question"
              className="flex-1 bg-[#F9FAF7] border border-[#DCE4DF] rounded-xl px-3 py-2 text-xs text-[#14213D] placeholder:text-[#6E7D78] focus:outline-none focus:border-[#086B57]"
            />
            {isLoading ? (
              <button
                type="button"
                onClick={stopGenerating}
                aria-label="Stop generating"
                className="p-2.5 bg-[#8F3A2B] text-white rounded-xl hover:bg-[#742E22] transition-colors shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputVal.trim()}
                aria-label="Send message"
                className="p-2.5 bg-[#086B57] text-white rounded-xl hover:bg-[#065444] transition-colors disabled:opacity-45 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#64736E] px-0.5">
            <span>
              {remainingRequests} chats left today · {resetLabel}
            </span>
            <span>AI guidance · verify key math</span>
          </div>
        </form>
      )}
    </aside>
  );
};
