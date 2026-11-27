import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Download,
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  Eye,
  Pipette,
} from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { DropZone } from '../common/DropZone';
import { useApp } from '../../context/AppContext';
import {
  downloadBlob,
  downloadDataUrl,
  formatBytes,
  loadImageElement,
  readFileAsDataURL,
} from '../../utils/fileHelpers';

interface LoadedImage {
  file: File;
  src: string;
  width: number;
  height: number;
}

export function ImageTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [batchImages, setBatchImages] = useState<LoadedImage[]>([]);
  const [progress, setProgress] = useState<number | null>(null);

  // Compress / Convert state
  const [quality, setQuality] = useState(0.8);
  const [targetFormat, setTargetFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [bgFillColor, setBgFillColor] = useState('#FFFFFF');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputPreview, setOutputPreview] = useState<string>('');

  // Resize state
  const [resizeW, setResizeW] = useState(800);
  const [resizeH, setResizeH] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);

  // Crop state (normalized 0..100%)
  const [cropX, setCropX] = useState(10);
  const [cropY, setCropY] = useState(10);
  const [cropW, setCropW] = useState(80);
  const [cropH, setCropH] = useState(80);
  const [cropAspect, setCropAspect] = useState<'free' | '1:1' | '4:3' | '16:9' | '3:4'>('free');

  // Rotate & Flip state
  const [angle, setAngle] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Watermark state
  const [wmType, setWmType] = useState<'text' | 'logo'>('text');
  const [wmText, setWmText] = useState('© Saeed Shah Tools');
  const [wmColor, setWmColor] = useState('#FFFFFF');
  const [wmOpacity, setWmOpacity] = useState(0.7);
  const [wmFontSize, setWmFontSize] = useState(36);
  const [wmRotation, setWmRotation] = useState(-15);
  const [wmPos, setWmPos] = useState<'center' | 'br' | 'bl' | 'tr' | 'tl' | 'tile'>('br');
  const [wmLogoSrc, setWmLogoSrc] = useState('');

  // Enhance state
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(105);
  const [saturation, setSaturation] = useState(105);
  const [sharpen, setSharpen] = useState(25);
  const [showBefore, setShowBefore] = useState(false);

  // Background remover state
  const [keyColor, setKeyColor] = useState<[number, number, number]>([255, 255, 255]);
  const [tolerance, setTolerance] = useState(38);
  const [softness, setSoftness] = useState(14);
  const [bgMode, setBgMode] = useState<'flood' | 'global'>('flood');
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);

  // PDF export state
  const [pdfPageSize, setPdfPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [pdfMargin, setPdfMargin] = useState(24);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (tool.id === 'img-jpg-png') setTargetFormat('image/png');
    else if (tool.id === 'img-png-jpg') setTargetFormat('image/jpeg');
    else if (tool.id === 'img-webp') setTargetFormat('image/webp');
    else setTargetFormat('image/jpeg');
  }, [tool.id]);

  const handleReset = () => {
    setImage(null);
    setBatchImages([]);
    setOutputBlob(null);
    setOutputPreview('');
    setAngle(0);
    setFlipH(false);
    setFlipV(false);
    setBrightness(100);
    setContrast(105);
    setSaturation(105);
    setSharpen(25);
    setShowBefore(false);
    setProgress(null);
    notify('Image workspace cleared', 'info');
  };

  const handleFilesLoaded = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      notify('Please select valid image files (JPG, PNG, WebP).', 'error');
      return;
    }

    const isMultiMode = tool.id === 'img-to-pdf' || tool.id === 'jpg-to-pdf' || tool.id === 'png-to-pdf';
    if (isMultiMode) {
      const loaded: LoadedImage[] = [];
      for (const f of valid) {
        const src = await readFileAsDataURL(f);
        const el = await loadImageElement(src);
        loaded.push({ file: f, src, width: el.width, height: el.height });
      }
      setBatchImages((prev) => [...prev, ...loaded]);
      notify(`Added ${loaded.length} image(s)`, 'success');
      return;
    }

    const f = valid[0];
    const src = await readFileAsDataURL(f);
    const el = await loadImageElement(src);
    setImage({ file: f, src, width: el.width, height: el.height });
    setResizeW(el.width);
    setResizeH(el.height);
    setCropX(10);
    setCropY(10);
    setCropW(80);
    setCropH(80);

    // Sample top-left pixel as default background key color
    try {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(el, 0, 0, 1, 1);
        const px = ctx.getImageData(0, 0, 1, 1).data;
        setKeyColor([px[0], px[1], px[2]]);
      }
    } catch {
      // keep white
    }

    notify(`Loaded ${f.name} (${el.width}×${el.height})`, 'success');
  };

  // Compress & Format Conversion Effect
  useEffect(() => {
    if (!image) return;
    if (!['img-compress', 'img-jpg-png', 'img-png-jpg', 'img-webp'].includes(tool.id)) return;

    let cancelled = false;
    (async () => {
      const el = await loadImageElement(image.src);
      const canvas = document.createElement('canvas');
      canvas.width = el.width;
      canvas.height = el.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (targetFormat === 'image/jpeg') {
        ctx.fillStyle = bgFillColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(el, 0, 0);

      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          setOutputBlob(blob);
          const reader = new FileReader();
          reader.onload = () => {
            if (!cancelled) setOutputPreview(String(reader.result));
          };
          reader.readAsDataURL(blob);
        },
        targetFormat,
        targetFormat === 'image/png' ? undefined : quality
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [image, quality, targetFormat, bgFillColor, tool.id]);

  // Rotate/Flip & Watermark & Enhance Canvas Render
  const renderCanvasTool = useCallback(async () => {
    if (!image || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const el = await loadImageElement(image.src);

    if (tool.id === 'img-rotate-flip') {
      const rad = (angle * Math.PI) / 180;
      const sin = Math.abs(Math.sin(rad));
      const cos = Math.abs(Math.cos(rad));
      const newW = Math.round(el.width * cos + el.height * sin);
      const newH = Math.round(el.width * sin + el.height * cos);
      canvas.width = newW;
      canvas.height = newH;
      ctx.save();
      ctx.translate(newW / 2, newH / 2);
      ctx.rotate(rad);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(el, -el.width / 2, -el.height / 2);
      ctx.restore();
      return;
    }

    if (tool.id === 'img-watermark') {
      canvas.width = el.width;
      canvas.height = el.height;
      ctx.drawImage(el, 0, 0);
      ctx.save();
      ctx.globalAlpha = wmOpacity;

      if (wmType === 'text' && wmText.trim()) {
        const scaledSize = Math.max(12, Math.round((wmFontSize * el.width) / 800));
        ctx.font = `700 ${scaledSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = wmColor;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';

        const drawAt = (x: number, y: number) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((wmRotation * Math.PI) / 180);
          ctx.fillText(wmText, 0, 0);
          ctx.restore();
        };

        const padX = el.width * 0.14;
        const padY = el.height * 0.1;
        if (wmPos === 'center') drawAt(el.width / 2, el.height / 2);
        else if (wmPos === 'tl') drawAt(padX, padY);
        else if (wmPos === 'tr') drawAt(el.width - padX, padY);
        else if (wmPos === 'bl') drawAt(padX, el.height - padY);
        else if (wmPos === 'br') drawAt(el.width - padX, el.height - padY);
        else if (wmPos === 'tile') {
          const stepX = Math.max(180, el.width / 3);
          const stepY = Math.max(140, el.height / 3);
          for (let y = stepY / 2; y < el.height; y += stepY) {
            for (let x = stepX / 2; x < el.width; x += stepX) {
              drawAt(x, y);
            }
          }
        }
      } else if (wmType === 'logo' && wmLogoSrc) {
        const logo = await loadImageElement(wmLogoSrc);
        const logoW = Math.round(el.width * 0.18);
        const logoH = Math.round((logo.height / logo.width) * logoW);
        let x = el.width - logoW - 24;
        let y = el.height - logoH - 24;
        if (wmPos === 'center') {
          x = (el.width - logoW) / 2;
          y = (el.height - logoH) / 2;
        } else if (wmPos === 'tl') {
          x = 24;
          y = 24;
        } else if (wmPos === 'tr') {
          x = el.width - logoW - 24;
          y = 24;
        } else if (wmPos === 'bl') {
          x = 24;
          y = el.height - logoH - 24;
        }
        ctx.drawImage(logo, x, y, logoW, logoH);
      }
      ctx.restore();
      return;
    }

    if (tool.id === 'img-enhance') {
      canvas.width = el.width;
      canvas.height = el.height;
      if (showBefore) {
        ctx.filter = 'none';
        ctx.drawImage(el, 0, 0);
        return;
      }
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
      ctx.drawImage(el, 0, 0);
      ctx.filter = 'none';

      if (sharpen > 0) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        const copy = new Uint8ClampedArray(d);
        const w = canvas.width;
        const h = canvas.height;
        const amount = (sharpen / 100) * 1.1;

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = (y * w + x) * 4;
            for (let c = 0; c < 3; c++) {
              const center = copy[idx + c] * 5;
              const neighbors =
                copy[((y - 1) * w + x) * 4 + c] +
                copy[((y + 1) * w + x) * 4 + c] +
                copy[(y * w + (x - 1)) * 4 + c] +
                copy[(y * w + (x + 1)) * 4 + c];
              const sharpened = center - neighbors;
              d[idx + c] = Math.min(255, Math.max(0, copy[idx + c] * (1 - amount) + sharpened * amount));
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }
  }, [
    image,
    tool.id,
    angle,
    flipH,
    flipV,
    wmType,
    wmText,
    wmColor,
    wmOpacity,
    wmFontSize,
    wmRotation,
    wmPos,
    wmLogoSrc,
    brightness,
    contrast,
    saturation,
    sharpen,
    showBefore,
  ]);

  useEffect(() => {
    renderCanvasTool();
  }, [renderCanvasTool]);

  // Background Remover Render
  useEffect(() => {
    if (!image || tool.id !== 'img-bg-remove' || !bgCanvasRef.current) return;
    let cancelled = false;
    (async () => {
      const el = await loadImageElement(image.src);
      if (cancelled || !bgCanvasRef.current) return;
      const canvas = bgCanvasRef.current;
      canvas.width = el.width;
      canvas.height = el.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(el, 0, 0);

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      const w = canvas.width;
      const h = canvas.height;
      const [kr, kg, kb] = keyColor;
      const tolSq = tolerance * tolerance * 3;
      const softSq = (tolerance + softness) * (tolerance + softness) * 3;

      const colorDistSq = (idx: number) => {
        const dr = data[idx] - kr;
        const dg = data[idx + 1] - kg;
        const db = data[idx + 2] - kb;
        return dr * dr + dg * dg + db * db;
      };

      if (bgMode === 'global') {
        for (let i = 0; i < data.length; i += 4) {
          const dist = colorDistSq(i);
          if (dist <= tolSq) {
            data[i + 3] = 0;
          } else if (softness > 0 && dist < softSq) {
            const factor = (Math.sqrt(dist) - Math.sqrt(tolSq)) / Math.max(1, Math.sqrt(softSq) - Math.sqrt(tolSq));
            data[i + 3] = Math.round(data[i + 3] * factor);
          }
        }
      } else {
        // BFS flood-fill from image borders
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const enqueue = (px: number, py: number) => {
          const pos = py * w + px;
          if (visited[pos]) return;
          visited[pos] = 1;
          queue[tail++] = pos;
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        while (head < tail) {
          const pos = queue[head++];
          const idx = pos * 4;
          const dist = colorDistSq(idx);
          if (dist <= softSq) {
            if (dist <= tolSq) {
              data[idx + 3] = 0;
            } else if (softness > 0) {
              const factor = (Math.sqrt(dist) - Math.sqrt(tolSq)) / Math.max(1, Math.sqrt(softSq) - Math.sqrt(tolSq));
              data[idx + 3] = Math.round(data[idx + 3] * factor);
            }
            const x = pos % w;
            const y = (pos - x) / w;
            if (x > 0) enqueue(x - 1, y);
            if (x < w - 1) enqueue(x + 1, y);
            if (y > 0) enqueue(x, y - 1);
            if (y < h - 1) enqueue(x, y + 1);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [image, tool.id, keyColor, tolerance, softness, bgMode]);

  const handleBgCanvasClick = async (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!image || !bgCanvasRef.current) return;
    const rect = bgCanvasRef.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * image.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * image.height);
    const el = await loadImageElement(image.src);
    const c = document.createElement('canvas');
    c.width = el.width;
    c.height = el.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(el, 0, 0);
    const px = ctx.getImageData(Math.min(el.width - 1, Math.max(0, x)), Math.min(el.height - 1, Math.max(0, y)), 1, 1).data;
    setKeyColor([px[0], px[1], px[2]]);
    notify(`Sampled background RGB(${px[0]}, ${px[1]}, ${px[2]})`, 'info');
  };

  const handleResizeDownload = async () => {
    if (!image) return;
    const el = await loadImageElement(image.src);
    const c = document.createElement('canvas');
    c.width = Math.max(1, resizeW);
    c.height = Math.max(1, resizeH);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(el, 0, 0, c.width, c.height);
    c.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `resized-${c.width}x${c.height}.png`);
        notify('Resized image downloaded', 'success');
      }
    }, 'image/png');
  };

  const handleCropDownload = async () => {
    if (!image) return;
    const el = await loadImageElement(image.src);
    const sx = Math.round((cropX / 100) * el.width);
    const sy = Math.round((cropY / 100) * el.height);
    const sw = Math.max(1, Math.round((cropW / 100) * el.width));
    const sh = Math.max(1, Math.round((cropH / 100) * el.height));

    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh);
    c.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `cropped-${sw}x${sh}.png`);
        notify('Cropped image downloaded', 'success');
      }
    }, 'image/png');
  };

  const applyCropAspect = (aspect: 'free' | '1:1' | '4:3' | '16:9' | '3:4') => {
    setCropAspect(aspect);
    if (!image || aspect === 'free') return;
    const [aw, ah] = aspect.split(':').map(Number);
    const targetRatio = aw / ah;
    const imgRatio = image.width / image.height;
    let nw = 70;
    let nh = (nw * imgRatio) / targetRatio;
    if (nh > 85) {
      nh = 85;
      nw = (nh * targetRatio) / imgRatio;
    }
    setCropW(Math.round(nw));
    setCropH(Math.round(nh));
    setCropX(Math.round((100 - nw) / 2));
    setCropY(Math.round((100 - nh) / 2));
  };

  const handleGeneratePdfFromImages = async () => {
    if (batchImages.length === 0) {
      notify('Please upload at least one image first.', 'error');
      return;
    }
    try {
      setProgress(10);
      const pdfDoc = await PDFDocument.create();

      for (let i = 0; i < batchImages.length; i++) {
        const item = batchImages[i];
        const el = await loadImageElement(item.src);
        // Convert via canvas to clean PNG or JPEG bytes
        const c = document.createElement('canvas');
        c.width = el.width;
        c.height = el.height;
        const ctx = c.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(el, 0, 0);

        const isPng = item.file.type === 'image/png';
        const dataUrl = c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
        const res = await fetch(dataUrl);
        const bytes = await res.arrayBuffer();
        const embedded = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);

        let pageW = el.width;
        let pageH = el.height;
        if (pdfPageSize === 'a4') {
          pageW = el.width > el.height ? 841.89 : 595.28;
          pageH = el.width > el.height ? 595.28 : 841.89;
        } else if (pdfPageSize === 'letter') {
          pageW = el.width > el.height ? 792 : 612;
          pageH = el.width > el.height ? 612 : 792;
        }

        const page = pdfDoc.addPage([pageW, pageH]);
        const availW = Math.max(20, pageW - pdfMargin * 2);
        const availH = Math.max(20, pageH - pdfMargin * 2);
        const scale = pdfPageSize === 'fit' ? 1 : Math.min(availW / el.width, availH / el.height);
        const drawW = el.width * scale;
        const drawH = el.height * scale;

        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        });

        setProgress(10 + ((i + 1) / batchImages.length) * 85);
      }

      const pdfBytes = await pdfDoc.save();
      downloadBlob(new Blob([pdfBytes.slice()], { type: 'application/pdf' }), 'saeed-shah-images.pdf');
      setProgress(100);
      notify('PDF generated and downloaded!', 'success');
      setTimeout(() => setProgress(null), 800);
    } catch {
      setProgress(null);
      notify('Failed to generate PDF from images.', 'error');
    }
  };

  const isMultiPdfTool = tool.id === 'img-to-pdf' || tool.id === 'jpg-to-pdf' || tool.id === 'png-to-pdf';
  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

  return (
    <ToolShell tool={tool} onReset={handleReset} progress={progress}>
      {/* Multi-Image to PDF Mode */}
      {isMultiPdfTool ? (
        <div className="space-y-6">
          <DropZone
            accept={tool.id === 'jpg-to-pdf' ? 'image/jpeg,image/jpg' : tool.id === 'png-to-pdf' ? 'image/png' : 'image/*'}
            multiple
            label="Drop one or more images here to convert to PDF"
            onFiles={handleFilesLoaded}
            compact={batchImages.length > 0}
          />

          {batchImages.length > 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Page Size
                  </label>
                  <select
                    value={pdfPageSize}
                    onChange={(e) => setPdfPageSize(e.target.value as 'a4' | 'letter' | 'fit')}
                    className={inputCls}
                  >
                    <option value="a4">A4 (Auto Orientation)</option>
                    <option value="letter">US Letter (Auto Orientation)</option>
                    <option value="fit">Fit Page to Original Image</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Page Margin ({pdfMargin} pt)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={pdfMargin}
                    onChange={(e) => setPdfMargin(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {batchImages.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={item.src} alt={item.file.name} className="h-12 w-12 rounded object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {idx + 1}. {item.file.name}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {item.width}×{item.height} · {formatBytes(item.file.size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const arr = [...batchImages];
                          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                          setBatchImages(arr);
                        }}
                        className="rounded border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === batchImages.length - 1}
                        onClick={() => {
                          const arr = [...batchImages];
                          [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                          setBatchImages(arr);
                        }}
                        className="rounded border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBatchImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                        aria-label="Remove image"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleGeneratePdfFromImages}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Create & Download PDF ({batchImages.length} {batchImages.length === 1 ? 'page' : 'pages'})
              </button>
            </>
          )}
        </div>
      ) : !image ? (
        <DropZone
          accept="image/*"
          label="Drop an image here or click to browse"
          sublabel="Supports JPG, PNG, WebP, GIF, BMP — processed 100% locally"
          onFiles={handleFilesLoaded}
        />
      ) : (
        <div className="space-y-6">
          {/* Compress / Convert Tools */}
          {['img-compress', 'img-jpg-png', 'img-png-jpg', 'img-webp'].includes(tool.id) && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Output Format
                  </label>
                  <select
                    value={targetFormat}
                    onChange={(e) => setTargetFormat(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp')}
                    className={inputCls}
                  >
                    <option value="image/jpeg">JPEG (.jpg)</option>
                    <option value="image/webp">WebP (.webp)</option>
                    <option value="image/png">PNG (.png - Lossless)</option>
                  </select>
                </div>

                {targetFormat !== 'image/png' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Quality ({Math.round(quality * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                )}

                {targetFormat === 'image/jpeg' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Transparency Background Fill
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={bgFillColor}
                        onChange={(e) => setBgFillColor(e.target.value)}
                        className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700"
                      />
                      <span className="font-mono text-xs text-slate-500">{bgFillColor}</span>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Original Size</span>
                    <span className="font-mono tabular-nums font-medium">{formatBytes(image.file.size)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Output Size</span>
                    <span className="font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                      {outputBlob ? formatBytes(outputBlob.size) : 'Calculating...'}
                    </span>
                  </div>
                  {outputBlob && (
                    <div className="flex justify-between border-t border-slate-200 pt-2 mt-1 dark:border-slate-800">
                      <span className="text-slate-500">Size Difference</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {outputBlob.size <= image.file.size
                          ? `-${Math.round(((image.file.size - outputBlob.size) / image.file.size) * 100)}% saved`
                          : `+${Math.round(((outputBlob.size - image.file.size) / image.file.size) * 100)}%`}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!outputBlob}
                  onClick={() => {
                    if (!outputBlob) return;
                    const ext = targetFormat === 'image/png' ? 'png' : targetFormat === 'image/webp' ? 'webp' : 'jpg';
                    const base = image.file.name.replace(/\.[^.]+$/, '');
                    downloadBlob(outputBlob, `${base}-saeed-shah.${ext}`);
                    notify(`Downloaded ${ext.toUpperCase()} image`, 'success');
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Download Converted Image
                </button>
              </div>

              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-7">
                {outputPreview ? (
                  <img
                    src={outputPreview}
                    alt="Processed output preview"
                    className="max-h-[420px] max-w-full rounded object-contain"
                  />
                ) : (
                  <img
                    src={image.src}
                    alt="Original preview"
                    className="max-h-[420px] max-w-full rounded object-contain"
                  />
                )}
              </div>
            </div>
          )}

          {/* Resize Tool */}
          {tool.id === 'img-resize' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <p className="font-mono text-xs text-slate-500">
                  Original: {image.width} × {image.height} px
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Width (px)</label>
                    <input
                      type="number"
                      min={1}
                      max={8000}
                      value={resizeW}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value));
                        setResizeW(val);
                        if (lockAspect) setResizeH(Math.max(1, Math.round((val * image.height) / image.width)));
                      }}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Height (px)</label>
                    <input
                      type="number"
                      min={1}
                      max={8000}
                      value={resizeH}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value));
                        setResizeH(val);
                        if (lockAspect) setResizeW(Math.max(1, Math.round((val * image.width) / image.height)));
                      }}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={lockAspect}
                    onChange={(e) => setLockAspect(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Lock aspect ratio
                </label>

                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '50%', w: Math.round(image.width * 0.5), h: Math.round(image.height * 0.5) },
                    { label: '1080×1080', w: 1080, h: 1080 },
                    { label: '1280×720', w: 1280, h: 720 },
                    { label: '1920×1080', w: 1920, h: 1080 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setLockAspect(false);
                        setResizeW(p.w);
                        setResizeH(p.h);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleResizeDownload}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Resize & Download PNG
                </button>
              </div>
              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-7">
                <img src={image.src} alt="Resize preview" className="max-h-[400px] max-w-full rounded object-contain" />
              </div>
            </div>
          )}

          {/* Crop Tool */}
          {tool.id === 'img-crop' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Aspect Ratio Preset</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['free', '1:1', '4:3', '16:9', '3:4'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => applyCropAspect(r)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          cropAspect === r
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {r.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="flex justify-between text-xs font-semibold">
                      <span>Left Offset (X)</span>
                      <span className="font-mono">{cropX}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, 95 - cropW)}
                      value={cropX}
                      onChange={(e) => setCropX(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs font-semibold">
                      <span>Top Offset (Y)</span>
                      <span className="font-mono">{cropY}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, 95 - cropH)}
                      value={cropY}
                      onChange={(e) => setCropY(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs font-semibold">
                      <span>Crop Width</span>
                      <span className="font-mono">
                        {cropW}% ({Math.round((cropW / 100) * image.width)}px)
                      </span>
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100 - cropX}
                      value={cropW}
                      onChange={(e) => setCropW(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs font-semibold">
                      <span>Crop Height</span>
                      <span className="font-mono">
                        {cropH}% ({Math.round((cropH / 100) * image.height)}px)
                      </span>
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100 - cropY}
                      value={cropH}
                      onChange={(e) => setCropH(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCropDownload}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Crop & Download PNG
                </button>
              </div>

              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-900 p-4 lg:col-span-7">
                <div className="relative inline-block overflow-hidden">
                  <img src={image.src} alt="Crop target" className="block max-h-[420px] max-w-full select-none" />
                  <div
                    className="pointer-events-none absolute border-2 border-blue-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
                    style={{
                      left: `${cropX}%`,
                      top: `${cropY}%`,
                      width: `${cropW}%`,
                      height: `${cropH}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Background Remover */}
          {tool.id === 'img-bg-remove' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                    <Pipette className="h-3.5 w-3.5" />
                    Tip:
                  </span>{' '}
                  Click anywhere on the image preview to sample a different background color to erase.
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Removal Mode</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBgMode('flood')}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                        bgMode === 'flood'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Edge Flood Fill (Safer)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBgMode('global')}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                        bgMode === 'global'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Global Color Key
                    </button>
                  </div>
                </div>

                <div>
                  <label className="flex justify-between text-xs font-semibold">
                    <span>Color Tolerance</span>
                    <span className="font-mono">{tolerance}</span>
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="flex justify-between text-xs font-semibold">
                    <span>Edge Softness</span>
                    <span className="font-mono">{softness}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={softness}
                    onChange={(e) => setSoftness(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold">Selected Key Color:</span>
                  <span
                    className="h-6 w-6 rounded border border-slate-300"
                    style={{ backgroundColor: `rgb(${keyColor.join(',')})` }}
                  />
                  <span className="font-mono text-slate-500">rgb({keyColor.join(', ')})</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!bgCanvasRef.current) return;
                    downloadDataUrl(bgCanvasRef.current.toDataURL('image/png'), 'transparent-saeed-shah.png');
                    notify('Transparent PNG downloaded', 'success');
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Download Transparent PNG
                </button>
              </div>

              <div className="checkerboard-bg flex items-center justify-center rounded-xl border border-slate-200 p-4 dark:border-slate-800 lg:col-span-7">
                <canvas
                  ref={bgCanvasRef}
                  onClick={handleBgCanvasClick}
                  title="Click to sample background color"
                  className="max-h-[420px] max-w-full cursor-crosshair rounded"
                />
              </div>
            </div>
          )}

          {/* Rotate & Flip / Watermark / Enhance */}
          {['img-rotate-flip', 'img-watermark', 'img-enhance'].includes(tool.id) && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                {tool.id === 'img-rotate-flip' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAngle((a) => (a - 90 + 360) % 360)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Rotate -90°
                      </button>
                      <button
                        type="button"
                        onClick={() => setAngle((a) => (a + 90) % 360)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <RotateCw className="h-4 w-4" />
                        Rotate +90°
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipH((v) => !v)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          flipH
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                        }`}
                      >
                        <FlipHorizontal className="h-4 w-4" />
                        Flip Horizontal
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipV((v) => !v)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          flipV
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                        }`}
                      >
                        <FlipVertical className="h-4 w-4" />
                        Flip Vertical
                      </button>
                    </div>
                    <div>
                      <label className="flex justify-between text-xs font-semibold">
                        <span>Custom Angle</span>
                        <span className="font-mono">{angle}°</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={359}
                        value={angle}
                        onChange={(e) => setAngle(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {tool.id === 'img-watermark' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWmType('text')}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                          wmType === 'text' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        Text Watermark
                      </button>
                      <button
                        type="button"
                        onClick={() => setWmType('logo')}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                          wmType === 'logo' ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        Logo Watermark
                      </button>
                    </div>

                    {wmType === 'text' ? (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">Watermark Text</label>
                          <input
                            type="text"
                            value={wmText}
                            onChange={(e) => setWmText(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="mb-1 block text-xs font-semibold">Color</label>
                            <input
                              type="color"
                              value={wmColor}
                              onChange={(e) => setWmColor(e.target.value)}
                              className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">Size ({wmFontSize}px)</label>
                            <input
                              type="range"
                              min={16}
                              max={96}
                              value={wmFontSize}
                              onChange={(e) => setWmFontSize(Number(e.target.value))}
                              className="w-full"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="flex justify-between text-xs font-semibold">
                            <span>Rotation</span>
                            <span className="font-mono">{wmRotation}°</span>
                          </label>
                          <input
                            type="range"
                            min={-90}
                            max={90}
                            value={wmRotation}
                            onChange={(e) => setWmRotation(Number(e.target.value))}
                            className="w-full"
                          />
                        </div>
                      </>
                    ) : (
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Upload Watermark Logo</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) setWmLogoSrc(await readFileAsDataURL(f));
                          }}
                          className="block w-full text-xs"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Position</label>
                      <select
                        value={wmPos}
                        onChange={(e) => setWmPos(e.target.value as typeof wmPos)}
                        className={inputCls}
                      >
                        <option value="br">Bottom Right</option>
                        <option value="bl">Bottom Left</option>
                        <option value="tr">Top Right</option>
                        <option value="tl">Top Left</option>
                        <option value="center">Center</option>
                        {wmType === 'text' && <option value="tile">Tiled Pattern</option>}
                      </select>
                    </div>

                    <div>
                      <label className="flex justify-between text-xs font-semibold">
                        <span>Opacity</span>
                        <span className="font-mono">{Math.round(wmOpacity * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={wmOpacity}
                        onChange={(e) => setWmOpacity(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {tool.id === 'img-enhance' && (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="flex justify-between text-xs font-semibold">
                          <span>Sharpen Details</span>
                          <span className="font-mono">{sharpen}%</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sharpen}
                          onChange={(e) => setSharpen(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs font-semibold">
                          <span>Brightness</span>
                          <span className="font-mono">{brightness}%</span>
                        </label>
                        <input
                          type="range"
                          min={60}
                          max={150}
                          value={brightness}
                          onChange={(e) => setBrightness(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs font-semibold">
                          <span>Contrast</span>
                          <span className="font-mono">{contrast}%</span>
                        </label>
                        <input
                          type="range"
                          min={60}
                          max={160}
                          value={contrast}
                          onChange={(e) => setContrast(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs font-semibold">
                          <span>Saturation</span>
                          <span className="font-mono">{saturation}%</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={180}
                          value={saturation}
                          onChange={(e) => setSaturation(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowBefore((v) => !v)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-4 w-4" />
                      {showBefore ? 'Showing Original (Click for Enhanced)' : 'Compare Original Image'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!previewCanvasRef.current) return;
                    downloadDataUrl(previewCanvasRef.current.toDataURL('image/png'), `${tool.id}-saeed-shah.png`);
                    notify('Processed image downloaded!', 'success');
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Download Result (PNG)
                </button>
              </div>

              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 lg:col-span-7">
                <canvas ref={previewCanvasRef} className="max-h-[430px] max-w-full rounded object-contain" />
              </div>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
