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
  Heading3,
  Bold,
  Quote,
  BookMarked,
  Loader2,
  Scale,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Globe,
  ExternalLink,
  AlertTriangle,
  Lock,
  FileType,
  Braces,
  PlusCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { ExecutiveBriefModal } from '../ExecutiveBriefModal';
import { useAppTheme } from '../../context/ThemeContext';
import { GroundedSourceItem, LegalOpinionMethod } from '../../types';
import {
  exportToDocx,
  exportLegalOpinionToPdf,
  exportToPlainText,
  exportToStructuredJson,
} from '../../utils/documentExporter';
import {
  countLegalOpinionCitations,
  countLegalOpinionAnalysisWords,
  extractLegalOpinionTitle,
} from '../../services/legalOpinionService';
import {
  applyDevilAdvocateCorrections,
  hasIncompleteDocumentPlaceholders,
  runDevilAdvocateAudit,
} from '../../services/devilAdvocateService';

type EditorViewMode = 'preview' | 'edit' | 'split';

const JUSTITIA_LOGO_URL = '/assets/aistudio/Justice__Small__854bff18.png';

interface LegalOpinionDocumentEditorProps {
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
  activeMethod?: LegalOpinionMethod;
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

function detectRiskBadge(text: string): 'KRITIS' | 'SEDANG' | 'MINOR' | 'SESUAI' | null {
  const cleaned = text.replace(/[\*\[\]\_\(\):]/g, '').trim().toUpperCase();
  if (cleaned === 'KRITIS' || cleaned === 'TINGGI') return 'KRITIS';
  if (cleaned === 'SEDANG' || cleaned === 'MENENGAH') return 'SEDANG';
  if (cleaned === 'MINOR' || cleaned === 'RENDAH') return 'MINOR';
  if (cleaned === 'SESUAI' || cleaned === 'AMAN') return 'SESUAI';
  return null;
}

/**
 * Mengubah tag `[Sumber: ...]` dan `[Perlu klarifikasi ...]` menjadi inline code agar
 * dirender sebagai sitasi berbingkai rapi tanpa merusak Markdown tabel atau ekspor DOCX/PDF.
 */
function preprocessCitationsForPreview(markdown: string): string {
  return (markdown || '').replace(
    /(?<!`)(\[(?:Sumber|Perlu klarifikasi|Memerlukan verifikasi)[^\]]+\])(?!`)/gi,
    '`$1`'
  );
}

export const LegalOpinionDocumentEditor: React.FC<LegalOpinionDocumentEditorProps> = ({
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
  activeMethod = 'FIRAC',
}) => {
  const { theme, isLight } = useAppTheme();
  const [viewMode, setViewMode] = useState<EditorViewMode>('preview');
  const [isExporting, setIsExporting] = useState<'docx' | 'pdf' | 'txt' | 'json' | null>(null);
  const [isBriefModalOpen, setIsBriefModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isDevilAdvocateRunning, setIsDevilAdvocateRunning] = useState(false);
  const [isApplyingCorrections, setIsApplyingCorrections] = useState(false);
  const [devilAdvocateResult, setDevilAdvocateResult] = useState<{
    markdown: string;
    model: string;
    inserted: boolean;
    applied?: boolean;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const devilAdvocatePanelRef = useRef<HTMLDivElement>(null);

  const hasContent = markdown.trim().length > 0;
  const isDocumentIncomplete =
    !hasContent || isStreaming || hasIncompleteDocumentPlaceholders(markdown);
  const isExportLocked = isDocumentIncomplete || isApplyingCorrections;
  const wordCount = useMemo(
    () => (hasContent ? markdown.trim().split(/\s+/).filter(Boolean).length : 0),
    [markdown, hasContent]
  );
  const analysisWordCount = useMemo(
    () => countLegalOpinionAnalysisWords(markdown, activeMethod),
    [markdown, activeMethod]
  );
  const citationCount = useMemo(() => countLegalOpinionCitations(markdown), [markdown]);
  const previewMarkdown = useMemo(() => preprocessCitationsForPreview(markdown), [markdown]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!hasContent || isStreaming) {
      setDevilAdvocateResult(null);
    }
  }, [hasContent, isStreaming]);

  // Saat streaming berlangsung, otomatis gulir lembut ke bagian bawah dokumen
  useEffect(() => {
    if (isStreaming && previewRef.current && viewMode !== 'edit') {
      previewRef.current.scrollTop = previewRef.current.scrollHeight;
    }
  }, [markdown, isStreaming, viewMode]);

  const buildSafeFilename = (ext: 'docx' | 'pdf' | 'txt' | 'json') => {
    const title = extractLegalOpinionTitle(markdown)
      .replace(/^PENDAPAT HUKUM\s*(\(LEGAL OPINION\))?\s*(TENTANG)?\s*/i, '')
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return `Legal_Opinion_${title || 'ADHI'}.${ext}`;
  };

  const handleExportDocx = async () => {
    if (!hasContent) return;
    setIsExporting('docx');
    try {
      await exportToDocx(markdown, {
        filename: buildSafeFilename('docx'),
        documentCategory: 'legal_opinion',
        logoUrl: JUSTITIA_LOGO_URL,
        headerTitle: 'PENDAPAT HUKUM (LEGAL OPINION)',
        headerSubtitle: 'KONSULTASI YURIDIS & ANALISIS HUKUM • STRICT ANTI-HALLUCINATION',
        headerBasis: `Citation Grounded • Format Standar Profesi Hukum (${activeMethod})`,
        runningHeader: 'ADHI LEXIA • PENDAPAT HUKUM (LEGAL OPINION)',
      });
      setToast({
        type: 'success',
        message: 'Dokumen Word (.docx) Legal Opinion berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Legal Opinion ke Word (.docx).',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!hasContent) return;
    setIsExporting('pdf');
    try {
      await exportLegalOpinionToPdf(markdown, {
        filename: buildSafeFilename('pdf'),
        logoUrl: JUSTITIA_LOGO_URL,
        headerTitle: 'PENDAPAT HUKUM (LEGAL OPINION)',
        headerSubtitle: 'KONSULTASI YURIDIS & ANALISIS HUKUM • STRICT ANTI-HALLUCINATION',
        headerBasis: `Citation Grounded • Format Standar Profesi Hukum (${activeMethod})`,
        footerLabel: 'ADHI LEXIA — Pendapat Hukum (Legal Opinion)',
      });
      setToast({
        type: 'success',
        message: 'Dokumen PDF (.pdf) Legal Opinion siap cetak berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Legal Opinion ke PDF (.pdf).',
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
        documentCategory: 'legal_opinion',
        headerTitle: 'PENDAPAT HUKUM (LEGAL OPINION)',
        headerSubtitle: `KONSULTASI YURIDIS & ANALISIS HUKUM • METODE ${activeMethod}`,
        headerBasis: 'Strict Anti-Hallucination • Citation Grounded • ADHI LEXIA',
      });
      setToast({
        type: 'success',
        message: 'Naskah Plain Text (.txt) Legal Opinion berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Legal Opinion ke Plain Text (.txt).',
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
        title: extractLegalOpinionTitle(markdown),
        documentCategory: 'legal_opinion',
        subType: activeMethod,
        theme,
        groundedSources,
        metadata: {
          method: activeMethod,
          groundingMode: groundingMode || 'default',
          analysisWordCount,
          citationCount,
        },
      });
      setToast({
        type: 'success',
        message: 'Data Structured JSON (.json) Legal Opinion berhasil diunduh.',
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengekspor Legal Opinion ke Structured JSON (.json).',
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
      setToast({ type: 'success', message: 'Naskah Legal Opinion berhasil disalin.' });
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

  const handleRunDevilAdvocate = async () => {
    if (isDocumentIncomplete || isDevilAdvocateRunning) return;
    setIsDevilAdvocateRunning(true);
    setDevilAdvocateResult(null);
    setTimeout(() => {
      devilAdvocatePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);

    try {
      const res = await runDevilAdvocateAudit({
        moduleType: 'legal_opinion',
        documentMarkdown: markdown,
        contextLabel: `Metode ${activeMethod}`,
      });
      setDevilAdvocateResult({
        markdown: res.critiqueMarkdown,
        model: res.model,
        inserted: false,
      });
      setTimeout(() => {
        devilAdvocatePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal menjalankan uji kelemahan analisis.',
      });
    } finally {
      setIsDevilAdvocateRunning(false);
    }
  };

  const handleInsertDevilAdvocate = () => {
    if (!devilAdvocateResult?.markdown?.trim() || isApplyingCorrections) return;
    const sectionBlock = `## 🛡️ CATATAN AUDIT KRITIS & UJI KELEMAHAN ANALISIS\n\n${devilAdvocateResult.markdown.trim()}`;
    const existingIdx = markdown.search(/\n?---\s*\n+##\s*🛡️\s*CATATAN AUDIT KRITIS/i);
    const baseMarkdown =
      existingIdx >= 0 ? markdown.slice(0, existingIdx).trimEnd() : markdown.trimEnd();
    onMarkdownChange(`${baseMarkdown}\n\n---\n\n${sectionBlock}\n`);
    setDevilAdvocateResult((prev) => (prev ? { ...prev, inserted: true } : prev));
    setToast({
      type: 'success',
      message: 'Catatan Audit Kritis berhasil disisipkan ke akhir naskah Legal Opinion.',
    });
  };

  const handleApplyDevilAdvocateCorrections = async () => {
    if (!devilAdvocateResult?.markdown?.trim() || isApplyingCorrections || isDocumentIncomplete) {
      return;
    }
    setIsApplyingCorrections(true);
    try {
      const res = await applyDevilAdvocateCorrections({
        moduleType: 'legal_opinion',
        documentMarkdown: markdown,
        critiqueMarkdown: devilAdvocateResult.markdown,
        contextLabel: `Metode ${activeMethod}`,
      });
      onMarkdownChange(res.revisedMarkdown);
      setDevilAdvocateResult((prev) => (prev ? { ...prev, applied: true } : prev));
      setToast({
        type: 'success',
        message:
          'Koreksi & kalimat penguat berhasil diterapkan ke naskah utama Legal Opinion. Dokumen siap ditinjau ulang atau diekspor.',
      });
      if (previewRef.current) {
        previewRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal menerapkan koreksi ke naskah utama.',
      });
    } finally {
      setIsApplyingCorrections(false);
    }
  };

  const markdownComponents: Components = {
    h1: ({ children }) => (
      <h1
        className="text-center font-bold text-base sm:text-lg leading-snug tracking-wide mt-2 mb-4 pb-2 border-b-2 border-slate-900 text-[#090D16]"
        style={{ fontFamily: "'Cinzel', 'Times New Roman', serif" }}
      >
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2
        className={`text-sm font-bold uppercase tracking-wide mt-6 mb-2.5 pb-1 border-b-2 ${
          theme === 'amber-crimson'
            ? 'text-[#92400E] border-amber-700/60'
            : 'text-[#064E3B] border-emerald-800/70'
        }`}
      >
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-xs sm:text-[13px] font-bold mt-4 mb-1.5 text-[#090D16]">
        {children}
      </h3>
    ),
    p: ({ children }) => (
      <p className="text-xs sm:text-[13px] leading-relaxed mb-2.5 text-justify text-[#0F172A] opacity-100">
        {children}
      </p>
    ),
    ul: ({ children }) => (
      <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px] leading-relaxed mb-2.5 text-[#0F172A] opacity-100">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-[13px] leading-relaxed mb-2.5 text-[#0F172A] opacity-100">
        {children}
      </ol>
    ),
    strong: ({ children }) => (
      <strong className="font-bold text-[#090D16]">{children}</strong>
    ),
    blockquote: ({ children }) => {
      const plain = extractPlainNodeText(children);
      const isOutdatedAlert = /catatan pembaruan regulasi|dicabut|tidak berlaku lagi|telah diubah oleh/i.test(plain);
      if (isOutdatedAlert) {
        return (
          <div
            role="alert"
            className="border-l-4 rounded-r-xl pl-3.5 pr-3.5 py-2.5 my-3.5 text-xs flex items-start gap-2.5 shadow-xs bg-amber-50 border-amber-600 text-amber-950 border border-amber-300"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
            <div className="leading-relaxed [&_p]:mb-0 [&_p]:text-left [&_p]:text-inherit">
              {children}
            </div>
          </div>
        );
      }
      return (
        <blockquote
          className={`border-l-4 pl-3.5 pr-3 py-2 my-3 rounded-r-lg text-xs italic text-[#0F172A] ${
            theme === 'amber-crimson'
              ? 'bg-amber-50/70 border-[#92400E]'
              : 'bg-slate-50 border-[#064E3B]'
          }`}
        >
          {children}
        </blockquote>
      );
    },
    code: ({ children }) => {
      const txt = extractPlainNodeText(children);
      const isClarify = /perlu klarifikasi|memerlukan verifikasi/i.test(txt);
      const isCitation = /sumber:/i.test(txt);
      if (isClarify) {
        return (
          <span className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded text-[10px] font-semibold font-sans border align-baseline bg-amber-50 text-amber-950 border-amber-300">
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
        <table className="audit-matrix-table w-full border-collapse text-[13px]">{children}</table>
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
    td: ({ children }) => {
      const txt = extractPlainNodeText(children);
      const badge = detectRiskBadge(txt);
      if (badge) {
        const badgeClass =
          badge === 'KRITIS'
            ? 'bg-red-100 text-red-900 border-red-400'
            : badge === 'SEDANG'
            ? 'bg-amber-100 text-amber-950 border-amber-400'
            : badge === 'MINOR'
            ? 'bg-sky-100 text-sky-950 border-sky-400'
            : 'bg-emerald-50 text-[#065F46] border-emerald-300';
        return (
          <td className="px-[10px] py-[8px] text-[13px] text-center border border-slate-300 align-middle bg-white break-words whitespace-normal">
            <span
              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${badgeClass}`}
            >
              {badge}
            </span>
          </td>
        );
      }
      return (
        <td className="px-[10px] py-[8px] text-[13px] border border-slate-300 align-top leading-relaxed bg-white text-[#0F172A] break-words whitespace-normal">
          {children}
        </td>
      );
    },
    hr: () => <hr className="my-4 border-slate-300" />,
  };

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col overflow-hidden transition-colors duration-200 ${
        isFullscreen ? 'min-h-[82vh]' : 'min-h-[640px] lg:h-[calc(100vh-148px)] lg:max-h-[920px]'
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
        {/* Left: View mode switcher */}
        <div className="flex items-center gap-2 flex-wrap">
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

          <button
            type="button"
            disabled={isDocumentIncomplete || isDevilAdvocateRunning}
            onClick={handleRunDevilAdvocate}
            title={
              isDocumentIncomplete
                ? 'Aktif setelah dokumen Legal Opinion selesai disusun 100%'
                : 'Uji ketahanan argumen hukum & cari celah PTUN/audit BPK'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
              isLight
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                : theme === 'amber-crimson'
                ? 'bg-amber-950/50 hover:bg-amber-900/60 text-amber-200 border-amber-500/40'
                : 'bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 border-amber-500/40'
            }`}
          >
            {isDevilAdvocateRunning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Menguji...</span>
              </>
            ) : (
              <span>🛡️ Uji Kelemahan Analisis</span>
            )}
          </button>

          <div
            className={`hidden sm:flex items-center gap-2 text-[10px] font-medium ${
              isLight ? 'text-slate-600' : 'text-slate-400'
            }`}
          >
            <span
              className={`font-bold ${
                isLight
                  ? 'text-emerald-800'
                  : theme === 'amber-crimson'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              Metode: {activeMethod}
            </span>
            <span aria-hidden="true">•</span>
            <span>{wordCount} kata</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              {citationCount} sitasi
            </span>
            {groundingMode && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                  groundingMode === 'closed-mode'
                    ? isLight
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                    : isLight
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {groundingMode === 'closed-mode' ? (
                  <>
                    <Lock className="w-2.5 h-2.5" />
                    Mode: Tertutup / Dokumen Internal
                  </>
                ) : (
                  <>
                    <Globe className="w-2.5 h-2.5" />
                    Mode: Terverifikasi Web (JDIH)
                  </>
                )}
              </span>
            )}
            {isStreaming && (
              <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                <Loader2 className="w-3 h-3 animate-spin" />
                Live Streaming
              </span>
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
              title="Kembalikan teks ke draf terakhir hasil AI"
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
            title="Salin teks Legal Opinion"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">{copied ? 'Disalin' : 'Salin'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBriefModalOpen(true)}
            disabled={isExportLocked}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300'
                : 'bg-indigo-950/70 hover:bg-indigo-900 text-indigo-200 border-indigo-500/50'
            }`}
            title={
              isExportLocked
                ? 'Terkunci hingga proses analisis Legal Opinion selesai 100%'
                : 'Ekspor Ringkasan Eksekutif 1 halaman khusus pimpinan instansi dan kepala daerah'
            }
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ringkasan 1 Hal.</span>
          </button>

          <button
            type="button"
            onClick={handleExportDocx}
            disabled={isExportLocked || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              isLight
                ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-blue-950/70 hover:bg-blue-900 text-blue-200 border-blue-600/50'
            }`}
            title={
              isExportLocked
                ? 'Terkunci hingga proses analisis Legal Opinion selesai 100%'
                : 'Export to Word (.docx)'
            }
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
            onClick={handleExportPdf}
            disabled={isExportLocked || isExporting !== null}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-red-50 hover:bg-red-100 text-red-800 border-red-300'
                : 'bg-rose-950/70 hover:bg-rose-900 text-rose-200 border-rose-600/50'
            }`}
            title={
              isExportLocked
                ? 'Terkunci hingga proses analisis Legal Opinion selesai 100%'
                : 'Export to PDF (.pdf)'
            }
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
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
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

      {/* Markdown Formatting Toolbar (Edit & Split modes) */}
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
            { label: 'H2', icon: Heading2, action: () => insertSnippet('\n## ', '\n', 'JUDUL BAGIAN') },
            { label: 'H3', icon: Heading3, action: () => insertSnippet('\n### ', '\n', 'Subjudul') },
            { label: 'Bold', icon: Bold, action: () => insertSnippet('**', '**', 'teks penting') },
            {
              label: 'Sitasi',
              icon: BookMarked,
              action: () => insertSnippet('[Sumber: ', ']', 'Pasal ... UU No. ... Tahun ...'),
            },
            {
              label: 'Catatan Kritis',
              icon: Quote,
              action: () =>
                insertSnippet('\n> **Catatan Kritis / Mitigasi:** ', '\n', 'Uraian risiko hukum'),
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

      {/* Body Area: Preview / Edit / Split */}
      <div
        className={`flex-1 min-h-0 min-w-0 ${
          viewMode === 'split' ? 'grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-300/40' : 'flex flex-col'
        }`}
      >
        {(viewMode === 'edit' || viewMode === 'split') && (
          <textarea
            ref={textareaRef}
            value={markdown}
            onChange={(e) => onMarkdownChange(e.target.value)}
            placeholder="Draf Pendapat Hukum (Legal Opinion) akan muncul otomatis saat Anda berkonsultasi di panel kiri, atau ketik langsung di sini..."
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
            {/* Always-White Paper Sheet */}
            <div className="legal-document-body max-w-3xl mx-auto min-w-0 rounded-xl border border-slate-300 bg-white text-[#0F172A] shadow-lg px-5 sm:px-9 py-6 sm:py-8 transition-colors">
              {/* Kop Resmi Legal Opinion dengan Logo Justitia 3x3 cm Terpusat */}
              <div className="text-center pb-4 mb-5 border-b-4 border-double border-slate-800">
                <img
                  src={JUSTITIA_LOGO_URL}
                  alt="Logo Justitia"
                  className="w-[3cm] h-[3cm] mx-auto mb-2.5 object-contain"
                />
                <div
                  className={`text-[10px] font-bold tracking-[0.2em] uppercase ${
                    theme === 'amber-crimson' ? 'text-[#92400E]' : 'text-[#064E3B]'
                  }`}
                >
                  ADHI LEXIA — ADHI LEGAL EXPERT &amp; INTELLIGENCE ASSISTANT
                </div>
                <div
                  className="text-base sm:text-lg font-bold tracking-wider uppercase mt-0.5 text-[#090D16]"
                  style={{ fontFamily: "'Cinzel', 'Times New Roman', serif" }}
                >
                  PENDAPAT HUKUM (LEGAL OPINION)
                </div>
                <div className="text-[10px] font-medium mt-1 text-[#1E293B]">
                  Strict Anti-Hallucination &bull; Citation Grounded &bull; Format Standar Profesi Hukum ({activeMethod})
                </div>
              </div>

              {hasContent ? (
                <article>
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {previewMarkdown}
                  </ReactMarkdown>
                  {isStreaming && (
                    <span className="inline-block w-2 h-4 ml-1 align-middle animate-pulse bg-[#064E3B]" />
                  )}

                  {/* Grounded Citations Card di bawah Bagian VI Daftar Sitasi & Referensi Hukum */}
                  {groundedSources.length > 0 && (
                    <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50/75 p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#065F46]">
                        <Globe className="w-4 h-4 shrink-0" />
                        <span>Sumber Regulasi Terverifikasi (JDIH / BPK)</span>
                      </div>
                      <p className="text-[11px] text-[#1E293B]">
                        Klik tautan di bawah ini untuk memverifikasi naskah asli dan status
                        keberlakuan peraturan langsung di portal resmi:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {groundedSources.map((src, idx) => (
                          <a
                            key={`doc-src-${idx}`}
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
                        className={`mt-5 rounded-xl border px-3.5 py-2.5 text-[11px] flex items-start gap-2 ${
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

                  {isDevilAdvocateRunning && (
                    <div
                      ref={devilAdvocatePanelRef}
                      className="mt-6 rounded-xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3.5 text-amber-950 flex items-center gap-3 font-sans shadow-xs"
                    >
                      <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
                      <span className="text-xs font-semibold">
                        Menguji ketahanan argumen &amp; mencari celah hukum...
                      </span>
                    </div>
                  )}

                  {!isDevilAdvocateRunning && devilAdvocateResult && (
                    <div
                      ref={devilAdvocatePanelRef}
                      className="mt-6 rounded-xl border-2 border-amber-300 bg-amber-50/95 p-4 sm:p-5 text-[#0F172A] shadow-sm font-sans"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-amber-300/80">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-extrabold uppercase tracking-wide text-amber-950">
                            🛡️ CATATAN AUDIT KRITIS &amp; UJI KELEMAHAN ANALISIS
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={handleApplyDevilAdvocateCorrections}
                            disabled={isApplyingCorrections || devilAdvocateResult.applied}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap"
                            title="Revisi otomatis Bagian IV & V serta selaraskan sitasi, istilah hukum, dan typo redaksional"
                          >
                            {isApplyingCorrections ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                <span>Menerapkan koreksi...</span>
                              </>
                            ) : (
                              <span>
                                {devilAdvocateResult.applied
                                  ? '✓ Koreksi Sudah Diterapkan'
                                  : '✨ Terapkan Koreksi ke Naskah Utama'}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleInsertDevilAdvocate}
                            disabled={devilAdvocateResult.inserted || isApplyingCorrections}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>
                              {devilAdvocateResult.inserted ? 'Sudah Disisipkan' : 'Sisipkan ke Naskah'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isApplyingCorrections}
                            onClick={() => setDevilAdvocateResult(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-amber-950 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tutup</span>
                          </button>
                        </div>
                      </div>
                      <div className="text-xs sm:text-[13px] leading-relaxed text-[#0F172A]">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                          {devilAdvocateResult.markdown}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </article>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border bg-slate-100 border-slate-300 text-[#064E3B]">
                    <Scale className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <p className="text-sm font-bold text-[#090D16]">
                      Menunggu Konsultasi Hukum
                    </p>
                    <p className="text-xs leading-relaxed text-[#1E293B]">
                      Draf formal <strong>Legal Opinion</strong> (Posisi Kasus, Isu Hukum, Dasar
                      Hukum, Analisis Yuridis &amp; Kritik Risiko, Kesimpulan/Rekomendasi, serta
                      Daftar Sitasi) akan tampil otomatis secara <em>live streaming</em> di sini.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {viewMode === 'edit' && (isDevilAdvocateRunning || devilAdvocateResult) && (
        <div className="max-h-72 overflow-y-auto px-4 pb-4 bg-white border-t border-slate-200 shrink-0">
          {isDevilAdvocateRunning ? (
            <div
              ref={devilAdvocatePanelRef}
              className="mt-3 rounded-xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3.5 text-amber-950 flex items-center gap-3 font-sans shadow-xs"
            >
              <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
              <span className="text-xs font-semibold">
                Menguji ketahanan argumen &amp; mencari celah hukum...
              </span>
            </div>
          ) : (
            devilAdvocateResult && (
              <div
                ref={devilAdvocatePanelRef}
                className="mt-3 rounded-xl border-2 border-amber-300 bg-amber-50/95 p-4 text-[#0F172A] shadow-sm font-sans"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-amber-300/80">
                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-amber-950">
                    🛡️ CATATAN AUDIT KRITIS &amp; UJI KELEMAHAN ANALISIS
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleApplyDevilAdvocateCorrections}
                      disabled={isApplyingCorrections || devilAdvocateResult.applied}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap"
                      title="Revisi otomatis Bagian IV & V serta selaraskan sitasi, istilah hukum, dan typo redaksional"
                    >
                      {isApplyingCorrections ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>Menerapkan koreksi...</span>
                        </>
                      ) : (
                        <span>
                          {devilAdvocateResult.applied
                            ? '✓ Koreksi Sudah Diterapkan'
                            : '✨ Terapkan Koreksi ke Naskah Utama'}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleInsertDevilAdvocate}
                      disabled={devilAdvocateResult.inserted || isApplyingCorrections}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>
                        {devilAdvocateResult.inserted ? 'Sudah Disisipkan' : 'Sisipkan ke Naskah'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isApplyingCorrections}
                      onClick={() => setDevilAdvocateResult(null)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-amber-950 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tutup</span>
                    </button>
                  </div>
                </div>
                <div className="text-xs sm:text-[13px] leading-relaxed text-[#0F172A]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {devilAdvocateResult.markdown}
                  </ReactMarkdown>
                </div>
              </div>
            )
          )}
        </div>
      )}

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
        <span className="text-[10px] text-slate-500">
          Target {activeMethod === 'IRAC' ? 'III' : 'IV'}. Analisis: ±800 kata (5 Sub-Dimensi)
        </span>
      </div>

      <ExecutiveBriefModal
        isOpen={isBriefModalOpen}
        onClose={() => setIsBriefModalOpen(false)}
        moduleType="legal_opinion"
        documentMarkdown={markdown}
        contextLabel={`Legal Opinion (${activeMethod}) — ${extractLegalOpinionTitle(markdown)}`}
        defaultFilenameBase={`Legal_Opinion_${activeMethod}`}
      />
    </div>
  );
};
