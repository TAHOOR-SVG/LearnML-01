import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ArrowUpRight } from 'lucide-react';
import { sanitizeMarkdownUrl } from '../tutor/validators';

interface SafeMarkdownProps {
  content: string;
  onInsertCode?: (code: string) => void;
  compact?: boolean;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches: [label](/route), **bold**, `code`, *italic*
  const pattern = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      const safe = sanitizeMarkdownUrl(match[3]);
      if (safe.safe && safe.isInternal) {
        nodes.push(
          <Link
            key={`${keyPrefix}-l-${partIdx++}`}
            to={safe.href}
            className="inline-flex items-center gap-0.5 text-[#086B57] font-semibold underline underline-offset-2 decoration-[#086B57]/40 hover:decoration-[#086B57]"
          >
            {match[2]}
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </Link>,
        );
      } else {
        nodes.push(<span key={`${keyPrefix}-lt-${partIdx++}`}>{match[2]}</span>);
      }
    } else if (match[4] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx++}`} className="font-semibold text-[#14213D]">
          {match[4]}
        </strong>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${partIdx++}`}
          className="px-1.5 py-0.5 rounded bg-[#EEF3EF] text-[#086B57] font-mono text-[0.9em]"
        >
          {match[5]}
        </code>,
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx++}`} className="italic">
          {match[6]}
        </em>,
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeFence({
  code,
  lang,
  onInsertCode,
}: {
  code: string;
  lang: string;
  onInsertCode?: (code: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-2 rounded-xl overflow-hidden border border-[#243430] bg-[#14211E] text-[#E6F1ED]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1B2C28] border-b border-[#2B403A] text-[10px] font-mono uppercase tracking-wider text-[#9CB8AF]">
        <span>{lang || 'code'}</span>
        <div className="flex items-center gap-2">
          {onInsertCode && (!lang || lang.toLowerCase().includes('py')) && (
            <button
              type="button"
              onClick={() => onInsertCode(code)}
              className="text-[#C4EF91] hover:underline normal-case font-sans font-medium"
            >
              Insert in editor
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 hover:text-white transition-colors normal-case font-sans"
            aria-label="Copy code snippet"
          >
            {copied ? <Check className="w-3 h-3 text-[#C4EF91]" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="p-3 overflow-x-auto text-[11.5px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Renders a safe subset of Markdown strictly via React elements (zero dangerouslySetInnerHTML).
 * Validates every internal link against the Learnbit curriculum route allowlist.
 */
export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({
  content,
  onInsertCode,
  compact = false,
}) => {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <CodeFence
          key={`cf-${i}`}
          lang={lang}
          code={codeLines.join('\n')}
          onInsertCode={onInsertCode}
        />,
      );
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]+\s*$/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((cell) => cell.trim());
      const headers = parseRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-lg border border-[#DCE4DF]">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[#F2F6F3] text-[#14213D]">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-2.5 py-1.5 font-semibold border-b border-[#DCE4DF]">
                    {renderInline(h, `th-${i}-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="border-b last:border-b-0 border-[#EEF2EF]">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-[#30403C]">
                      {renderInline(cell, `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <p
          key={`h-${i}`}
          className={`${
            level === 1 ? 'text-[13.5px]' : 'text-[12.5px]'
          } font-bold text-[#14213D] mt-2 first:mt-0`}
        >
          {renderInline(headingMatch[2], `h-${i}`)}
        </p>,
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-4 space-y-1 my-1">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Numbered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal pl-4 space-y-1 my-1">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Blockquote / math callout
    if (line.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="border-l-2 border-[#086B57] bg-[#F2F7F4] px-3 py-1.5 rounded-r-lg text-[#24403A] my-1.5"
        >
          {renderInline(line.slice(2), `bq-${i}`)}
        </blockquote>,
      );
      i += 1;
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${i}`} className={`${compact ? 'text-[12px]' : 'text-[12.5px]'} leading-relaxed`}>
        {renderInline(line, `p-${i}`)}
      </p>,
    );
    i += 1;
  }

  return <div className="space-y-1.5">{blocks}</div>;
};
