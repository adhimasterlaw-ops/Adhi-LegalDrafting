import React, { useState, useRef, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';
import {
  Eye,
  Edit3,
  Columns2,
  FileText,
  FileDown,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  Heading2,
  Bold,
  BookMarked,
  Loader2,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Globe,
  ExternalLink,
  AlertTriangle,
  Lock,
  Scissors,
  Sparkles,
  FileType,
  Braces,
} from 'lucide-react';
import { ExecutiveBriefModal } from '../ExecutiveBriefModal';
import { useAppTheme } from '../../context/ThemeContext';
import { GroundedSourceItem } from '../../types';
import {
  exportTelaahanStafToDocx,
  exportTelaahanStafToPdf,
  exportToPlainText,
  exportToStructuredJson,
} from '../../utils/documentExporter';
import {
  countTelaahanStafCitations,
  countTelaahanStafPlaceholders,
  countTelaahanAnalysisWords,
  extractTelaahanStafSubject,
} from '../../services/telaahanStafService';

type EditorViewMode = 'preview' | 'edit' | 'split';
type DocFontFamily = 'arial' | 'times';

const JUSTITIA_LOGO_URL = '/assets/aistudio/Justice__Small__854bff18.png';

interface TelaahanStafDocumentEditorProps {
  markdown: string;
  originalAiMarkdown: string;
  onMarkdownChange: (val: string) => void;
  onResetToAi: () => void;
  isDirty: boolean;
  isStreaming: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  groundedSources?: GroundedSourceItem[];
  groundingMode?: 'google-search' | 'quota-fallback' | 'closed-mode';
  groundingNotice?: string;
}

function extractPlainNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainNodeText).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractPlainNodeText(props.children);
  }
  return '';
}

function preprocessInlineMarkers(text: string): string {
  return (text || '')
    .replace(
      /(?<!`)(\[(?:Sumber|Perlu klarifikasi|Memerlukan verifikasi)[^\]]+\])(?!`)/gi,
      '`$1`'
    )
    .replace(/(?<!`)(\[\.{3}\])(?!`)/g, '`[...]`');
}

interface PreviewSections {
  identityRows: Array<{ label: string; value: string }>;
  bodyMarkdown: string;
  signatureLines: string[];
  appendixMarkdown: string;
}

function splitTelaahanForPreview(markdown: string): PreviewSections {
  const normalized = (markdown || '').replace(/\r\n/g, '\n');

  let signatureLines: string[] = [];
  let withoutSig = normalized;
  const sigMatch = normalized.match(/<!--\s*TTD_START\s*-->([\s\S]*?)<!--\s*TTD_END\s*-->/i);
  if (sigMatch) {
    signatureLines = sigMatch[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => !/^\[Ruang Tanda Tangan\]$/i.test(l));
    withoutSig =
      normalized.slice(0, sigMatch.index).trimEnd() +
      '\n\n' +
      normalized.slice((sigMatch.index ?? 0) + sigMatch[0].length).trimStart();
  }

  let mainPart = withoutSig;
  let appendixMarkdown = '';
  const appMatch = withoutSig.match(
    /(?:\n---\s*\n+)?^\s*#{1,3}\s*LAMPIRAN\s+REFERENSI\s+SITASI\b/im
  );
  if (appMatch && appMatch.index !== undefined) {
    mainPart = withoutSig.slice(0, appMatch.index).trimEnd();
    appendixMarkdown = withoutSig
      .slice(appMatch.index)
      .replace(/^\s*---\s*/, '')
      .trim();
  }

  const lines = mainPart.split('\n');
  const identityRows: Array<{ label: string; value: string }> = [];
  const bodyLines: string[] = [];
  let identityDone = false;

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^#\s+TELAAHAN\s+STAF\s*$/i.test(t)) continue;

    if (!identityDone && t.startsWith('|') && t.endsWith('|')) {
      const tbl: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tbl.push(lines[i].trim());
        i++;
      }
      i--;
      const rows = tbl.filter((l) => !/^[\|\s\-:]+$/.test(l));
      const pairs: Array<{ label: string; value: string }> = [];
      for (const r of rows) {
        const cols = r.split('|').slice(1, -1).map((c) => c.trim());
        if (cols.length >= 2) {
          const lbl = cols[0].replace(/\*\*/g, '').replace(/\*/g, '').trim();
          const val = cols[1].replace(/\*\*/g, '').replace(/\*/g, '').replace(/^:\s*/, '').trim();
          if (/^(kepada|dari|tanggal|nomor|sifat|lampiran|hal)/i.test(lbl)) {
            pairs.push({ label: lbl, value: val || '[...]' });
          }
        }
      }
      if (pairs.length >= 3) {
        identityRows.push(...pairs);
        identityDone = true;
        if (i + 1 < lines.length && /^(\-{3,}|\*{3,}|_{3,})$/.test(lines[i + 1].trim())) {
          i++;
        } else if (
          i + 2 < lines.length &&
          !lines[i + 1].trim() &&
          /^(\-{3,}|\*{3,}|_{3,})$/.test(lines[i + 2].trim())
        ) {
          i += 2;
        }
        continue;
      }
      bodyLines.push(...tbl);
      continue;
    }

    bodyLines.push(lines[i]);
  }

  return {
    identityRows,
    bodyMarkdown: preprocessInlineMarkers(bodyLines.join('\n').trim()),
    signatureLines,
    appendixMarkdown: preprocessInlineMarkers(appendixMarkdown),
  };
}

export const TelaahanStafDocumentEditor: React.FC<TelaahanStafDocumentEditorProps> = ({
  markdown,
  originalAiMarkdown,
  onMarkdownChange,
  onResetToAi,
  isDirty,
  isStreaming,
  isFullscreen,
  onToggleFullscreen,
  groundedSources = [],
  groundingMode,
  groundingNotice,
}) => {
  const { theme, isLight } = useAppTheme();
  const [viewMode, setViewMode] = useState<EditorViewMode>('preview');
  const [fontFamily, setFontFamily] = useState<DocFontFamily>('arial');
  const [isExporting, setIsExporting] = useState<'docx' | 'pdf' | 'txt' | 'json' | null>(null);
  const [isBriefModalOpen, setIsBriefModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const hasContent = markdown.trim().length > 0;
  const wordCount = useMemo(
    () => (hasContent ? markdown.trim().split(/\s+/).filter(Boolean).length : 0),
    [markdown, hasContent]
  );
  const analysisWordCount = useMemo(
    () => countTelaahanAnalysisWords(markdown),
    [markdown]
  );
  const citationCount = useMemo(() => countTelaahanStafCitations(markdown), [markdown]);
  const placeholderCount = useMemo(() => countTelaahanStafPlaceholders(markdown), [markdown]);
  const sections = useMemo(() => splitTelaahanForPreview(markdown), [markdown]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (isStreaming && previewRef.current && viewMode !== 'edit') {
      previewRef.current.scrollTop = previewRef.current.scrollHeight;
    }
  }, [markdown, isStreaming, viewMode]);

  const buildSafeFilename = (ext: 'docx' | 'pdf' | 'txt' | 'json') => {
    const subj = extractTelaahanStafSubject(markdown)
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return `Telaahan_Staf_${subj || 'ADHI'}.${ext}`;
  };

  const handleExportDocx = async () => {
    if (!hasContent) return;
    setIsExporting('docx');
    try {
      await exportTelaahanStafToDocx(markdown, {
        filename: buildSafeFilename('docx'),
        fontFamily,
        logoUrl: JUSTITIA_LOGO_URL,
      });
      setToast({
        type: 'success',
        message: 'Dokumen Word (.docx) Telaahan Staf berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Telaahan Staf ke Word (.docx).',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!hasContent) return;
    setIsExporting('pdf');
    try {
      await exportTelaahanStafToPdf(markdown, {
        filename: buildSafeFilename('pdf'),
        fontFamily,
        logoUrl: JUSTITIA_LOGO_URL,
      });
      setToast({
        type: 'success',
        message: 'Dokumen PDF (.pdf) Telaahan Staf siap cetak berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Telaahan Staf ke PDF (.pdf).',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportTxt = async () => {
    if (!hasContent) return;
    setIsExporting('txt');
    try {
      await exportToPlainText(markdown, {
        filename: buildSafeFilename('txt'),
        documentCategory: 'telaahan_staf',
        headerTitle: 'TELAAHAN STAF',
        headerSubtitle: 'NASKAH DINAS RESMI • SISTEMATIKA 6 POIN BAKU',
        headerBasis: 'Permendagri No. 1 Tahun 2023 & Perbup Badung No. 71 Tahun 2024',
      });
      setToast({
        type: 'success',
        message: 'Naskah Plain Text (.txt) Telaahan Staf berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Telaahan Staf ke Plain Text (.txt).',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportJson = async () => {
    if (!hasContent) return;
    setIsExporting('json');
    try {
      await exportToStructuredJson(markdown, {
        filename: buildSafeFilename('json'),
        title: `Telaahan Staf — ${extractTelaahanStafSubject(markdown) || 'ADHI LEXIA'}`,
        documentCategory: 'telaahan_staf',
        subType: fontFamily,
        theme,
        groundedSources,
        metadata: {
          fontFamily,
          groundingMode: groundingMode || 'default',
          analysisWordCount,
          citationCount,
          placeholderCount,
        },
      });
      setToast({
        type: 'success',
        message: 'Data Structured JSON (.json) Telaahan Staf berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Telaahan Staf ke Structured JSON (.json).',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleCopy = async () => {
    if (!hasContent) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setToast({ type: 'success', message: 'Naskah Telaahan Staf berhasil disalin.' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setToast({ type: 'error', message: 'Gagal menyalin teks ke clipboard.' });
    }
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      onMarkdownChange(`${markdown}\n${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end) || placeholder;
    const next = markdown.slice(0, start) + before + selected + after + markdown.slice(end);
    onMarkdownChange(next);
    setTimeout(() => {
      el.focus();
      const cursor = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursor, cursor);
    }, 10);
  };

  const paperFontStyle: React.CSSProperties = {
    fontFamily:
      fontFamily === 'times'
        ? "'Times New Roman', Times, serif"
        : "Arial, 'Helvetica Neue', sans-serif",
  };

  const markdownComponents: Components = {
    h2: ({ children }) => (
      <h2 className="text-[13px] sm:text-sm font-bold mt-5 mb-2 text-[#090D16]">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-xs sm:text-[13px] font-bold mt-3.5 mb-1.5 text-[#090D16]">
        {children}
      </h3>
    ),
    p: ({ children }) => (
      <p className="text-xs sm:text-[13px] leading-relaxed mb-2.5 text-justify text-[#0F172A] opacity-100">
        {children}
      </p>
    ),
    ul: ({ children }) => (
      <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px] leading-relaxed mb-2.5 text-justify text-[#0F172A] opacity-100">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-[13px] leading-relaxed mb-2.5 text-justify text-[#0F172A] opacity-100">
        {children}
      </ol>
    ),
    strong: ({ children }) => (
      <strong className="font-bold text-[#090D16]">{children}</strong>
    ),
    blockquote: ({ children }) => (
      <div
        role="alert"
        className="rounded-xl border px-3.5 py-2.5 my-3 text-xs flex items-start gap-2 bg-amber-50 border-amber-300 text-[#0F172A]"
      >
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
        <div className="leading-relaxed [&_p]:mb-0 [&_p]:text-left [&_p]:text-inherit">
          {children}
        </div>
      </div>
    ),
    code: ({ children }) => {
      const txt = extractPlainNodeText(children);
      const isPlaceholder = txt.trim() === '[...]';
      const isVerify = /perlu klarifikasi|memerlukan verifikasi/i.test(txt);
      const isCitation = /sumber:/i.test(txt);
      if (isPlaceholder || isVerify) {
        return (
          <span
            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded text-[10px] font-semibold font-sans border align-baseline bg-amber-50 text-amber-950 border-amber-300"
            title={isPlaceholder ? 'Data perlu dilengkapi sebelum dicetak' : undefined}
          >
            {txt}
          </span>
        );
      }
      if (isCitation) {
        return (
          <span className="inline px-1.5 py-0.5 mx-0.5 rounded text-[10px] font-semibold font-sans border bg-emerald-50 text-[#065F46] border-emerald-300">
            {txt}
          </span>
        );
      }
      return (
        <code className="px-1 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-[#0F172A] border border-slate-200">
          {children}
        </code>
      );
    },
    table: ({ children }) => (
      <div className="legal-table-scroll-wrapper my-3 block w-full overflow-x-auto rounded-lg border border-slate-300 bg-white">
        <table className="w-full table-auto border-collapse text-[13px]">{children}</table>
      </div>
    ),
    thead: ({ children }) => (
      <thead
        className={
          theme === 'amber-crimson'
            ? 'bg-[#4c0519] text-white'
            : 'bg-[#0F172A] text-white'
        }
      >
        {children}
      </thead>
    ),
    th: ({ children }) => (
      <th className="px-[10px] py-[8px] text-[13px] text-left font-bold border border-slate-700 text-white break-words whitespace-normal">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-[10px] py-[8px] text-[13px] border border-slate-300 align-top leading-relaxed bg-white text-[#0F172A] break-words whitespace-normal">
        {children}
      </td>
    ),
  };

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col overflow-hidden transition-colors duration-200 ${
        isFullscreen ? 'min-h-[82vh]' : 'min-h-[660px] lg:h-[calc(100vh-148px)] lg:max-h-[940px]'
      } ${
        isLight
          ? 'bg-white border-slate-300 shadow-slate-200/80'
          : theme === 'amber-crimson'
          ? 'bg-[#121622] border-[#3B2836]'
          : 'bg-slate-900/95 border-slate-800'
      }`}
    >
      {/* Top Toolbar */}
      <div
        className={`px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 transition-colors ${
          isLight
            ? 'bg-slate-50 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#17121E] border-[#3B2836]'
            : 'bg-slate-950/70 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {/* View mode switch */}
          <div
            className={`inline-flex rounded-lg border p-0.5 ${
              isLight
                ? 'bg-white border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#0F131F] border-[#3B2836]'
                : 'bg-slate-900 border-slate-700'
            }`}
          >
            {(
              [
                { id: 'preview' as EditorViewMode, label: 'Pratinjau', icon: Eye },
                { id: 'edit' as EditorViewMode, label: 'Edit', icon: Edit3 },
                { id: 'split' as EditorViewMode, label: 'Split', icon: Columns2 },
              ]
            ).map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-emerald-700 text-white'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-700 text-amber-100'
                        : 'bg-emerald-600 text-white'
                      : isLight
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Font family switch: Arial / Times New Roman */}
          <div
            className={`inline-flex rounded-lg border p-0.5 text-[10px] font-bold ${
              isLight
                ? 'bg-white border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#0F131F] border-[#3B2836]'
                : 'bg-slate-900 border-slate-700'
            }`}
            title="Pilih huruf resmi Tata Naskah Dinas (Arial / Times New Roman)"
          >
            <button
              type="button"
              onClick={() => setFontFamily('arial')}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                fontFamily === 'arial'
                  ? isLight
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-700 text-white'
                  : isLight
                  ? 'text-slate-600'
                  : 'text-slate-400'
              }`}
            >
              Arial
            </button>
            <button
              type="button"
              onClick={() => setFontFamily('times')}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                fontFamily === 'times'
                  ? isLight
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-700 text-white'
                  : isLight
                  ? 'text-slate-600'
                  : 'text-slate-400'
              }`}
            >
              Times
            </button>
          </div>

          <div
            className={`hidden md:flex items-center gap-2 text-[11px] font-medium tabular-nums ${
              isLight ? 'text-slate-600' : 'text-slate-400'
            }`}
          >
            <span>{wordCount} kata</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              {citationCount} sitasi
            </span>
            {placeholderCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={isLight ? 'text-amber-700 font-semibold' : 'text-amber-300 font-semibold'}
                  title="Jumlah tanda placeholder [...] yang perlu dilengkapi"
                >
                  {placeholderCount} isian [...]
                </span>
              </>
            )}
            {groundingMode && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    groundingMode === 'closed-mode'
                      ? isLight
                        ? 'text-amber-800'
                        : 'text-amber-300'
                      : isLight
                      ? 'text-emerald-800'
                      : 'text-emerald-300'
                  }`}
                >
                  {groundingMode === 'closed-mode' ? (
                    <>
                      <Lock className="w-3 h-3" />
                      Mode Tertutup
                    </>
                  ) : (
                    <>
                      <Globe className="w-3 h-3" />
                      Terverifikasi Web
                    </>
                  )}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Actions + Export Word & PDF */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {isDirty && originalAiMarkdown && (
            <button
              type="button"
              onClick={onResetToAi}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-amber-950/50 hover:bg-amber-900/60 text-amber-300 border-amber-500/40'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              Reset AI
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!hasContent}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
              isLight
                ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#1D1827] hover:bg-rose-950/50 text-slate-200 border-[#4A2536]'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
            }`}
            title="Salin naskah Telaahan Staf"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">{copied ? 'Disalin' : 'Salin'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportDocx}
            disabled={!hasContent || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
              isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-blue-950/70 hover:bg-blue-900 text-blue-200 border-blue-600/50'
            }`}
            title="Export to Word (.docx)"
          >
            {isExporting === 'docx' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>Export Word (.docx)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBriefModalOpen(true)}
            disabled={!hasContent || isStreaming}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300'
                : 'bg-indigo-950/70 hover:bg-indigo-900 text-indigo-200 border-indigo-500/50'
            }`}
            title="Ekspor Ringkasan Eksekutif 1 halaman khusus pimpinan instansi dan kepala daerah"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ringkasan 1 Hal.</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={!hasContent || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-red-50 hover:bg-red-100 text-red-800 border-red-300'
                : 'bg-rose-950/70 hover:bg-rose-900 text-rose-200 border-rose-600/50'
            }`}
            title="Export to PDF (.pdf)"
          >
            {isExporting === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            <span>Export PDF (.pdf)</span>
          </button>

          <button
            type="button"
            onClick={handleExportTxt}
            disabled={!hasContent || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-emerald-950/70 hover:bg-emerald-900 text-emerald-200 border-emerald-600/50'
            }`}
            title="Export Plain Text (.txt)"
          >
            {isExporting === 'txt' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileType className="w-3.5 h-3.5" />
            )}
            <span>.TXT</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={!hasContent || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-amber-950/70 hover:bg-amber-900 text-amber-200 border-amber-600/50'
            }`}
            title="Export Structured JSON (.json)"
          >
            {isExporting === 'json' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Braces className="w-3.5 h-3.5" />
            )}
            <span>.JSON</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`hidden lg:inline-flex items-center p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title={isFullscreen ? 'Keluar layar penuh' : 'Perluas Document Editor'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`px-4 py-2 border-b text-xs flex items-center justify-between gap-2 shrink-0 ${
            toast.type === 'success'
              ? isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : isLight
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[11px] font-bold underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Markdown Edit Toolbar */}
      {(viewMode === 'edit' || viewMode === 'split') && (
        <div
          className={`px-3 py-1.5 border-b flex items-center gap-1 flex-wrap shrink-0 ${
            isLight
              ? 'bg-slate-100/80 border-slate-200'
              : theme === 'amber-crimson'
              ? 'bg-[#0F131F] border-[#3B2836]'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          {[
            { label: 'Bagian (H2)', icon: Heading2, action: () => insertSnippet('\n## ', '\n', 'VI. Saran') },
            { label: 'Tebal', icon: Bold, action: () => insertSnippet('**', '**', 'teks penting') },
            {
              label: 'Sitasi',
              icon: BookMarked,
              action: () => insertSnippet('[Sumber: ', ']', 'Permendagri No. 1 Tahun 2023'),
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={tool.action}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  isLight
                    ? 'text-slate-700 hover:bg-white border border-transparent hover:border-slate-300'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3 h-3" />
                {tool.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Content Area */}
      <div
        className={`flex-1 min-h-0 min-w-0 ${
          viewMode === 'split'
            ? 'grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-300/40'
            : 'flex flex-col'
        }`}
      >
        {(viewMode === 'edit' || viewMode === 'split') && (
          <textarea
            ref={textareaRef}
            value={markdown}
            onChange={(e) => onMarkdownChange(e.target.value)}
            placeholder="Naskah resmi TELAAHAN STAF akan muncul otomatis saat Anda mengirim arahan di panel kiri, atau ketik/sunting langsung di sini..."
            className="w-full min-w-0 flex-1 p-4 font-mono text-xs leading-relaxed outline-none resize-none overflow-y-auto bg-white text-[#0F172A] placeholder:text-slate-400"
          />
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            ref={previewRef}
            className={`flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 ${
              isLight
                ? 'bg-slate-100/80'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0E18]'
                : 'bg-slate-950/60'
            }`}
          >
            {/* Always-White Official Paper Sheet */}
            <div
              style={paperFontStyle}
              className="max-w-3xl mx-auto min-w-0 rounded-xl border border-slate-300 bg-white text-[#0F172A] shadow-lg px-6 sm:px-11 py-7 sm:py-9 transition-colors"
            >
              {/* Kop Ringkas & Judul TELAAHAN STAF */}
              <div className="text-center mb-5">
                <img
                  src={JUSTITIA_LOGO_URL}
                  alt="Logo Justitia"
                  referrerPolicy="no-referrer"
                  className="w-[2.2cm] h-[2.2cm] mx-auto mb-2 object-contain"
                />
                <h1 className="text-base sm:text-lg font-bold tracking-wider uppercase text-[#090D16]">
                  TELAAHAN STAF
                </h1>
              </div>

              {hasContent ? (
                <article>
                  {/* Blok Identitas Naskah (Tabel Tanpa Garis, rata titik dua) */}
                  {sections.identityRows.length > 0 && (
                    <div className="pb-3.5 mb-4 border-b-2 border-slate-900">
                      <table className="w-full border-collapse text-xs sm:text-[13px]">
                        <tbody>
                          {sections.identityRows.map((row, idx) => (
                            <tr key={`id-${idx}`}>
                              <td className="py-0.5 pr-2 font-bold align-top w-[122px] sm:w-[138px] text-[#090D16]">
                                {row.label}
                              </td>
                              <td className="py-0.5 px-1.5 font-bold align-top w-4 text-center text-[#090D16]">
                                :
                              </td>
                              <td
                                className={`py-0.5 pl-1 align-top text-justify ${
                                  row.value === '[...]'
                                    ? 'text-[#92400E] font-semibold'
                                    : 'text-[#0F172A]'
                                }`}
                              >
                                {row.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Sistematika Baku 6 Poin Utama */}
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {sections.bodyMarkdown}
                  </ReactMarkdown>

                  {isStreaming && (
                    <span className="inline-block w-2 h-4 ml-1 align-middle animate-pulse bg-[#064E3B]" />
                  )}

                  {/* Blok Penandatanganan Resmi (rata kanan) */}
                  {sections.signatureLines.length > 0 && (
                    <div className="mt-8 flex justify-end">
                      <div className="w-full sm:w-[54%] text-xs sm:text-[13px] leading-snug space-y-0.5">
                        {sections.signatureLines.map((line, idx) => {
                          if (!line) {
                            return <div key={`sig-gap-${idx}`} className="h-12" />;
                          }
                          const clean = line.replace(/\*\*/g, '');
                          const isBold = /^\*\*.+\*\*$/.test(line);
                          return (
                            <div
                              key={`sig-${idx}`}
                              className={`${
                                isBold ? 'font-bold underline underline-offset-2 text-[#090D16]' : 'text-[#0F172A]'
                              }`}
                            >
                              {clean}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Pemisah Cetak & Lampiran Referensi Sitasi */}
                  {sections.appendixMarkdown && (
                    <div className="mt-10 pt-2">
                      <div className="flex items-center gap-2 text-[10px] font-sans font-semibold uppercase tracking-wider mb-3 text-[#1E293B]">
                        <Scissors className="w-3.5 h-3.5 shrink-0" />
                        <div className="flex-1 border-t border-dashed border-slate-400" />
                        <span className="shrink-0">
                          Batas Cetak Naskah Tanda Tangan · Lampiran Catatan Kaki
                        </span>
                        <div className="flex-1 border-t border-dashed border-slate-400" />
                      </div>
                      <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 sm:p-5 text-[#0F172A]">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={markdownComponents}
                        >
                          {sections.appendixMarkdown}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}

                  {/* Grounded Citations Card */}
                  {groundedSources.length > 0 && (
                    <div className="mt-5 rounded-xl border border-emerald-300 bg-emerald-50/75 p-4 space-y-2.5 font-sans">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#065F46]">
                        <Globe className="w-4 h-4 shrink-0" />
                        <span>Sumber Regulasi Terverifikasi (JDIH / BPK)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {groundedSources.map((src, idx) => (
                          <a
                            key={`ts-doc-src-${idx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-start justify-between gap-2 p-2.5 rounded-lg border text-xs transition-colors bg-white hover:bg-emerald-100/70 border-emerald-300 text-[#0F172A]"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[11px] leading-snug line-clamp-2 text-[#090D16]">
                                {src.title}
                              </div>
                              {src.domain && (
                                <div className="text-[10px] mt-0.5 text-[#065F46] font-medium">
                                  {src.domain}
                                </div>
                              )}
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#065F46]" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {(groundingMode === 'quota-fallback' || groundingMode === 'closed-mode') &&
                    groundingNotice && (
                      <div
                        className={`mt-4 rounded-xl border px-3.5 py-2.5 text-[11px] font-sans flex items-start gap-2 ${
                          groundingMode === 'closed-mode'
                            ? 'bg-slate-100 border-slate-300 text-[#0F172A]'
                            : 'bg-amber-50 border-amber-300 text-amber-950'
                        }`}
                      >
                        {groundingMode === 'closed-mode' ? (
                          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        )}
                        <span className="leading-relaxed">{groundingNotice}</span>
                      </div>
                    )}
                </article>
              ) : (
                <div className="py-12 text-center space-y-3 font-sans">
                  <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border bg-slate-100 border-slate-300 text-[#064E3B]">
                    <ClipboardList className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <p className="text-sm font-bold text-[#090D16]">
                      Menunggu Bahan Telaahan Staf
                    </p>
                    <p className="text-xs leading-relaxed text-[#1E293B]">
                      Naskah resmi <strong>TELAAHAN STAF</strong> (Blok Identitas Tanpa Garis, I.
                      Persoalan s.d. VI. Saran, Blok Tanda Tangan, serta Lampiran Referensi Sitasi
                      terpisah) sesuai <strong>Permendagri No. 1/2023</strong> &amp;{' '}
                      <strong>Perbup Badung No. 71/2024</strong> akan tampil secara{' '}
                      <em>live streaming</em> di sini.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Word Counter Bar */}
      <div
        className={`px-3.5 py-1.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px] font-medium tabular-nums transition-colors ${
          isLight
            ? 'bg-slate-50 border-slate-200 text-slate-600'
            : theme === 'amber-crimson'
            ? 'bg-[#17121E] border-[#3B2836] text-slate-300'
            : 'bg-slate-950/70 border-slate-800 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          <span>
            Total Kata:{' '}
            <strong className={isLight ? 'text-slate-900' : 'text-slate-100'}>
              {wordCount}
            </strong>{' '}
            kata
          </span>
          <span aria-hidden="true" className="opacity-50 px-1">
            |
          </span>
          <span>
            Bagian Analisis:{' '}
            <strong
              className={
                analysisWordCount >= 700
                  ? isLight
                    ? 'text-emerald-700'
                    : 'text-emerald-400'
                  : hasContent && analysisWordCount > 0 && !isStreaming
                  ? isLight
                    ? 'text-amber-700'
                    : 'text-amber-300'
                  : isLight
                  ? 'text-slate-900'
                  : 'text-slate-100'
              }
            >
              ±{analysisWordCount}
            </strong>{' '}
            kata
          </span>
        </div>
        <span
          className={`text-[10px] ${
            isLight ? 'text-slate-500' : 'text-slate-500'
          }`}
        >
          Target IV. Analisis: ±800 kata (5 Sub-Dimensi)
        </span>
      </div>

      <ExecutiveBriefModal
        isOpen={isBriefModalOpen}
        onClose={() => setIsBriefModalOpen(false)}
        moduleType="telaahan_staf"
        documentMarkdown={markdown}
        contextLabel={`Telaahan Staf — ${extractTelaahanStafSubject(markdown)}`}
        defaultFilenameBase={`Telaahan_Staf_${extractTelaahanStafSubject(markdown)}`}
      />
    </div>
  );
};
