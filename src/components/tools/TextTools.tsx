import React, { useState, useEffect, useRef, useMemo } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, Trash2, ArrowRightLeft } from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { useApp } from '../../context/AppContext';
import { copyToClipboard, downloadDataUrl, downloadText } from '../../utils/fileHelpers';

const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function TextTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();
  const [text, setText] = useState(() =>
    tool.id === 'text-urdu'
      ? 'السلام علیکم! سعید شاہ ٹولز میں خوش آمدید۔ یہ اردو ٹیکسٹ یوٹیلیٹیز کا عملی نمونہ ہے جس میں آپ اعراب ہٹا سکتے ہیں اور ہندسے تبدیل کر سکتے ہیں۔'
      : 'Welcome to Saeed Shah Tools — Smart Tools. Simple Solutions.\nPaste or type your text here to analyze, clean, transform, or export it instantly.'
  );

  // Find & Replace
  const [findStr, setFindStr] = useState('');
  const [replaceStr, setReplaceStr] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [prefixStr, setPrefixStr] = useState('');
  const [suffixStr, setSuffixStr] = useState('');

  // QR text ref
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (tool.id === 'text-urdu') {
      setText(
        'السلام علیکم! سعید شاہ ٹولز میں خوش آمدید۔ یہ اردو ٹیکسٹ یوٹیلیٹیز کا عملی نمونہ ہے جس میں آپ اعراب ہٹا سکتے ہیں اور ہندسے تبدیل کر سکتے ہیں۔'
      );
    }
  }, [tool.id]);

  useEffect(() => {
    if (tool.id !== 'text-qr' || !qrCanvasRef.current) return;
    if (!text.trim()) return;
    QRCode.toCanvas(qrCanvasRef.current, text, {
      width: 260,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }).catch(() => {});
  }, [tool.id, text]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const charsWithSpaces = text.length;
    const charsNoSpaces = text.replace(/\s/g, '').length;
    const sentences = trimmed ? trimmed.split(/[.!?۔؟]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = trimmed ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
    const lines = text ? text.split('\n').length : 0;
    const bytes = new Blob([text]).size;

    const freq: Record<string, number> = {};
    words.forEach((w) => {
      const clean = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (clean.length > 2) freq[clean] = (freq[clean] || 0) + 1;
    });
    const topKeywords = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      words: words.length,
      charsWithSpaces,
      charsNoSpaces,
      sentences,
      paragraphs,
      lines,
      bytes,
      readMinutes: Math.max(1, Math.ceil(words.length / 200)),
      speakMinutes: Math.max(1, Math.ceil(words.length / 130)),
      topKeywords,
    };
  }, [text]);

  const handleReset = () => {
    setText('');
    setFindStr('');
    setReplaceStr('');
    notify('Text cleared', 'info');
  };

  const handleCopy = async () => {
    if (!text) {
      notify('Nothing to copy.', 'error');
      return;
    }
    const ok = await copyToClipboard(text);
    notify(ok ? 'Text copied to clipboard!' : 'Copy failed', ok ? 'success' : 'error');
  };

  const applyCase = (kind: 'upper' | 'lower' | 'title' | 'sentence' | 'camel' | 'snake' | 'kebab' | 'invert') => {
    if (!text) return;
    let out = text;
    if (kind === 'upper') out = text.toUpperCase();
    else if (kind === 'lower') out = text.toLowerCase();
    else if (kind === 'title') {
      out = text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    } else if (kind === 'sentence') {
      out = text
        .toLowerCase()
        .replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
    } else if (kind === 'camel') {
      out = text
        .toLowerCase()
        .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase());
    } else if (kind === 'snake') {
      out = text
        .trim()
        .replace(/\s+/g, '_')
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .toLowerCase();
    } else if (kind === 'kebab') {
      out = text
        .trim()
        .replace(/\s+/g, '-')
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .toLowerCase();
    } else if (kind === 'invert') {
      out = Array.from(text)
        .map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
        .join('');
    }
    setText(out);
    notify('Text transformed', 'success');
  };

  const applyUrduOp = (op: 'strip-aerab' | 'normalize' | 'to-urdu-num' | 'to-eng-num' | 'clean-spaces') => {
    let out = text;
    if (op === 'strip-aerab') {
      out = text.replace(/[\u064B-\u065F\u0670]/g, '');
    } else if (op === 'normalize') {
      out = text
        .replace(/ي/g, 'ی')
        .replace(/ى/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/ة/g, 'ہ')
        .replace(/أ|إ|آ/g, (m) => (m === 'آ' ? 'آ' : 'ا'));
    } else if (op === 'to-urdu-num') {
      out = text.replace(/\d/g, (d) => URDU_DIGITS[Number(d)]);
    } else if (op === 'to-eng-num') {
      out = text.replace(/[۰-۹]/g, (d) => String(URDU_DIGITS.indexOf(d)));
    } else if (op === 'clean-spaces') {
      out = text
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n');
    }
    setText(out);
    notify('Urdu text updated', 'success');
  };

  const isUrdu = tool.id === 'text-urdu';
  const btnCls =
    'rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800';

  return (
    <ToolShell tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        {/* Live Metrics Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { label: 'Words', val: stats.words },
            { label: 'Characters', val: stats.charsWithSpaces },
            { label: 'No Spaces', val: stats.charsNoSpaces },
            { label: 'Sentences', val: stats.sentences },
            { label: 'Paragraphs', val: stats.paragraphs },
            { label: 'Read Time', val: `${stats.readMinutes} min` },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <p className="text-xs text-slate-500">{m.label}</p>
              <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {m.val}
              </p>
            </div>
          ))}
        </div>

        {/* Tool-Specific Controls */}
        {(tool.id === 'text-case' || tool.id === 'text-upper-lower') && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => applyCase('upper')} className={btnCls}>
              UPPERCASE
            </button>
            <button type="button" onClick={() => applyCase('lower')} className={btnCls}>
              lowercase
            </button>
            <button type="button" onClick={() => applyCase('title')} className={btnCls}>
              Title Case
            </button>
            <button type="button" onClick={() => applyCase('sentence')} className={btnCls}>
              Sentence case
            </button>
            <button type="button" onClick={() => applyCase('camel')} className={btnCls}>
              camelCase
            </button>
            <button type="button" onClick={() => applyCase('snake')} className={btnCls}>
              snake_case
            </button>
            <button type="button" onClick={() => applyCase('kebab')} className={btnCls}>
              kebab-case
            </button>
            <button type="button" onClick={() => applyCase('invert')} className={btnCls}>
              iNVERT cASE
            </button>
          </div>
        )}

        {tool.id === 'text-remove-spaces' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setText((t) =>
                  t
                    .split('\n')
                    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
                    .join('\n')
                );
                notify('Collapsed extra spaces', 'success');
              }}
              className={btnCls}
            >
              Collapse Extra Spaces
            </button>
            <button
              type="button"
              onClick={() => {
                setText((t) =>
                  t
                    .split('\n')
                    .filter((l) => l.trim().length > 0)
                    .join('\n')
                );
                notify('Removed empty lines', 'success');
              }}
              className={btnCls}
            >
              Remove Empty Lines
            </button>
            <button
              type="button"
              onClick={() => {
                setText((t) => t.replace(/\s+/g, ' ').trim());
                notify('Removed all line breaks', 'success');
              }}
              className={btnCls}
            >
              Remove All Line Breaks
            </button>
            <button
              type="button"
              onClick={() => {
                setText((t) => Array.from(new Set(t.split('\n'))).join('\n'));
                notify('Removed duplicate lines', 'success');
              }}
              className={btnCls}
            >
              Deduplicate Lines
            </button>
          </div>
        )}

        {tool.id === 'text-formatter' && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setText((t) => t.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'))}
                className={btnCls}
              >
                Sort Lines A–Z
              </button>
              <button
                type="button"
                onClick={() => setText((t) => t.split('\n').sort((a, b) => b.localeCompare(a)).join('\n'))}
                className={btnCls}
              >
                Sort Lines Z–A
              </button>
              <button
                type="button"
                onClick={() => setText((t) => t.split('\n').reverse().join('\n'))}
                className={btnCls}
              >
                Reverse Lines
              </button>
              <button
                type="button"
                onClick={() => setText((t) => Array.from(t).reverse().join(''))}
                className={btnCls}
              >
                Reverse Text
              </button>
              <button
                type="button"
                onClick={() => setText((t) => t.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n'))}
                className={btnCls}
              >
                Add Line Numbers
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={findStr}
                onChange={(e) => setFindStr(e.target.value)}
                placeholder="Find..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={replaceStr}
                onChange={(e) => setReplaceStr(e.target.value)}
                placeholder="Replace with..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />
                Use Regex
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!findStr) return;
                  try {
                    const next = useRegex
                      ? text.replace(new RegExp(findStr, 'g'), replaceStr)
                      : text.split(findStr).join(replaceStr);
                    setText(next);
                    notify('Replaced matches', 'success');
                  } catch {
                    notify('Invalid regular expression', 'error');
                  }
                }}
                className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Replace All
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={prefixStr}
                onChange={(e) => setPrefixStr(e.target.value)}
                placeholder="Line Prefix..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={suffixStr}
                onChange={(e) => setSuffixStr(e.target.value)}
                placeholder="Line Suffix..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  setText((t) =>
                    t
                      .split('\n')
                      .map((l) => `${prefixStr}${l}${suffixStr}`)
                      .join('\n')
                  );
                  notify('Applied prefix & suffix to lines', 'success');
                }}
                className={btnCls}
              >
                Apply Prefix & Suffix
              </button>
            </div>
          </div>
        )}

        {isUrdu && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => applyUrduOp('strip-aerab')} className={btnCls}>
              Remove Diacritics (اعراب ہٹائیں)
            </button>
            <button type="button" onClick={() => applyUrduOp('normalize')} className={btnCls}>
              Normalize Arabic to Urdu Letters (ي←ی / ك←ک)
            </button>
            <button type="button" onClick={() => applyUrduOp('to-urdu-num')} className={btnCls}>
              <span className="inline-flex items-center gap-1">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                0-9 to ۰-۹
              </span>
            </button>
            <button type="button" onClick={() => applyUrduOp('to-eng-num')} className={btnCls}>
              <span className="inline-flex items-center gap-1">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                ۰-۹ to 0-9
              </span>
            </button>
            <button type="button" onClick={() => applyUrduOp('clean-spaces')} className={btnCls}>
              Clean Urdu Spacing
            </button>
          </div>
        )}

        {/* Main Editor & Optional QR Preview */}
        <div className={`grid gap-6 ${tool.id === 'text-qr' ? 'lg:grid-cols-12' : ''}`}>
          <div className={tool.id === 'text-qr' ? 'lg:col-span-7' : ''}>
            <textarea
              rows={9}
              dir={isUrdu ? 'rtl' : 'ltr'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isUrdu ? 'یہاں اردو متن لکھیں یا پیسٹ کریں...' : 'Type or paste your text here...'}
              className={`w-full rounded-xl border border-slate-300 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${
                isUrdu ? 'text-base leading-loose' : ''
              }`}
            />
          </div>

          {tool.id === 'text-qr' && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <canvas ref={qrCanvasRef} />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!qrCanvasRef.current || !text.trim()) return;
                  downloadDataUrl(qrCanvasRef.current.toDataURL('image/png'), 'text-qr-saeed-shah.png');
                  notify('QR code downloaded!', 'success');
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Download QR PNG
              </button>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Copy className="h-4 w-4" />
              Copy Text
            </button>
            <button
              type="button"
              onClick={() => {
                if (!text) return;
                downloadText(text, 'saeed-shah-text.txt');
                notify('Downloaded .txt file', 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Download .TXT
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </button>
          </div>
          <p className="font-mono text-xs text-slate-500">
            {stats.lines} lines · {stats.bytes} bytes
          </p>
        </div>

        {/* Keyword Density for Analyzer tools */}
        {['text-word-count', 'text-char-count', 'text-sentence-count'].includes(tool.id) &&
          stats.topKeywords.length > 0 && (
            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="mb-3 text-sm font-semibold">Top Keyword Frequency</h3>
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {stats.topKeywords.map(([word, count]) => (
                  <div
                    key={word}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <span className="truncate font-medium">{word}</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    </ToolShell>
  );
}
