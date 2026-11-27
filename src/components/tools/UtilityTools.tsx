import React, { useState, useEffect, useRef, useMemo } from 'react';
import JsBarcode from 'jsbarcode';
import {
  Copy,
  RefreshCw,
  Play,
  Pause,
  RotateCcw,
  Flag,
  Plus,
  Trash2,
  Download,
  Check,
  Dices,
} from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { useApp } from '../../context/AppContext';
import { copyToClipboard, downloadDataUrl, downloadText } from '../../utils/fileHelpers';

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: 'low' | 'medium' | 'high';
}

interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.5);
    });
  } catch {
    // ignore audio block
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(rgb1: [number, number, number], rgb2: [number, number, number]): number {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function UtilityTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();

  // Password
  const [pwLength, setPwLength] = useState(16);
  const [pwUpper, setPwUpper] = useState(true);
  const [pwLower, setPwLower] = useState(true);
  const [pwNums, setPwNums] = useState(true);
  const [pwSyms, setPwSyms] = useState(true);
  const [pwNoAmbig, setPwNoAmbig] = useState(false);
  const [pwList, setPwList] = useState<string[]>([]);

  const generatePasswords = () => {
    let pool = '';
    if (pwUpper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (pwLower) pool += 'abcdefghijklmnopqrstuvwxyz';
    if (pwNums) pool += '0123456789';
    if (pwSyms) pool += '!@#$%^&*()-_=+[]{};:,.?';
    if (pwNoAmbig) pool = pool.replace(/[Il1O0]/g, '');
    if (!pool) {
      notify('Select at least one character set.', 'error');
      return;
    }

    const out: string[] = [];
    for (let k = 0; k < 5; k++) {
      const arr = new Uint32Array(pwLength);
      crypto.getRandomValues(arr);
      let s = '';
      for (let i = 0; i < pwLength; i++) {
        s += pool[arr[i] % pool.length];
      }
      out.push(s);
    }
    setPwList(out);
  };

  useEffect(() => {
    if (tool.id === 'util-password') generatePasswords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.id, pwLength, pwUpper, pwLower, pwNums, pwSyms, pwNoAmbig]);

  // Random Number
  const [rngMin, setRngMin] = useState(1);
  const [rngMax, setRngMax] = useState(100);
  const [rngCount, setRngCount] = useState(5);
  const [rngUnique, setRngUnique] = useState(true);
  const [rngResults, setRngResults] = useState<number[]>([14, 42, 67, 83, 95]);

  const rollRandom = (min = rngMin, max = rngMax, count = rngCount, unique = rngUnique) => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    const span = hi - lo + 1;
    if (unique && count > span) {
      notify(`Cannot draw ${count} unique numbers from a range of ${span}.`, 'error');
      return;
    }
    const nums: number[] = [];
    const seen = new Set<number>();
    while (nums.length < count) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      const val = lo + (arr[0] % span);
      if (unique) {
        if (!seen.has(val)) {
          seen.add(val);
          nums.push(val);
        }
      } else {
        nums.push(val);
      }
    }
    setRngResults(nums);
  };

  // Stopwatch
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [swLaps, setSwLaps] = useState<{ lap: number; total: number; split: number }[]>([]);
  const swStartRef = useRef<number>(0);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - swMs;
    let rafId = 0;
    const tick = () => {
      setSwMs(performance.now() - swStartRef.current);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swRunning]);

  const formatSw = (ms: number) => {
    const totalCs = Math.floor(ms / 10);
    const cs = totalCs % 100;
    const totalSec = Math.floor(totalCs / 100);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60) % 60;
    const hr = Math.floor(totalSec / 3600);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${hr > 0 ? `${pad(hr)}:` : ''}${pad(min)}:${pad(sec)}.${pad(cs)}`;
  };

  // Countdown Timer
  const [timerH, setTimerH] = useState(0);
  const [timerM, setTimerM] = useState(5);
  const [timerS, setTimerS] = useState(0);
  const [timerRemaining, setTimerRemaining] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playChime();
          notify('Countdown timer finished!', 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, notify]);

  // To-Do List
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    try {
      const s = localStorage.getItem('ss_todos_v1');
      if (s) return JSON.parse(s);
    } catch {
      // ignore
    }
    return [
      { id: '1', text: 'Try Saeed Shah QR Code & PDF Tools', done: false, priority: 'high' },
      { id: '2', text: 'Bookmark favorite daily utilities', done: false, priority: 'medium' },
    ];
  });
  const [newTodo, setNewTodo] = useState('');
  const [todoPriority, setTodoPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [todoFilter, setTodoFilter] = useState<'all' | 'active' | 'done'>('all');

  useEffect(() => {
    try {
      localStorage.setItem('ss_todos_v1', JSON.stringify(todos));
    } catch {
      // ignore
    }
  }, [todos]);

  // Notes
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    try {
      const s = localStorage.getItem('ss_notes_v1');
      if (s) return JSON.parse(s);
    } catch {
      // ignore
    }
    return [
      {
        id: 'n1',
        title: 'Quick Scratchpad',
        body: 'Notes created here save automatically to your browser storage.',
        updatedAt: new Date().toLocaleString(),
      },
    ];
  });
  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id || 'n1');

  useEffect(() => {
    try {
      localStorage.setItem('ss_notes_v1', JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  // Date & Time
  const [now, setNow] = useState(() => new Date());
  const [unixInput, setUnixInput] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (tool.id !== 'util-datetime') return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [tool.id]);

  // File Size
  const [fsValue, setFsValue] = useState(25);
  const [fsUnit, setFsUnit] = useState<'B' | 'KB' | 'MB' | 'GB' | 'TB' | 'KiB' | 'MiB' | 'GiB'>('MB');
  const [netSpeedMbps, setNetSpeedMbps] = useState(50);

  const fsBytes = useMemo(() => {
    const mult: Record<typeof fsUnit, number> = {
      B: 1,
      KB: 1e3,
      MB: 1e6,
      GB: 1e9,
      TB: 1e12,
      KiB: 1024,
      MiB: 1024 ** 2,
      GiB: 1024 ** 3,
    };
    return Math.max(0, fsValue) * mult[fsUnit];
  }, [fsValue, fsUnit]);

  // Color Picker
  const [hexColor, setHexColor] = useState('#2563EB');
  const rgbVal = hexToRgb(hexColor);
  const hslVal = rgbToHsl(...rgbVal);
  const cmykVal = useMemo(() => {
    const [r, g, b] = rgbVal.map((v) => v / 255);
    const k = 1 - Math.max(r, g, b);
    if (k === 1) return [0, 0, 0, 100];
    const c = Math.round(((1 - r - k) / (1 - k)) * 100);
    const m = Math.round(((1 - g - k) / (1 - k)) * 100);
    const y = Math.round(((1 - b - k) / (1 - k)) * 100);
    return [c, m, y, Math.round(k * 100)];
  }, [rgbVal]);

  // Barcode Generator
  const [bcValue, setBcValue] = useState('SAEED-SHAH-2026');
  const [bcFormat, setBcFormat] = useState<'CODE128' | 'EAN13' | 'UPC' | 'CODE39' | 'ITF14'>('CODE128');
  const [bcWidth, setBcWidth] = useState(2);
  const [bcHeight, setBcHeight] = useState(90);
  const [bcLineColor, setBcLineColor] = useState('#0F172A');
  const [bcShowText, setBcShowText] = useState(true);
  const [bcError, setBcError] = useState('');
  const bcSvgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (tool.id !== 'util-barcode' || !bcSvgRef.current) return;
    try {
      JsBarcode(bcSvgRef.current, bcValue || ' ', {
        format: bcFormat,
        width: bcWidth,
        height: bcHeight,
        lineColor: bcLineColor,
        background: '#FFFFFF',
        displayValue: bcShowText,
        margin: 14,
      });
      setBcError('');
    } catch {
      setBcError(`Value "${bcValue}" is not valid for ${bcFormat} format.`);
    }
  }, [tool.id, bcValue, bcFormat, bcWidth, bcHeight, bcLineColor, bcShowText]);

  const downloadBarcodePng = () => {
    if (!bcSvgRef.current || bcError) return;
    const svgData = new XMLSerializer().serializeToString(bcSvgRef.current);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width * 2;
      c.height = img.height * 2;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      downloadDataUrl(c.toDataURL('image/png'), `barcode-${bcFormat.toLowerCase()}.png`);
      notify('Barcode PNG downloaded!', 'success');
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  const handleReset = () => {
    setSwRunning(false);
    setSwMs(0);
    setSwLaps([]);
    setTimerRunning(false);
    setTimerRemaining(timerH * 3600 + timerM * 60 + timerS);
    notify('Utility reset', 'info');
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return (
    <ToolShell tool={tool} onReset={handleReset}>
      {/* 1. Password Generator */}
      {tool.id === 'util-password' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className="flex justify-between text-xs font-semibold">
                <span>Password Length</span>
                <span className="font-mono">{pwLength} characters</span>
              </label>
              <input
                type="range"
                min={8}
                max={64}
                value={pwLength}
                onChange={(e) => setPwLength(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-2.5 text-sm">
              {[
                { label: 'Uppercase Letters (A–Z)', val: pwUpper, set: setPwUpper },
                { label: 'Lowercase Letters (a–z)', val: pwLower, set: setPwLower },
                { label: 'Numbers (0–9)', val: pwNums, set: setPwNums },
                { label: 'Symbols (!@#$%^&*)', val: pwSyms, set: setPwSyms },
                { label: 'Exclude Ambiguous (I, l, 1, O, 0)', val: pwNoAmbig, set: setPwNoAmbig },
              ].map((opt) => (
                <label key={opt.label} className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={opt.val}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={generatePasswords}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" />
              Regenerate 5 Passwords
            </button>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <p className="text-xs font-semibold text-slate-500">
              Cryptographically Random Passwords ({pwLength >= 16 ? 'Very Strong' : pwLength >= 12 ? 'Strong' : 'Moderate'})
            </p>
            <div className="space-y-2.5">
              {pwList.map((pw, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <code className="break-all font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{pw}</code>
                  <button
                    type="button"
                    onClick={async () => {
                      await copyToClipboard(pw);
                      notify('Password copied to clipboard!', 'success');
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Random Number Generator */}
      {tool.id === 'util-random-number' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Minimum</label>
              <input type="number" value={rngMin} onChange={(e) => setRngMin(Number(e.target.value))} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className={labelCls}>Maximum</label>
              <input type="number" value={rngMax} onChange={(e) => setRngMax(Number(e.target.value))} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className={labelCls}>Quantity</label>
              <input type="number" min={1} max={100} value={rngCount} onChange={(e) => setRngCount(Number(e.target.value))} className={`${inputCls} font-mono`} />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 pb-2.5 text-sm">
                <input type="checkbox" checked={rngUnique} onChange={(e) => setRngUnique(e.target.checked)} />
                Unique numbers only
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => rollRandom()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Dices className="h-4 w-4" />
              Generate Numbers
            </button>
            <button
              type="button"
              onClick={() => rollRandom(1, 6, 1, false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Roll 6-Sided Die
            </button>
            <button
              type="button"
              onClick={() => rollRandom(0, 1, 1, false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Coin Flip (0 / 1)
            </button>
          </div>

          <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950/60">
            {rngResults.map((num, idx) => (
              <span
                key={idx}
                className="flex h-14 min-w-[56px] items-center justify-center rounded-xl border border-blue-200 bg-white px-4 font-mono text-xl font-bold text-blue-700 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-400"
              >
                {num}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 3. Stopwatch */}
      {tool.id === 'util-stopwatch' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-slate-950 px-6 py-10 text-center text-white dark:border-slate-800">
            <p className="font-mono text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">{formatSw(swMs)}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className={`inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white ${
                  swRunning ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {swRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {swRunning ? 'Pause' : swMs > 0 ? 'Resume' : 'Start'}
              </button>
              <button
                type="button"
                disabled={!swRunning && swMs === 0}
                onClick={() => {
                  const prevTotal = swLaps[0]?.total || 0;
                  setSwLaps((prev) => [{ lap: prev.length + 1, total: swMs, split: swMs - prevTotal }, ...prev]);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Flag className="h-4 w-4" />
                Lap
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                  setSwLaps([]);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-900"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>
          </div>

          {swLaps.length > 0 && (
            <div className="max-h-[260px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full font-mono text-sm tabular-nums">
                <thead className="bg-slate-100 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2 text-left">Lap</th>
                    <th className="px-4 py-2 text-right">Split Time</th>
                    <th className="px-4 py-2 text-right">Total Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {swLaps.map((l) => (
                    <tr key={l.lap}>
                      <td className="px-4 py-2">#{l.lap}</td>
                      <td className="px-4 py-2 text-right text-blue-600 dark:text-blue-400">+{formatSw(l.split)}</td>
                      <td className="px-4 py-2 text-right font-semibold">{formatSw(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 4. Countdown Timer */}
      {tool.id === 'util-timer' && (() => {
        const hh = Math.floor(timerRemaining / 3600);
        const mm = Math.floor((timerRemaining % 3600) / 60);
        const ss = timerRemaining % 60;
        const pad = (n: number) => String(n).padStart(2, '0');

        const setPreset = (minutes: number) => {
          setTimerRunning(false);
          setTimerH(Math.floor(minutes / 60));
          setTimerM(minutes % 60);
          setTimerS(0);
          setTimerRemaining(minutes * 60);
        };

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {[1, 5, 10, 15, 25, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPreset(m)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  {m} min
                </button>
              ))}
            </div>

            <div className="grid max-w-md grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Hours</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  disabled={timerRunning}
                  value={timerH}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value));
                    setTimerH(v);
                    setTimerRemaining(v * 3600 + timerM * 60 + timerS);
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Minutes</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  disabled={timerRunning}
                  value={timerM}
                  onChange={(e) => {
                    const v = Math.min(59, Math.max(0, Number(e.target.value)));
                    setTimerM(v);
                    setTimerRemaining(timerH * 3600 + v * 60 + timerS);
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Seconds</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  disabled={timerRunning}
                  value={timerS}
                  onChange={(e) => {
                    const v = Math.min(59, Math.max(0, Number(e.target.value)));
                    setTimerS(v);
                    setTimerRemaining(timerH * 3600 + timerM * 60 + v);
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-950 px-6 py-10 text-center text-white dark:border-slate-800">
              <p className="font-mono text-5xl font-bold tabular-nums sm:text-6xl">
                {pad(hh)}:{pad(mm)}:{pad(ss)}
              </p>
              <div className="mt-8 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (timerRemaining <= 0) return;
                    setTimerRunning((r) => !r);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {timerRunning ? 'Pause' : 'Start Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerRemaining(timerH * 3600 + timerM * 60 + timerS);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-900"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. To-Do List */}
      {tool.id === 'util-todo' && (() => {
        const filtered = todos.filter((t) =>
          todoFilter === 'active' ? !t.done : todoFilter === 'done' ? t.done : true
        );

        return (
          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTodo.trim()) return;
                setTodos((prev) => [
                  { id: String(Date.now()), text: newTodo.trim(), done: false, priority: todoPriority },
                  ...prev,
                ]);
                setNewTodo('');
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                placeholder="Add a new task..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <select
                value={todoPriority}
                onChange={(e) => setTodoPriority(e.target.value as TodoItem['priority'])}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Task
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {(['all', 'active', 'done'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTodoFilter(f)}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold capitalize ${
                      todoFilter === f ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTodos((prev) => prev.filter((t) => !t.done))}
                className="text-xs font-semibold text-slate-500 hover:text-red-600"
              >
                Clear Completed
              </button>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {filtered.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-400">No tasks in this view.</p>
              ) : (
                filtered.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <label className="flex flex-1 cursor-pointer items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setTodos((prev) => prev.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)))
                        }
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          item.done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                        aria-label="Toggle complete"
                      >
                        {item.done && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <span className={`text-sm ${item.done ? 'line-through text-slate-400' : ''}`}>{item.text}</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-medium capitalize ${
                          item.priority === 'high'
                            ? 'text-red-600 dark:text-red-400'
                            : item.priority === 'medium'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {item.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTodos((prev) => prev.filter((t) => t.id !== item.id))}
                        aria-label="Delete task"
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })()}

      {/* 6. Notes Tool */}
      {tool.id === 'util-notes' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <button
              type="button"
              onClick={() => {
                const n: NoteItem = {
                  id: String(Date.now()),
                  title: `Untitled Note ${notes.length + 1}`,
                  body: '',
                  updatedAt: new Date().toLocaleString(),
                };
                setNotes((prev) => [n, ...prev]);
                setActiveNoteId(n.id);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              New Note
            </button>

            <div className="max-h-[340px] space-y-1.5 overflow-auto">
              {notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => setActiveNoteId(n.id)}
                  className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                    activeNote?.id === n.id
                      ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{n.title || 'Untitled'}</p>
                    {notes.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = notes.filter((item) => item.id !== n.id);
                          setNotes(next);
                          if (activeNote?.id === n.id && next[0]) setActiveNoteId(next[0].id);
                        }}
                        className="text-slate-400 hover:text-red-600"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">{n.body || 'Empty note'}</p>
                </div>
              ))}
            </div>
          </div>

          {activeNote && (
            <div className="space-y-3 lg:col-span-8">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) =>
                  setNotes((prev) =>
                    prev.map((n) =>
                      n.id === activeNote.id
                        ? { ...n, title: e.target.value, updatedAt: new Date().toLocaleString() }
                        : n
                    )
                  )
                }
                placeholder="Note title..."
                className={`${inputCls} font-semibold`}
              />
              <textarea
                rows={10}
                value={activeNote.body}
                onChange={(e) =>
                  setNotes((prev) =>
                    prev.map((n) =>
                      n.id === activeNote.id
                        ? { ...n, body: e.target.value, updatedAt: new Date().toLocaleString() }
                        : n
                    )
                  )
                }
                placeholder="Write your note here..."
                className={inputCls}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">Auto-saved · {activeNote.updatedAt}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await copyToClipboard(`${activeNote.title}\n\n${activeNote.body}`);
                      notify('Note copied!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadText(`${activeNote.title}\n\n${activeNote.body}`, `${activeNote.title || 'note'}.txt`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export .TXT
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Date and Time Tool */}
      {tool.id === 'util-datetime' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-blue-600 bg-gradient-to-r from-slate-900 to-blue-700 p-6 text-white">
            <p className="text-xs font-medium text-blue-200">Your Local System Time</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums sm:text-4xl">{now.toLocaleTimeString()}</p>
            <p className="mt-1 text-sm text-blue-100">
              {now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { city: 'Islamabad / Karachi (PKT)', tz: 'Asia/Karachi' },
              { city: 'UTC / GMT', tz: 'UTC' },
              { city: 'Dubai (GST)', tz: 'Asia/Dubai' },
              { city: 'London (GMT/BST)', tz: 'Europe/London' },
              { city: 'New York (EST/EDT)', tz: 'America/New_York' },
              { city: 'Tokyo (JST)', tz: 'Asia/Tokyo' },
            ].map((z) => (
              <div key={z.tz} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500">{z.city}</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {now.toLocaleTimeString('en-US', { timeZone: z.tz })}
                </p>
                <p className="text-xs text-slate-400">
                  {now.toLocaleDateString('en-US', { timeZone: z.tz, month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="mb-3 text-sm font-semibold">Unix Epoch Timestamp Converter</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Unix Timestamp (Seconds)</label>
                <input
                  type="number"
                  value={unixInput}
                  onChange={(e) => setUnixInput(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="flex flex-col justify-center rounded-lg bg-slate-50 px-4 py-2.5 dark:bg-slate-950/60">
                <p className="text-xs text-slate-500">Converted UTC / ISO Date</p>
                <p className="font-mono text-sm font-semibold">{new Date(unixInput * 1000).toUTCString()}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. File Size Calculator */}
      {tool.id === 'util-filesize' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Size Value</label>
              <input
                type="number"
                min={0}
                value={fsValue}
                onChange={(e) => setFsValue(Number(e.target.value))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Unit</label>
              <select
                value={fsUnit}
                onChange={(e) => setFsUnit(e.target.value as typeof fsUnit)}
                className={inputCls}
              >
                {(['B', 'KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB'] as const).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Internet Speed (Mbps)</label>
              <input
                type="number"
                min={1}
                value={netSpeedMbps}
                onChange={(e) => setNetSpeedMbps(Math.max(1, Number(e.target.value)))}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Bytes', val: fsBytes.toLocaleString() },
              { label: 'Kilobytes (KB / 10³)', val: (fsBytes / 1e3).toLocaleString(undefined, { maximumFractionDigits: 4 }) },
              { label: 'Megabytes (MB / 10⁶)', val: (fsBytes / 1e6).toLocaleString(undefined, { maximumFractionDigits: 4 }) },
              { label: 'Gigabytes (GB / 10⁹)', val: (fsBytes / 1e9).toLocaleString(undefined, { maximumFractionDigits: 6 }) },
              { label: 'Kibibytes (KiB / 2¹⁰)', val: (fsBytes / 1024).toLocaleString(undefined, { maximumFractionDigits: 4 }) },
              { label: 'Mebibytes (MiB / 2²⁰)', val: (fsBytes / 1024 ** 2).toLocaleString(undefined, { maximumFractionDigits: 4 }) },
              { label: 'Gibibytes (GiB / 2³⁰)', val: (fsBytes / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 6 }) },
              {
                label: `Transfer Time @ ${netSpeedMbps} Mbps`,
                val: `${((fsBytes * 8) / (netSpeedMbps * 1e6)).toFixed(2)} sec`,
              },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="mt-1 font-mono text-base font-bold tabular-nums">{item.val}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. Color Picker */}
      {tool.id === 'util-color' && (() => {
        const whiteRatio = contrastRatio(rgbVal, [255, 255, 255]);
        const blackRatio = contrastRatio(rgbVal, [0, 0, 0]);
        const formats = [
          { label: 'HEX', val: hexColor.toUpperCase() },
          { label: 'RGB', val: `rgb(${rgbVal.join(', ')})` },
          { label: 'HSL', val: `hsl(${hslVal[0]}, ${hslVal[1]}%, ${hslVal[2]}%)` },
          { label: 'CMYK', val: `cmyk(${cmykVal.join('%, ')}%)` },
        ];

        return (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div
                className="h-36 w-full rounded-xl border border-slate-200 dark:border-slate-700"
                style={{ backgroundColor: hexColor }}
              />
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={hexColor}
                  onChange={(e) => setHexColor(e.target.value)}
                  className="h-11 w-16 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-1 dark:border-slate-700"
                />
                <input
                  type="text"
                  value={hexColor}
                  onChange={(e) => setHexColor(e.target.value)}
                  className={`${inputCls} font-mono uppercase`}
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-2">
                {formats.map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"
                  >
                    <div>
                      <p className="text-xs text-slate-500">{f.label}</p>
                      <p className="font-mono text-sm font-semibold">{f.val}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyToClipboard(f.val);
                        notify(`Copied ${f.label} value`, 'success');
                      }}
                      className="rounded border border-slate-200 p-1.5 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      aria-label={`Copy ${f.label}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="mb-3 text-xs font-semibold text-slate-500">WCAG 2.1 Text Contrast Check</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg p-3 text-white" style={{ backgroundColor: hexColor }}>
                    <p className="text-sm font-bold">White Text Sample</p>
                    <p className="font-mono text-xs">
                      Ratio {whiteRatio.toFixed(2)}:1 · {whiteRatio >= 4.5 ? 'AA Pass' : 'AA Fail'}
                    </p>
                  </div>
                  <div className="rounded-lg p-3 text-black" style={{ backgroundColor: hexColor }}>
                    <p className="text-sm font-bold">Black Text Sample</p>
                    <p className="font-mono text-xs">
                      Ratio {blackRatio.toFixed(2)}:1 · {blackRatio >= 4.5 ? 'AA Pass' : 'AA Fail'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 10. Barcode Generator */}
      {tool.id === 'util-barcode' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className={labelCls}>Barcode Standard</label>
              <select
                value={bcFormat}
                onChange={(e) => {
                  const fmt = e.target.value as typeof bcFormat;
                  setBcFormat(fmt);
                  if (fmt === 'EAN13') setBcValue('5901234123457');
                  else if (fmt === 'UPC') setBcValue('123456789012');
                  else if (fmt === 'ITF14') setBcValue('12345678901231');
                  else setBcValue('SAEED-SHAH-2026');
                }}
                className={inputCls}
              >
                <option value="CODE128">CODE 128 (Alphanumeric)</option>
                <option value="CODE39">CODE 39 (Uppercase & Digits)</option>
                <option value="EAN13">EAN-13 (13 Digits)</option>
                <option value="UPC">UPC-A (12 Digits)</option>
                <option value="ITF14">ITF-14 (14 Digits)</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Barcode Value</label>
              <input
                type="text"
                value={bcValue}
                onChange={(e) => setBcValue(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Bar Width ({bcWidth}px)</label>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.5}
                  value={bcWidth}
                  onChange={(e) => setBcWidth(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className={labelCls}>Height ({bcHeight}px)</label>
                <input
                  type="range"
                  min={40}
                  max={160}
                  value={bcHeight}
                  onChange={(e) => setBcHeight(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bcLineColor}
                  onChange={(e) => setBcLineColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700"
                />
                <span className="text-xs font-semibold">Bar Color</span>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={bcShowText}
                  onChange={(e) => setBcShowText(e.target.checked)}
                />
                Show Text Label
              </label>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950/60 lg:col-span-7">
            <div className="flex min-h-[200px] w-full items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-white p-4">
              <svg ref={bcSvgRef} className={bcError ? 'hidden' : 'max-w-full'} />
              {bcError && <p className="text-sm text-amber-700">{bcError}</p>}
            </div>

            <div className="mt-6 flex w-full gap-3">
              <button
                type="button"
                disabled={Boolean(bcError)}
                onClick={downloadBarcodePng}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </button>
              <button
                type="button"
                disabled={Boolean(bcError)}
                onClick={() => {
                  if (!bcSvgRef.current) return;
                  const svgStr = new XMLSerializer().serializeToString(bcSvgRef.current);
                  downloadText(svgStr, `barcode-${bcFormat.toLowerCase()}.svg`, 'image/svg+xml;charset=utf-8');
                  notify('Barcode SVG downloaded!', 'success');
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <Download className="h-4 w-4" />
                Download SVG
              </button>
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
