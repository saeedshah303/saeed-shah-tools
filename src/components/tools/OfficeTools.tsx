import React, { useState } from 'react';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import {
  Download,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Presentation,
  FileText,
  Search,
} from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { ToolShell } from '../common/ToolShell';
import { DropZone } from '../common/DropZone';
import { useApp } from '../../context/AppContext';
import { downloadBlob, downloadText, formatBytes, readFileAsArrayBuffer } from '../../utils/fileHelpers';
import { pdfjsLib } from '../../utils/pdfJsSetup';

interface SlideData {
  index: number;
  title: string;
  lines: string[];
  notes: string;
}

export function OfficeTools({ tool }: { tool: ToolDefinition }) {
  const { notify } = useApp();
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);

  // Word state
  const [wordHtml, setWordHtml] = useState('');
  const [wordRawText, setWordRawText] = useState('');

  // PDF to Word state
  const [pdfExtractedPages, setPdfExtractedPages] = useState<{ page: number; lines: string[] }[]>([]);

  // Excel state
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [sheetsData, setSheetsData] = useState<Record<string, string[][]>>({});
  const [activeSheet, setActiveSheet] = useState('');
  const [sheetSearch, setSheetSearch] = useState('');

  // PowerPoint state
  const [slides, setSlides] = useState<SlideData[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Generic Converter state
  const [plainInput, setPlainInput] = useState('');

  const handleReset = () => {
    setFileName('');
    setFileSize(0);
    setWordHtml('');
    setWordRawText('');
    setPdfExtractedPages([]);
    setSheetNames([]);
    setSheetsData({});
    setActiveSheet('');
    setSheetSearch('');
    setSlides([]);
    setCurrentSlide(0);
    setPlainInput('');
    setProgress(null);
    notify('Office workspace cleared', 'info');
  };

  const handleWordUpload = async (file: File) => {
    const buffer = await readFileAsArrayBuffer(file);
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer: buffer.slice(0) });
    const textRes = await mammoth.extractRawText({ arrayBuffer: buffer.slice(0) });
    setWordHtml(htmlRes.value);
    setWordRawText(textRes.value);
    setFileName(file.name);
    setFileSize(file.size);
    notify(`Parsed Word document: ${file.name}`, 'success');
  };

  const handleExcelUpload = async (file: File) => {
    const buffer = await readFileAsArrayBuffer(file);
    const wb = XLSX.read(buffer, { type: 'array' });
    const parsed: Record<string, string[][]> = {};
    wb.SheetNames.forEach((name) => {
      const sheet = wb.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      parsed[name] = rows.map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []));
    });
    setSheetNames(wb.SheetNames);
    setSheetsData(parsed);
    setActiveSheet(wb.SheetNames[0] || '');
    setFileName(file.name);
    setFileSize(file.size);
    notify(`Loaded spreadsheet with ${wb.SheetNames.length} sheet(s)`, 'success');
  };

  const handlePptxUpload = async (file: File) => {
    const buffer = await readFileAsArrayBuffer(file);
    const zip = await JSZip.loadAsync(buffer);
    const slidePaths = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)/i)?.[1] || '0', 10);
        const nb = parseInt(b.match(/slide(\d+)/i)?.[1] || '0', 10);
        return na - nb;
      });

    if (slidePaths.length === 0) {
      notify('No slides found. Please upload a valid .pptx PowerPoint file.', 'error');
      return;
    }

    const parser = new DOMParser();
    const parsedSlides: SlideData[] = [];

    for (let i = 0; i < slidePaths.length; i++) {
      const xmlStr = await zip.files[slidePaths[i]].async('string');
      const xml = parser.parseFromString(xmlStr, 'application/xml');
      const paragraphs = Array.from(xml.getElementsByTagNameNS('*', 'p'));
      const lines = paragraphs
        .map((p) => {
          const texts = Array.from(p.getElementsByTagNameNS('*', 't'));
          return texts.map((t) => t.textContent || '').join('');
        })
        .map((s) => s.trim())
        .filter(Boolean);

      const slideNum = slidePaths[i].match(/slide(\d+)/i)?.[1] || String(i + 1);
      const noteFile = zip.files[`ppt/notesSlides/notesSlide${slideNum}.xml`];
      let notes = '';
      if (noteFile) {
        const noteXmlStr = await noteFile.async('string');
        const noteXml = parser.parseFromString(noteXmlStr, 'application/xml');
        const noteTexts = Array.from(noteXml.getElementsByTagNameNS('*', 't'))
          .map((t) => t.textContent || '')
          .join(' ')
          .trim();
        notes = noteTexts;
      }

      parsedSlides.push({
        index: i + 1,
        title: lines[0] || `Slide ${i + 1}`,
        lines: lines.slice(1),
        notes,
      });
    }

    setSlides(parsedSlides);
    setCurrentSlide(0);
    setFileName(file.name);
    setFileSize(file.size);
    notify(`Parsed ${parsedSlides.length} PowerPoint slide(s)`, 'success');
  };

  const handlePdfForWordUpload = async (file: File) => {
    setProgress(15);
    const buffer = await readFileAsArrayBuffer(file);
    const loadingTask = pdfjsLib.getDocument({ data: buffer });
    const pdf = await loadingTask.promise;
    const pages: { page: number; lines: string[] }[] = [];

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const rawItems = textContent.items as { str?: string; hasEOL?: boolean }[];
      const lines: string[] = [];
      let currentLine = '';

      for (const item of rawItems) {
        if (!item.str) continue;
        currentLine += item.str + ' ';
        if (item.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = '';
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push({ page: p, lines });
      setProgress(15 + (p / pdf.numPages) * 80);
    }

    setPdfExtractedPages(pages);
    setFileName(file.name);
    setFileSize(file.size);
    setProgress(100);
    notify(`Extracted text from ${pdf.numPages} PDF page(s)`, 'success');
    setTimeout(() => setProgress(null), 700);
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    try {
      if (tool.id === 'office-word-viewer' || tool.id === 'office-word-pdf') {
        if (ext !== 'docx') {
          notify('Please upload a .docx Word document.', 'error');
          return;
        }
        await handleWordUpload(file);
      } else if (tool.id === 'office-excel-viewer' || tool.id === 'office-excel-pdf') {
        if (!['xlsx', 'xls', 'csv'].includes(ext)) {
          notify('Please upload an .xlsx, .xls, or .csv file.', 'error');
          return;
        }
        await handleExcelUpload(file);
      } else if (tool.id === 'office-ppt-viewer' || tool.id === 'office-ppt-pdf') {
        if (ext !== 'pptx') {
          notify('Please upload a .pptx PowerPoint file.', 'error');
          return;
        }
        await handlePptxUpload(file);
      } else if (tool.id === 'office-pdf-word') {
        if (ext !== 'pdf') {
          notify('Please upload a .pdf file.', 'error');
          return;
        }
        await handlePdfForWordUpload(file);
      } else if (tool.id === 'office-converter') {
        if (ext === 'docx') await handleWordUpload(file);
        else if (['xlsx', 'xls', 'csv'].includes(ext)) await handleExcelUpload(file);
        else if (ext === 'pptx') await handlePptxUpload(file);
        else if (['txt', 'md'].includes(ext)) {
          const text = await file.text();
          setPlainInput(text);
          setFileName(file.name);
          setFileSize(file.size);
          notify(`Loaded text file: ${file.name}`, 'success');
        } else {
          notify('Unsupported file format for converter. Use .docx, .xlsx, .csv, .pptx, or .txt.', 'error');
        }
      }
    } catch {
      setProgress(null);
      notify('Could not parse this document. Ensure it is a valid unencrypted Office file.', 'error');
    }
  };

  const exportWordToPdf = () => {
    if (!wordRawText.trim()) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 48;
    const maxW = pageW - margin * 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);

    const lines = doc.splitTextToSize(wordRawText, maxW) as string[];
    let y = margin;
    const lineHeight = 16;

    for (const line of lines) {
      if (y + lineHeight > pageH - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }

    doc.save(`${fileName.replace(/\.[^.]+$/, '') || 'document'}.pdf`);
    notify('Word document exported as PDF!', 'success');
  };

  const exportPdfToDocx = async () => {
    if (pdfExtractedPages.length === 0) return;
    const children: Paragraph[] = [];
    pdfExtractedPages.forEach((p, idx) => {
      children.push(
        new Paragraph({
          text: `Page ${p.page}`,
          heading: HeadingLevel.HEADING_2,
          pageBreakBefore: idx > 0,
        })
      );
      if (p.lines.length === 0) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: '[No selectable text detected on this page]', italics: true })],
          })
        );
      } else {
        p.lines.forEach((line) => {
          children.push(
            new Paragraph({
              children: [new TextRun(line)],
              spacing: { after: 120 },
            })
          );
        });
      }
    });

    const doc = new Document({
      sections: [{ children }],
    });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, `${fileName.replace(/\.pdf$/i, '') || 'converted'}.docx`);
    notify('Converted PDF text into .docx Word file!', 'success');
  };

  const exportExcelToPdf = () => {
    const rows = sheetsData[activeSheet] || [];
    if (rows.length === 0) return;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 36;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${fileName} — ${activeSheet}`, margin, margin);

    const maxCols = Math.max(1, Math.min(10, Math.max(...rows.map((r) => r.length))));
    const colW = (pageW - margin * 2) / maxCols;
    let y = margin + 24;
    const rowH = 20;

    rows.forEach((row, rIdx) => {
      if (y + rowH > pageH - margin) {
        doc.addPage();
        y = margin;
      }
      doc.setFont('helvetica', rIdx === 0 ? 'bold' : 'normal');
      doc.setFontSize(9);
      for (let c = 0; c < maxCols; c++) {
        const cellVal = String(row[c] ?? '').slice(0, 28);
        doc.rect(margin + c * colW, y, colW, rowH);
        doc.text(cellVal, margin + c * colW + 4, y + 13);
      }
      y += rowH;
    });

    doc.save(`${fileName.replace(/\.[^.]+$/, '') || 'spreadsheet'}.pdf`);
    notify(`Exported "${activeSheet}" to PDF!`, 'success');
  };

  const exportPptToPdf = () => {
    if (slides.length === 0) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540] });

    slides.forEach((s, idx) => {
      if (idx > 0) doc.addPage([960, 540], 'landscape');
      // Header accent bar
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 960, 84, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text(s.title.slice(0, 75), 42, 50);

      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(14);
      let y = 132;
      s.lines.forEach((line) => {
        const wrapped = doc.splitTextToSize(`• ${line}`, 870) as string[];
        wrapped.forEach((wLine) => {
          if (y < 490) {
            doc.text(wLine, 46, y);
            y += 22;
          }
        });
        y += 6;
      });

      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`Slide ${s.index} of ${slides.length} · Exported via Saeed Shah Tools`, 42, 515);
    });

    doc.save(`${fileName.replace(/\.[^.]+$/, '') || 'presentation'}.pdf`);
    notify('PowerPoint slides exported to 16:9 PDF!', 'success');
  };

  const exportPlainTextToDocx = async () => {
    if (!plainInput.trim()) return;
    const paragraphs = plainInput.split(/\n/).map(
      (line) =>
        new Paragraph({
          children: [new TextRun(line)],
          spacing: { after: 100 },
        })
    );
    const doc = new Document({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, `${fileName.replace(/\.[^.]+$/, '') || 'document'}.docx`);
    notify('Exported text as .docx Word file!', 'success');
  };

  const acceptMap: Record<string, string> = {
    'office-word-viewer': '.docx',
    'office-word-pdf': '.docx',
    'office-pdf-word': '.pdf,application/pdf',
    'office-excel-viewer': '.xlsx,.xls,.csv',
    'office-excel-pdf': '.xlsx,.xls,.csv',
    'office-ppt-viewer': '.pptx',
    'office-ppt-pdf': '.pptx',
    'office-converter': '.docx,.xlsx,.xls,.csv,.pptx,.txt,.md',
  };

  const hasLoaded =
    Boolean(wordHtml) ||
    pdfExtractedPages.length > 0 ||
    sheetNames.length > 0 ||
    slides.length > 0 ||
    Boolean(plainInput);

  const activeRows = sheetsData[activeSheet] || [];
  const filteredRows = sheetSearch.trim()
    ? activeRows.filter((row, idx) =>
        idx === 0 || row.some((c) => c.toLowerCase().includes(sheetSearch.toLowerCase()))
      )
    : activeRows;

  return (
    <ToolShell tool={tool} onReset={handleReset} progress={progress}>
      {!hasLoaded ? (
        <div className="space-y-4">
          <DropZone
            accept={acceptMap[tool.id]}
            label={`Drop your ${
              tool.id.includes('pdf-word')
                ? 'PDF'
                : tool.id.includes('word')
                  ? 'Word (.docx)'
                  : tool.id.includes('excel')
                    ? 'Excel / CSV (.xlsx, .xls, .csv)'
                    : tool.id.includes('ppt')
                      ? 'PowerPoint (.pptx)'
                      : 'Office or Text'
            } file here`}
            sublabel="Parsed & converted locally in your browser — no server upload"
            onFiles={handleFiles}
          />
          {tool.id === 'office-pdf-word' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Note: Local PDF-to-Word extracts selectable text and paragraphs into a standard .docx document. Scanned
              image-only PDFs require server-side OCR, which is not used here to protect your privacy.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-3">
              {sheetNames.length > 0 ? (
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
              ) : slides.length > 0 ? (
                <Presentation className="h-5 w-5 text-amber-600" />
              ) : (
                <FileText className="h-5 w-5 text-blue-600" />
              )}
              <div>
                <p className="text-sm font-semibold">{fileName}</p>
                <p className="font-mono text-xs text-slate-500">{formatBytes(fileSize)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Load Another File
            </button>
          </div>

          {/* Word Viewer / Word to PDF */}
          {wordHtml && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={exportWordToPdf}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Export as PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadText(wordHtml, `${fileName.replace(/\.[^.]+$/, '')}.html`, 'text/html')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Export HTML
                </button>
                <button
                  type="button"
                  onClick={() => downloadText(wordRawText, `${fileName.replace(/\.[^.]+$/, '')}.txt`)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Export Plain Text
                </button>
              </div>
              <div
                className="prose prose-slate max-w-none rounded-xl border border-slate-200 bg-white p-6 text-slate-900 dark:border-slate-800"
                dangerouslySetInnerHTML={{ __html: wordHtml }}
              />
            </div>
          )}

          {/* PDF to Word */}
          {pdfExtractedPages.length > 0 && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={exportPdfToDocx}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                Download Editable Word (.docx)
              </button>
              <div className="max-h-[420px] space-y-4 overflow-auto rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                {pdfExtractedPages.map((p) => (
                  <div key={p.page} className="border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800">
                    <p className="mb-1 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Page {p.page}
                    </p>
                    <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                      {p.lines.length > 0 ? p.lines.join('\n') : '[No selectable text on this page]'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Excel Viewer / Excel to PDF */}
          {sheetNames.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {sheetNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setActiveSheet(name)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        activeSheet === name
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={sheetSearch}
                      onChange={(e) => setSheetSearch(e.target.value)}
                      placeholder="Filter rows..."
                      className="rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={exportExcelToPdf}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const csv = activeRows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
                      downloadText(csv, `${activeSheet}.csv`, 'text/csv');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadText(JSON.stringify(activeRows, null, 2), `${activeSheet}.json`, 'application/json');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    JSON
                  </button>
                </div>
              </div>

              <div className="max-h-[460px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody>
                    {filteredRows.slice(0, 300).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={`border-b border-slate-200 dark:border-slate-800 ${
                          rIdx === 0 ? 'bg-slate-100 font-semibold dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="border-r border-slate-200 px-3 py-2 last:border-r-0 dark:border-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredRows.length > 300 && (
                <p className="text-xs text-slate-500">Showing first 300 rows of {filteredRows.length} in preview.</p>
              )}
            </div>
          )}

          {/* PowerPoint Viewer / PPTX to PDF */}
          {slides.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentSlide === 0}
                    onClick={() => setCurrentSlide((c) => Math.max(0, c - 1))}
                    className="rounded-lg border border-slate-300 p-2 disabled:opacity-40 dark:border-slate-700"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs font-semibold">
                    Slide {currentSlide + 1} of {slides.length}
                  </span>
                  <button
                    type="button"
                    disabled={currentSlide >= slides.length - 1}
                    onClick={() => setCurrentSlide((c) => Math.min(slides.length - 1, c + 1))}
                    className="rounded-lg border border-slate-300 p-2 disabled:opacity-40 dark:border-slate-700"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={exportPptToPdf}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Export Deck to PDF
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
                <div className="bg-gradient-to-r from-slate-900 to-blue-700 px-6 py-5 text-white">
                  <h2 className="text-xl font-bold">{slides[currentSlide].title}</h2>
                </div>
                <div className="min-h-[240px] space-y-2.5 p-6">
                  {slides[currentSlide].lines.length > 0 ? (
                    slides[currentSlide].lines.map((line, i) => (
                      <p key={i} className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        • {line}
                      </p>
                    ))
                  ) : (
                    <p className="text-sm italic text-slate-400">Title-only or visual slide</p>
                  )}
                </div>
                {slides[currentSlide].notes && (
                  <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    <span className="font-semibold">Speaker Notes:</span> {slides[currentSlide].notes}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Text to DOCX/PDF Converter */}
          {plainInput && (
            <div className="space-y-4">
              <textarea
                rows={10}
                value={plainInput}
                onChange={(e) => setPlainInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={exportPlainTextToDocx}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Convert to Word (.docx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
                    const lines = doc.splitTextToSize(plainInput, 500) as string[];
                    doc.text(lines, 48, 56);
                    doc.save(`${fileName.replace(/\.[^.]+$/, '') || 'document'}.pdf`);
                    notify('Converted to PDF!', 'success');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Convert to PDF
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
