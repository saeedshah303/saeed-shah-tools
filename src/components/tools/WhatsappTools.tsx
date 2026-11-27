import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Copy, ExternalLink, Download, ShieldAlert, Bold, Italic, Strikethrough, Code, Quote, List } from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { useApp } from '../../context/AppContext';
import { copyToClipboard, downloadDataUrl, downloadText } from '../../utils/fileHelpers';

const COUNTRY_CODES = [
  { code: '92', label: 'Pakistan (+92)' },
  { code: '1', label: 'USA / Canada (+1)' },
  { code: '44', label: 'UK (+44)' },
  { code: '971', label: 'UAE (+971)' },
  { code: '966', label: 'Saudi Arabia (+966)' },
  { code: '91', label: 'India (+91)' },
  { code: '61', label: 'Australia (+61)' },
  { code: '49', label: 'Germany (+49)' },
  { code: '33', label: 'France (+33)' },
  { code: '90', label: 'Turkey (+90)' },
];

function normalizePhone(dialCode: string, raw: string): string {
  const cleanCode = dialCode.replace(/\D/g, '');
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = cleanCode + digits.slice(1);
  else if (!digits.startsWith(cleanCode) && digits.length <= 11) digits = cleanCode + digits;
  return digits;
}

function toUnicodeStyle(text: string, style: 'bold' | 'italic' | 'mono' | 'script'): string {
  const ranges: Record<typeof style, { upper: number; lower: number; digit?: number }> = {
    bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
    italic: { upper: 0x1d434, lower: 0x1d44e },
    mono: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
    script: { upper: 0x1d4d0, lower: 0x1d4ea },
  };
  const r = ranges[style];
  return Array.from(text)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(r.upper + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(r.lower + (code - 97));
      if (r.digit && code >= 48 && code <= 57) return String.fromCodePoint(r.digit + (code - 48));
      return ch;
    })
    .join('');
}

function renderWaFormattedPreview(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/```([^`]+)```/g, '<code class="rounded bg-slate-200 px-1 py-0.5 font-mono text-xs dark:bg-slate-800">$1</code>')
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
    .replace(/_([^_\n]+)_/g, '<em>$1</em>')
    .replace(/~([^~\n]+)~/g, '<del>$1</del>')
    .replace(/^&gt;\s?(.*)$/gm, '<span class="block border-l-2 border-emerald-500 pl-2 text-slate-600 dark:text-slate-300">$1</span>')
    .replace(/\n/g, '<br/>');
}

export function WhatsappTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();

  const [countryCode, setCountryCode] = useState('92');
  const [phoneInput, setPhoneInput] = useState('3000000000');
  const [message, setMessage] = useState('Assalam-o-Alaikum! I am reaching out via Saeed Shah Tools.');

  // Contact / vCard fields
  const [contactName, setContactName] = useState('Saeed Shah');
  const [contactOrg, setContactOrg] = useState('Saeed Shah Tools');

  // Batch formatter
  const [batchRaw, setBatchRaw] = useState('0300-1234567\n(0321) 987 6543\n+92 333 555 0199');

  // Status text
  const [statusInput, setStatusInput] = useState('Smart Tools. Simple Solutions. Wishing everyone a productive day!');
  const [statusStyle, setStatusStyle] = useState<'bold' | 'italic' | 'mono' | 'script'>('bold');

  // Formatter textarea ref
  const formatterRef = useRef<HTMLTextAreaElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  const normalizedNumber = normalizePhone(countryCode, phoneInput);
  const waUrl = normalizedNumber
    ? `https://wa.me/${normalizedNumber}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ''}`
    : '';

  useEffect(() => {
    if (tool.id !== 'wa-qr' || !qrCanvasRef.current || !waUrl) return;
    QRCode.toCanvas(qrCanvasRef.current, waUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }).catch(() => {});
  }, [tool.id, waUrl]);

  const handleReset = () => {
    setPhoneInput('');
    setMessage('');
    setBatchRaw('');
    setStatusInput('');
    notify('WhatsApp tool reset', 'info');
  };

  const applyWrapFormat = (tokenLeft: string, tokenRight = tokenLeft) => {
    const el = formatterRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = message.slice(start, end) || 'text';
    const next = message.slice(0, start) + tokenLeft + selected + tokenRight + message.slice(end);
    setMessage(next);
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  const styledStatus = toUnicodeStyle(statusInput, statusStyle);

  const formattedBatchList = batchRaw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({
      original: line,
      e164: normalizePhone(countryCode, line),
    }));

  const handleDownloadVcard = () => {
    if (!normalizedNumber) {
      notify('Enter a valid phone number first.', 'error');
      return;
    }
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${contactName || 'Contact'}`,
      contactOrg ? `ORG:${contactOrg}` : '',
      `TEL;TYPE=CELL:+${normalizedNumber}`,
      `URL:${waUrl}`,
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\n');
    downloadText(vcf, `${(contactName || 'whatsapp-contact').toLowerCase().replace(/\s+/g, '-')}.vcf`, 'text/vcard');
    notify('Contact .vcf file downloaded!', 'success');
  };

  return (
    <ToolShell tool={tool} onReset={handleReset}>
      {/* Honest Authorization Notice */}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-300">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <p>
          All WhatsApp utilities open official <span className="font-mono font-semibold">wa.me</span> links with your
          explicit authorization inside WhatsApp App or WhatsApp Web. Messages are never sent automatically without your
          confirmation.
        </p>
      </div>

      {/* Number Formatter */}
      {tool.id === 'wa-number-format' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className={labelCls}>Default Country Code (applied to local 03xx numbers)</label>
              <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className={inputCls}>
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Paste Messy Phone Numbers (One per line)</label>
              <textarea
                rows={7}
                value={batchRaw}
                onChange={(e) => setBatchRaw(e.target.value)}
                placeholder="0300-1234567&#10;(0321) 987 6543"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className={labelCls}>Formatted International Numbers</span>
              <button
                type="button"
                onClick={async () => {
                  const text = formattedBatchList.map((i) => `+${i.e164}`).join('\n');
                  const ok = await copyToClipboard(text);
                  notify(ok ? 'Copied all formatted numbers!' : 'Copy failed', ok ? 'success' : 'error');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy All
              </button>
            </div>

            <div className="max-h-[300px] divide-y divide-slate-200 overflow-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {formattedBatchList.length === 0 ? (
                <p className="p-4 text-sm text-slate-400">Enter phone numbers on the left to format.</p>
              ) : (
                formattedBatchList.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <div>
                      <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">+{item.e164}</p>
                      <p className="text-xs text-slate-400">from: {item.original}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await copyToClipboard(`+${item.e164}`);
                          notify(`Copied +${item.e164}`, 'success');
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Copy
                      </button>
                      <a
                        href={`https://wa.me/${item.e164}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Chat
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Text Generator */}
      {tool.id === 'wa-status-text' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Your Status Message</label>
                <span className={`font-mono text-xs ${statusInput.length > 700 ? 'text-red-600' : 'text-slate-500'}`}>
                  {statusInput.length} / 700 chars
                </span>
              </div>
              <textarea
                rows={4}
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Unicode Font Style</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['bold', 'italic', 'mono', 'script'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusStyle(s)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${
                      statusStyle === s
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 to-blue-900 p-6 text-white dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-blue-200">Status Card Preview</p>
              <p className="mt-4 text-lg leading-relaxed break-words">{styledStatus || 'Preview appears here...'}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(styledStatus);
                notify(ok ? 'Styled status text copied!' : 'Copy failed', ok ? 'success' : 'error');
              }}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              <Copy className="h-4 w-4" />
              Copy Styled Status Text
            </button>
          </div>
        </div>
      )}

      {/* Direct Chat / Link / Prefill / Contact Link / QR / Formatter */}
      {!['wa-number-format', 'wa-status-text'].includes(tool.id) && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {tool.id === 'wa-contact-link' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Contact Name</label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Business / Organization</label>
                  <input
                    type="text"
                    value={contactOrg}
                    onChange={(e) => setContactOrg(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Country Code</label>
                <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className={inputCls}>
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Phone Number (without +)</label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="3000000000"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            {tool.id === 'wa-prefill' && (
              <div>
                <label className={labelCls}>Quick Message Templates</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Business Inquiry', text: 'Hello! I would like more information about your services.' },
                    { label: 'Order Support', text: 'Hi, I need assistance with my recent order #.' },
                    { label: 'Appointment', text: 'Hello, I would like to schedule a quick call.' },
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setMessage(tpl.text)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Pre-filled Message {tool.id === 'wa-formatter' && '(Select text & click format buttons)'}
                </label>
                {tool.id === 'wa-formatter' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('*')}
                      title="Bold"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('_')}
                      title="Italic"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('~')}
                      title="Strikethrough"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Strikethrough className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('```')}
                      title="Monospace"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Code className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('> ', '')}
                      title="Quote"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Quote className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormat('- ', '')}
                      title="Bullet"
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <textarea
                ref={formatterRef}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type your message..."
                className={inputCls}
              />
            </div>

            {waUrl && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs font-semibold text-slate-500">Generated Click-to-Chat URL</p>
                <p className="break-all font-mono text-xs text-slate-900 dark:text-slate-100">{waUrl}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(waUrl);
                      notify(ok ? 'WhatsApp link copied!' : 'Copy failed', ok ? 'success' : 'error');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </button>
                  {tool.id === 'wa-link' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const html = `<a href="${waUrl}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>`;
                        await copyToClipboard(html);
                        notify('HTML link snippet copied!', 'success');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                    >
                      Copy HTML Snippet
                    </button>
                  )}
                  {tool.id === 'wa-contact-link' && (
                    <button
                      type="button"
                      onClick={handleDownloadVcard}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Contact (.vcf)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Preview / QR / Launch */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-5">
            {tool.id === 'wa-qr' ? (
              <div className="flex flex-col items-center space-y-4">
                <p className="text-xs font-semibold text-slate-500">WhatsApp QR Preview</p>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <canvas ref={qrCanvasRef} />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!qrCanvasRef.current) return;
                    downloadDataUrl(qrCanvasRef.current.toDataURL('image/png'), `whatsapp-qr-${normalizedNumber}.png`);
                    notify('WhatsApp QR downloaded!', 'success');
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Download WhatsApp QR (PNG)
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs font-semibold text-slate-500">Live Chat Bubble Preview</p>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-slate-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-slate-100">
                  <p className="mb-1 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                    To: {normalizedNumber ? `+${normalizedNumber}` : 'Enter phone number'}
                  </p>
                  <div
                    className="leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: message.trim() ? renderWaFormattedPreview(message) : '<em>No pre-filled message</em>',
                    }}
                  />
                </div>
                {tool.id === 'wa-formatter' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await copyToClipboard(message);
                      notify('Formatted WhatsApp text copied!', 'success');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Formatted Text
                  </button>
                )}
              </div>
            )}

            <a
              href={waUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!waUrl) {
                  e.preventDefault();
                  notify('Enter a valid phone number first.', 'error');
                }
              }}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <ExternalLink className="h-4 w-4" />
              Open in Official WhatsApp
            </a>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
