import React, { useEffect, useMemo, useRef } from 'react';
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  type DecorationSet,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  drawSelection,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentLess,
  indentMore,
} from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import { IndentDecrease, IndentIncrease } from 'lucide-react';

export interface PythonEditorProps {
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  onRunCell?: () => void;
  onSave?: () => void;
  errorLine?: number | null;
  fontSize?: 'sm' | 'base' | 'lg';
  wordWrap?: boolean;
  fallbackMode?: boolean;
  minHeight?: number;
  maxHeight?: number | string;
  readOnly?: boolean;
  placeholderLabel?: string;
  showAccessoryBar?: boolean;
  className?: string;
}

const FONT_SIZE_PX: Record<'sm' | 'base' | 'lg', number> = {
  sm: 13,
  base: 14,
  lg: 16,
};

const learnMlHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#086B57', fontWeight: '600' },
  { tag: [tags.controlKeyword, tags.operatorKeyword], color: '#086B57', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: '#9A4D12' },
  { tag: [tags.number, tags.bool, tags.null], color: '#5B45B8' },
  { tag: tags.comment, color: '#64748B', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.function(tags.variableName))], color: '#1D4ED8' },
  { tag: [tags.className, tags.typeName], color: '#0F766E' },
  { tag: tags.operator, color: '#334155' },
  { tag: tags.variableName, color: '#14213D' },
  { tag: tags.propertyName, color: '#1E3A5F' },
]);

const setErrorLineEffect = StateEffect.define<number | null>();

const errorLineDecoration = Decoration.line({
  attributes: {
    class: 'cm-learnml-error-line',
  },
});

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    decos = decos.map(tr.changes);
    for (const eff of tr.effects) {
      if (eff.is(setErrorLineEffect)) {
        const lineNum = eff.value;
        if (lineNum && lineNum >= 1 && lineNum <= tr.state.doc.lines) {
          const line = tr.state.doc.line(lineNum);
          decos = Decoration.set([errorLineDecoration.range(line.from)]);
        } else {
          decos = Decoration.none;
        }
      }
    }
    return decos;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const ACCESSORY_KEYS = ['(', ')', '[', ']', ':', '=', '"', "'", '_', '#'];

export const PythonEditor: React.FC<PythonEditorProps> = ({
  value,
  onChange,
  onRun,
  onRunCell,
  onSave,
  errorLine = null,
  fontSize = 'base',
  wordWrap = false,
  fallbackMode = false,
  minHeight = 220,
  maxHeight,
  readOnly = false,
  placeholderLabel = 'Write your Python code here…',
  showAccessoryBar = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wrapCompartment = useRef(new Compartment());
  const fontCompartment = useRef(new Compartment());
  const readOnlyCompartment = useRef(new Compartment());

  const callbacksRef = useRef({ onChange, onRun, onRunCell, onSave });
  callbacksRef.current = { onChange, onRun, onRunCell, onSave };

  const lightTheme = useMemo(
    () =>
      EditorView.theme({
        '&': {
          backgroundColor: '#FFFFFF',
          color: '#14213D',
          fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
          minHeight: `${minHeight}px`,
          ...(maxHeight ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight } : {}),
        },
        '.cm-scroller': {
          overflow: 'auto',
          lineHeight: '1.6',
        },
        '.cm-content': {
          padding: '12px 0',
          caretColor: '#086B57',
        },
        '.cm-line': {
          padding: '0 14px',
        },
        '.cm-gutters': {
          backgroundColor: '#F9FAF7',
          color: '#7A8882',
          borderRight: '1px solid #DCE4DF',
          fontSize: '12px',
          minWidth: '38px',
        },
        '.cm-activeLine': {
          backgroundColor: 'rgba(8, 107, 87, 0.04)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: '#EEF4F0',
          color: '#086B57',
          fontWeight: '600',
        },
        '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
          backgroundColor: 'rgba(196, 239, 145, 0.45)',
        },
        '.cm-cursor': {
          borderLeftColor: '#086B57',
          borderLeftWidth: '2px',
        },
        '.cm-learnml-error-line': {
          backgroundColor: 'rgba(220, 38, 38, 0.09)',
          boxShadow: 'inset 3px 0 0 #DC2626',
        },
        '&.cm-focused': {
          outline: 'none',
        },
        '.cm-matchingBracket': {
          backgroundColor: 'rgba(8, 107, 87, 0.14)',
          color: '#086B57',
          fontWeight: '600',
        },
        '.cm-tooltip': {
          backgroundColor: '#FFFFFF',
          border: '1px solid #DCE4DF',
          borderRadius: '10px',
          boxShadow: '0 8px 24px rgba(20,33,61,0.10)',
        },
      }),
    [minHeight, maxHeight],
  );

  // Create/destroy CodeMirror instance
  useEffect(() => {
    if (fallbackMode || !containerRef.current) return;

    const customKeys = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          callbacksRef.current.onRun?.();
          return Boolean(callbacksRef.current.onRun);
        },
      },
      {
        key: 'Mod-Shift-Enter',
        run: () => {
          if (callbacksRef.current.onRunCell) {
            callbacksRef.current.onRunCell();
            return true;
          }
          callbacksRef.current.onRun?.();
          return Boolean(callbacksRef.current.onRun);
        },
      },
      {
        key: 'Mod-s',
        preventDefault: true,
        run: () => {
          callbacksRef.current.onSave?.();
          return true;
        },
      },
      {
        key: 'Tab',
        run: indentMore,
        shift: indentLess,
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        highlightSelectionMatches(),
        python(),
        syntaxHighlighting(learnMlHighlight),
        lightTheme,
        errorLineField,
        wrapCompartment.current.of(wordWrap ? EditorView.lineWrapping : []),
        fontCompartment.current.of(
          EditorView.theme({
            '.cm-scroller': { fontSize: `${FONT_SIZE_PX[fontSize]}px` },
          }),
        ),
        readOnlyCompartment.current.of(EditorState.readOnly.of(readOnly)),
        customKeys,
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            callbacksRef.current.onChange(update.state.doc.toString());
          }
        }),
        EditorView.contentAttributes.of({
          'aria-label': placeholderLabel,
          autocapitalize: 'off',
          autocorrect: 'off',
          spellcheck: 'false',
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallbackMode, lightTheme]);

  // Sync external value updates into CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  // Sync wrap, font size, readOnly, and errorLine dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartment.current.reconfigure(
        wordWrap ? EditorView.lineWrapping : [],
      ),
    });
  }, [wordWrap]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: fontCompartment.current.reconfigure(
        EditorView.theme({
          '.cm-scroller': { fontSize: `${FONT_SIZE_PX[fontSize]}px` },
        }),
      ),
    });
  }, [fontSize]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompartment.current.reconfigure(
        EditorState.readOnly.of(readOnly),
      ),
    });
  }, [readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setErrorLineEffect.of(errorLine),
    });
  }, [errorLine]);

  const insertText = (snippet: string) => {
    if (fallbackMode && textareaRef.current) {
      const el = textareaRef.current;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = value.slice(0, start) + snippet + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
      return;
    }

    const view = viewRef.current;
    if (!view) return;
    const sel = view.state.selection.main;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert: snippet },
      selection: { anchor: sel.from + snippet.length },
    });
    view.focus();
  };

  const handleIndent = (dir: 'in' | 'out') => {
    if (fallbackMode && textareaRef.current) {
      const el = textareaRef.current;
      const start = el.selectionStart;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      if (dir === 'in') {
        const next = value.slice(0, lineStart) + '    ' + value.slice(lineStart);
        onChange(next);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + 4, start + 4);
        });
      } else {
        const line = value.slice(lineStart);
        const spaces = line.match(/^ {1,4}/)?.[0].length ?? 0;
        if (spaces > 0) {
          const next = value.slice(0, lineStart) + value.slice(lineStart + spaces);
          onChange(next);
          requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(Math.max(lineStart, start - spaces), Math.max(lineStart, start - spaces));
          });
        }
      }
      return;
    }

    const view = viewRef.current;
    if (!view) return;
    if (dir === 'in') indentMore(view);
    else indentLess(view);
    view.focus();
  };

  return (
    <div
      className={`rounded-[14px] border border-[#DCE4DF] bg-white overflow-hidden focus-within:border-[#086B57] focus-within:ring-2 focus-within:ring-[#086B57]/15 transition-colors ${className}`}
    >
      {fallbackMode ? (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          aria-label={placeholderLabel}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              onRun?.();
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
              e.preventDefault();
              onSave?.();
            } else if (e.key === 'Tab') {
              e.preventDefault();
              insertText('    ');
            }
          }}
          style={{
            minHeight: `${minHeight}px`,
            fontSize: `${FONT_SIZE_PX[fontSize]}px`,
            ...(maxHeight ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight } : {}),
          }}
          className={`w-full block p-3.5 bg-white text-[#14213D] font-mono leading-relaxed focus:outline-none resize-y ${
            wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
          }`}
        />
      ) : (
        <div ref={containerRef} className="w-full" />
      )}

      {showAccessoryBar && !readOnly && (
        <div className="flex items-center gap-1 px-2 py-1.5 border-t border-[#E5ECE8] bg-[#F9FAF7] overflow-x-auto lg:hidden">
          <button
            type="button"
            onClick={() => handleIndent('out')}
            aria-label="Unindent line"
            className="shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-[8px] border border-[#DCE4DF] bg-white text-[#14213D] active:bg-[#E8F6F0]"
          >
            <IndentDecrease className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleIndent('in')}
            aria-label="Indent line"
            className="shrink-0 h-9 px-2.5 inline-flex items-center gap-1 rounded-[8px] border border-[#DCE4DF] bg-white text-xs font-mono font-semibold text-[#14213D] active:bg-[#E8F6F0]"
          >
            <IndentIncrease className="w-3.5 h-3.5" />
            Tab
          </button>
          {ACCESSORY_KEYS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => insertText(sym)}
              aria-label={`Insert ${sym}`}
              className="shrink-0 h-9 min-w-[36px] px-2 inline-flex items-center justify-center rounded-[8px] border border-[#DCE4DF] bg-white text-sm font-mono font-semibold text-[#14213D] active:bg-[#E8F6F0]"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
