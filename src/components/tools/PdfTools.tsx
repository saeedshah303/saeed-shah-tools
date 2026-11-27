import React, { useState, useEffect, useRef } from 'react';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import {
  Download,
  ArrowUp,
  ArrowDown,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
} from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { DropZone } from '../common/DropZone';
import { useApp } from '../../context/AppContext';
import {
  downloadBlob,
  downloadDataUrl,
  formatBytes,
  parsePageRanges,
  readFileAsArrayBuffer,
} from '../../utils/fileHelpers';
import { pdfjsLib } from '../../utils/pdfJsSetup';

interface PdfItem {
  file: File;
  buffer: ArrayBuffer;
  pageCount: number;
}

export function PdfTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();
  const [pdfFiles, setPdfFiles] = useState<PdfItem[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [progressLabel, setProgressLabel] = useState('');

  // Split & Extract
  const [rangeInput, setRangeInput] = useState('1-2');
  const [splitMode, setSplitMode] = useState<'all' | 'range'>('all');

  // Compress
  const [compressMode, setCompressMode] = useState<'structural' | 'visual'>('visual');
  const [compressQuality, setCompressQuality] = useState(0.65);
  const [compressScale, setCompressScale] = useState(1.25);
  const [compressResult, setCompressResult] = useState<{ blob: Blob; originalSize: number } | null>(null);

  // Rotate
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [rotatePagesSpec, setRotatePagesSpec] = useState('');

  // Page numbers
  const [numPosition, setNumPosition] = useState<'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right'>('bottom-center');
  const [numFormat, setNumFormat] = useState<'page-of' | 'simple' | 'slash'>('page-of');
  const [numFontSize, setNumFontSize] = useState(11);

  // Watermark
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.25);
  const [wmSize, setWmSize] = useState(46);
  const [wmAngle, setWmAngle] = useState(45);
  const [wmColorHex, setWmColorHex] = useState('#1D4ED8');

  // PDF to JPG
  const [jpgScale, setJpgScale] = useState(1.5);
  const [renderedJpgs, setRenderedJpgs] = useState<{ page: number; dataUrl: string }[]>([]);

  // Viewer
  const [viewerPage, setViewerPage] = useState(1);
  const [viewerZoom, setViewerZoom] = useState(1.2);
  const viewerCanvasRef = useRef<HTMLCanvasElement>(null);

  const primaryPdf = pdfFiles[0] || null;

  const handleReset = () => {
    setPdfFiles([]);
    setProgress(null);
    setCompressResult(null);
    setRenderedJpgs([]);
    setViewerPage(1);
    notify('PDF workspace cleared', 'info');
  };

  const handleFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (valid.length === 0) {
      notify('Please upload valid PDF files.', 'error');
      return;
    }

    try {
      const items: PdfItem[] = [];
      for (const f of valid) {
        const buffer = await readFileAsArrayBuffer(f);
        const doc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
        items.push({ file: f, buffer, pageCount: doc.getPageCount() });
      }
      if (tool.id === 'pdf-merge') {
        setPdfFiles((prev) => [...prev, ...items]);
      } else {
        setPdfFiles([items[0]]);
        setCompressResult(null);
        setRenderedJpgs([]);
        setViewerPage(1);
        setRangeInput(`1-${Math.min(2, items[0].pageCount)}`);
      }
      notify(`Loaded ${items.length} PDF file(s)`, 'success');
    } catch {
      notify('Unable to read PDF. Ensure the file is not corrupted or password-locked.', 'error');
    }
  };

  // PDF Viewer Effect
  useEffect(() => {
    if (tool.id !== 'pdf-viewer' || !primaryPdf || !viewerCanvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({ data: primaryPdf.buffer.slice(0) });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(Math.min(Math.max(1, viewerPage), pdf.numPages));
        if (cancelled || !viewerCanvasRef.current) return;

        const viewport = page.getViewport({ scale: viewerZoom });
        const canvas = viewerCanvasRef.current;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      } catch {
        if (!cancelled) notify('Could not render PDF page.', 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool.id, primaryPdf, viewerPage, viewerZoom, notify]);

  const handleMerge = async () => {
    if (pdfFiles.length < 2) {
      notify('Add at least 2 PDF files to merge.', 'error');
      return;
    }
    try {
      setProgressLabel('Merging PDF documents...');
      setProgress(15);
      const merged = await PDFDocument.create();
      for (let i = 0; i < pdfFiles.length; i++) {
        const src = await PDFDocument.load(pdfFiles[i].buffer.slice(0));
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
        setProgress(15 + ((i + 1) / pdfFiles.length) * 80);
      }
      const bytes = await merged.save();
      downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), 'merged-saeed-shah.pdf');
      setProgress(100);
      notify('Merged PDF downloaded!', 'success');
      setTimeout(() => setProgress(null), 800);
    } catch {
      setProgress(null);
      notify('Merge failed. Check if any PDF is encrypted.', 'error');
    }
  };

  const handleSplit = async () => {
    if (!primaryPdf) return;
    try {
      setProgressLabel('Splitting PDF pages...');
      setProgress(10);
      const src = await PDFDocument.load(primaryPdf.buffer.slice(0));
      const total = src.getPageCount();

      if (splitMode === 'range') {
        const pages = parsePageRanges(rangeInput, total);
        if (pages.length === 0) {
          setProgress(null);
          notify('Enter valid page numbers/ranges (e.g. 1-3, 5).', 'error');
          return;
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(
          src,
          pages.map((p) => p - 1)
        );
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), `split-${rangeInput.replace(/\s+/g, '')}.pdf`);
        setProgress(100);
        notify(`Split ${pages.length} page(s) into new PDF!`, 'success');
        setTimeout(() => setProgress(null), 800);
        return;
      }

      const zip = new JSZip();
      for (let i = 0; i < total; i++) {
        const single = await PDFDocument.create();
        const [copied] = await single.copyPages(src, [i]);
        single.addPage(copied);
        const bytes = await single.save();
        zip.file(`page-${String(i + 1).padStart(3, '0')}.pdf`, bytes);
        setProgress(10 + ((i + 1) / total) * 80);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${primaryPdf.file.name.replace(/\.pdf$/i, '')}-split-pages.zip`);
      setProgress(100);
      notify(`Split all ${total} pages into a ZIP archive!`, 'success');
      setTimeout(() => setProgress(null), 800);
    } catch {
      setProgress(null);
      notify('Failed to split PDF.', 'error');
    }
  };

  const handleCompress = async () => {
    if (!primaryPdf) return;
    try {
      setProgressLabel(compressMode === 'structural' ? 'Optimizing PDF structure...' : 'Re-encoding PDF pages...');
      setProgress(10);

      if (compressMode === 'structural') {
        const doc = await PDFDocument.load(primaryPdf.buffer.slice(0));
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setProducer('Saeed Shah Tools');
        doc.setCreator('Saeed Shah Tools');
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
        setCompressResult({ blob, originalSize: primaryPdf.file.size });
        setProgress(100);
        notify('Structural optimization complete!', 'success');
        setTimeout(() => setProgress(null), 800);
        return;
      }

      const loadingTask = pdfjsLib.getDocument({ data: primaryPdf.buffer.slice(0) });
      const pdf = await loadingTask.promise;
      const newPdf = await PDFDocument.create();

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: compressScale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const dataUrl = canvas.toDataURL('image/jpeg', compressQuality);
        const res = await fetch(dataUrl);
        const jpgBytes = await res.arrayBuffer();
        const embedded = await newPdf.embedJpg(jpgBytes);
        const origViewport = page.getViewport({ scale: 1 });
        const outPage = newPdf.addPage([origViewport.width, origViewport.height]);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height,
        });
        setProgress(10 + (p / pdf.numPages) * 85);
      }

      const bytes = await newPdf.save({ useObjectStreams: true });
      const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
      setCompressResult({ blob, originalSize: primaryPdf.file.size });
      setProgress(100);
      notify('PDF compressed successfully!', 'success');
      setTimeout(() => setProgress(null), 800);
    } catch {
      setProgress(null);
      notify('Failed to compress PDF.', 'error');
    }
  };

  const handlePdfToJpg = async () => {
    if (!primaryPdf) return;
    try {
      setProgressLabel('Rendering PDF pages to JPG...');
      setProgress(10);
      const loadingTask = pdfjsLib.getDocument({ data: primaryPdf.buffer.slice(0) });
      const pdf = await loadingTask.promise;
      const results: { page: number; dataUrl: string }[] = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: jpgScale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        results.push({ page: p, dataUrl: canvas.toDataURL('image/jpeg', 0.92) });
        setProgress(10 + (p / pdf.numPages) * 85);
      }

      setRenderedJpgs(results);
      setProgress(100);
      notify(`Converted ${results.length} page(s) to JPG`, 'success');
      setTimeout(() => setProgress(null), 800);
    } catch {
      setProgress(null);
      notify('Failed to render PDF pages.', 'error');
    }
  };

  const handleDownloadAllJpgZip = async () => {
    if (renderedJpgs.length === 0) return;
    const zip = new JSZip();
    for (const item of renderedJpgs) {
      const base64 = item.dataUrl.split(',')[1];
      zip.file(`page-${String(item.page).padStart(3, '0')}.jpg`, base64, { base64: true });
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(blob, 'pdf-pages-jpg.zip');
    notify('All JPG pages downloaded as ZIP', 'success');
  };

  const handleRotate = async () => {
    if (!primaryPdf) return;
    try {
      const doc = await PDFDocument.load(primaryPdf.buffer.slice(0));
      const pages = doc.getPages();
      const targetIndices = rotatePagesSpec.trim()
        ? parsePageRanges(rotatePagesSpec, pages.length).map((n) => n - 1)
        : pages.map((_, i) => i);

      if (targetIndices.length === 0) {
        notify('No matching pages found in range.', 'error');
        return;
      }

      for (const idx of targetIndices) {
        const p = pages[idx];
        const current = p.getRotation().angle;
        p.setRotation(degrees((current + rotateAngle) % 360));
      }

      const bytes = await doc.save();
      downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), 'rotated-saeed-shah.pdf');
      notify(`Rotated ${targetIndices.length} page(s) by ${rotateAngle}°`, 'success');
    } catch {
      notify('Failed to rotate PDF pages.', 'error');
    }
  };

  const handleExtract = async () => {
    if (!primaryPdf) return;
    try {
      const src = await PDFDocument.load(primaryPdf.buffer.slice(0));
      const pages = parsePageRanges(rangeInput, src.getPageCount());
      if (pages.length === 0) {
        notify('Enter valid page numbers/ranges (e.g., 1, 3-5).', 'error');
        return;
      }
      const out = await PDFDocument.create();
      const copied = await out.copyPages(
        src,
        pages.map((p) => p - 1)
      );
      copied.forEach((p) => out.addPage(p));
      const bytes = await out.save();
      downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), 'extracted-pages.pdf');
      notify(`Extracted ${pages.length} page(s)!`, 'success');
    } catch {
      notify('Failed to extract PDF pages.', 'error');
    }
  };

  const handleAddPageNumbers = async () => {
    if (!primaryPdf) return;
    try {
      const doc = await PDFDocument.load(primaryPdf.buffer.slice(0));
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;

      pages.forEach((page, i) => {
        const { width, height } = page.getSize();
        const label =
          numFormat === 'page-of'
            ? `Page ${i + 1} of ${total}`
            : numFormat === 'slash'
              ? `${i + 1} / ${total}`
              : `${i + 1}`;
        const textW = font.widthOfTextAtSize(label, numFontSize);

        let x = (width - textW) / 2;
        let y = 24;
        if (numPosition === 'bottom-right') x = width - textW - 32;
        else if (numPosition === 'bottom-left') x = 32;
        else if (numPosition === 'top-center') y = height - 32;
        else if (numPosition === 'top-right') {
          x = width - textW - 32;
          y = height - 32;
        }

        page.drawText(label, {
          x,
          y,
          size: numFontSize,
          font,
          color: rgb(0.2, 0.25, 0.35),
        });
      });

      const bytes = await doc.save();
      downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), 'numbered-saeed-shah.pdf');
      notify(`Added page numbers to ${total} pages!`, 'success');
    } catch {
      notify('Failed to add page numbers.', 'error');
    }
  };

  const handleAddWatermark = async () => {
    if (!primaryPdf || !wmText.trim()) {
      notify('Enter watermark text first.', 'error');
      return;
    }
    try {
      const doc = await PDFDocument.load(primaryPdf.buffer.slice(0));
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const hex = wmColorHex.replace('#', '');
      const r = parseInt(hex.slice(0, 2), 16) / 255 || 0.1;
      const g = parseInt(hex.slice(2, 4), 16) / 255 || 0.3;
      const b = parseInt(hex.slice(4, 6), 16) / 255 || 0.8;

      const pages = doc.getPages();
      pages.forEach((page) => {
        const { width, height } = page.getSize();
        const textW = font.widthOfTextAtSize(wmText, wmSize);
        page.drawText(wmText, {
          x: Math.max(20, (width - textW * Math.cos((wmAngle * Math.PI) / 180)) / 2),
          y: height / 2,
          size: wmSize,
          font,
          color: rgb(r, g, b),
          opacity: wmOpacity,
          rotate: degrees(wmAngle),
        });
      });

      const bytes = await doc.save();
      downloadBlob(new Blob([bytes.slice()], { type: 'application/pdf' }), 'watermarked-saeed-shah.pdf');
      notify('Watermark added to all PDF pages!', 'success');
    } catch {
      notify('Failed to watermark PDF.', 'error');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

  return (
    <ToolShell tool={tool} onReset={handleReset} progress={progress} progressLabel={progressLabel}>
      {pdfFiles.length === 0 ? (
        <DropZone
          accept="application/pdf,.pdf"
          multiple={tool.id === 'pdf-merge'}
          label={tool.id === 'pdf-merge' ? 'Drop 2 or more PDF files here to merge' : 'Drop a PDF file here or click to browse'}
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-6">
          {/* File Summary */}
          {tool.id === 'pdf-merge' ? (
            <div className="space-y-4">
              <DropZone
                accept="application/pdf,.pdf"
                multiple
                compact
                label="Add more PDF files"
                onFiles={handleFiles}
              />
              <div className="space-y-2">
                {pdfFiles.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 shrink-0 text-blue-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{idx + 1}. {item.file.name}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {item.pageCount} pages · {formatBytes(item.file.size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const arr = [...pdfFiles];
                          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                          setPdfFiles(arr);
                        }}
                        className="rounded border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pdfFiles.length - 1}
                        onClick={() => {
                          const arr = [...pdfFiles];
                          [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                          setPdfFiles(arr);
                        }}
                        className="rounded border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                        aria-label="Remove PDF"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleMerge}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Merge {pdfFiles.length} PDFs & Download
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{primaryPdf.file.name}</p>
                  <p className="font-mono text-xs text-slate-500">
                    {primaryPdf.pageCount} {primaryPdf.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(primaryPdf.file.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Choose Another File
              </button>
            </div>
          )}

          {/* Split PDF */}
          {tool.id === 'pdf-split' && primaryPdf && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSplitMode('all')}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                    splitMode === 'all' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Split Every Page (ZIP Archive)
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('range')}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                    splitMode === 'range' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Split Custom Range
                </button>
              </div>
              {splitMode === 'range' && (
                <div className="max-w-sm">
                  <label className="mb-1 block text-xs font-semibold">
                    Page Ranges (1 – {primaryPdf.pageCount})
                  </label>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder="e.g. 1-3, 5"
                    className={inputCls}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={handleSplit}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                {splitMode === 'all' ? `Split All ${primaryPdf.pageCount} Pages (ZIP)` : 'Split Range & Download PDF'}
              </button>
            </div>
          )}

          {/* Compress PDF */}
          {tool.id === 'pdf-compress' && primaryPdf && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setCompressMode('visual')}
                  className={`rounded-xl border p-4 text-left ${
                    compressMode === 'visual'
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold">Visual Re-encode (Maximum Reduction)</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Re-compresses pages at your chosen JPEG quality & resolution. Best for image-heavy or scanned PDFs.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setCompressMode('structural')}
                  className={`rounded-xl border p-4 text-left ${
                    compressMode === 'structural'
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold">Structure Cleanup (Keep Vector Text)</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Strips redundant metadata and optimizes object streams while keeping selectable text crisp.
                  </p>
                </button>
              </div>

              {compressMode === 'visual' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Image Quality ({Math.round(compressQuality * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.3}
                      max={0.95}
                      step={0.05}
                      value={compressQuality}
                      onChange={(e) => setCompressQuality(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Render Scale ({compressScale}x)
                    </label>
                    <input
                      type="range"
                      min={0.75}
                      max={2}
                      step={0.25}
                      value={compressScale}
                      onChange={(e) => setCompressScale(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCompress}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Compress PDF Locally
              </button>

              {compressResult && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                      Original: <span className="font-mono">{formatBytes(compressResult.originalSize)}</span> →
                      Optimized: <span className="font-mono">{formatBytes(compressResult.blob.size)}</span>
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      {compressResult.blob.size < compressResult.originalSize
                        ? `Saved ${Math.round(((compressResult.originalSize - compressResult.blob.size) / compressResult.originalSize) * 100)}%`
                        : 'PDF was already highly optimized.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(compressResult.blob, 'compressed-saeed-shah.pdf')}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF
                  </button>
                </div>
              )}
            </div>
          )}

          {/* PDF to JPG */}
          {tool.id === 'pdf-to-jpg' && primaryPdf && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Output Resolution Scale</label>
                  <select
                    value={jpgScale}
                    onChange={(e) => setJpgScale(Number(e.target.value))}
                    className={inputCls}
                  >
                    <option value={1}>Standard (1x / 72 DPI)</option>
                    <option value={1.5}>High (1.5x)</option>
                    <option value={2}>Crisp Print (2x)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handlePdfToJpg}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Convert Pages to JPG
                </button>
                {renderedJpgs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllJpgZip}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-800"
                  >
                    <Download className="h-4 w-4" />
                    Download All ({renderedJpgs.length}) as ZIP
                  </button>
                )}
              </div>

              {renderedJpgs.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {renderedJpgs.map((item) => (
                    <div
                      key={item.page}
                      className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <img src={item.dataUrl} alt={`Page ${item.page}`} className="w-full rounded border border-slate-100 dark:border-slate-800" />
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="font-mono text-xs text-slate-500">Page {item.page}</span>
                        <button
                          type="button"
                          onClick={() => downloadDataUrl(item.dataUrl, `page-${item.page}.jpg`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Download className="h-3.5 w-3.5" />
                          JPG
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Rotate PDF */}
          {tool.id === 'pdf-rotate' && primaryPdf && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Rotation Angle</label>
                  <select
                    value={rotateAngle}
                    onChange={(e) => setRotateAngle(Number(e.target.value) as 90 | 180 | 270)}
                    className={inputCls}
                  >
                    <option value={90}>90° Clockwise</option>
                    <option value={180}>180° Upside Down</option>
                    <option value={270}>90° Counter-Clockwise (270°)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Specific Pages (leave empty for all {primaryPdf.pageCount} pages)
                  </label>
                  <input
                    type="text"
                    value={rotatePagesSpec}
                    onChange={(e) => setRotatePagesSpec(e.target.value)}
                    placeholder="e.g. 1, 3-5"
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleRotate}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Rotate & Download PDF
              </button>
            </div>
          )}

          {/* Extract Pages */}
          {tool.id === 'pdf-extract' && primaryPdf && (
            <div className="space-y-4">
              <div className="max-w-md">
                <label className="mb-1 block text-xs font-semibold">
                  Pages to Extract (1 – {primaryPdf.pageCount})
                </label>
                <input
                  type="text"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder="e.g. 1, 3, 5-7"
                  className={inputCls}
                />
              </div>
              <button
                type="button"
                onClick={handleExtract}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Extract Pages & Download PDF
              </button>
            </div>
          )}

          {/* Add Page Numbers */}
          {tool.id === 'pdf-page-numbers' && primaryPdf && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Position</label>
                  <select
                    value={numPosition}
                    onChange={(e) => setNumPosition(e.target.value as typeof numPosition)}
                    className={inputCls}
                  >
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Number Format</label>
                  <select
                    value={numFormat}
                    onChange={(e) => setNumFormat(e.target.value as typeof numFormat)}
                    className={inputCls}
                  >
                    <option value="page-of">Page 1 of N</option>
                    <option value="slash">1 / N</option>
                    <option value="simple">1, 2, 3...</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Font Size ({numFontSize}pt)</label>
                  <input
                    type="range"
                    min={8}
                    max={20}
                    value={numFontSize}
                    onChange={(e) => setNumFontSize(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddPageNumbers}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Add Page Numbers & Download
              </button>
            </div>
          )}

          {/* Add Watermark */}
          {tool.id === 'pdf-watermark' && primaryPdf && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Watermark Text</label>
                  <input
                    type="text"
                    value={wmText}
                    onChange={(e) => setWmText(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Color</label>
                  <input
                    type="color"
                    value={wmColorHex}
                    onChange={(e) => setWmColorHex(e.target.value)}
                    className="h-10 w-full rounded border border-slate-300 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Opacity ({Math.round(wmOpacity * 100)}%)</label>
                  <input
                    type="range"
                    min={0.05}
                    max={0.8}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Font Size ({wmSize}pt)</label>
                  <input
                    type="range"
                    min={18}
                    max={96}
                    value={wmSize}
                    onChange={(e) => setWmSize(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Angle ({wmAngle}°)</label>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={wmAngle}
                    onChange={(e) => setWmAngle(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddWatermark}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Apply Watermark & Download PDF
              </button>
            </div>
          )}

          {/* PDF Viewer */}
          {tool.id === 'pdf-viewer' && primaryPdf && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={viewerPage <= 1}
                    onClick={() => setViewerPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs font-semibold">
                    Page {viewerPage} of {primaryPdf.pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={viewerPage >= primaryPdf.pageCount}
                    onClick={() => setViewerPage((p) => Math.min(primaryPdf.pageCount, p + 1))}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewerZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs font-semibold">{Math.round(viewerZoom * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => setViewerZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900"
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex max-h-[650px] justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4 dark:border-slate-800 dark:bg-slate-950">
                <canvas ref={viewerCanvasRef} className="rounded bg-white shadow" />
              </div>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
