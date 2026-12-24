import React, { useState, useRef, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';
import {
  Eye,
  Edit3,
  Columns2,
  Download,
  FileText,
  FileDown,
  ChevronDown,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  Heading2,
  Heading3,
  Bold,
  Quote,
  Table2,
  Loader2,
  Scale,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Award,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import { AnalyzerLegalProductType, AnalyzerStageId } from '../../types';
import { exportToDocx, exportAuditReportToPdf } from '../../utils/documentExporter';
import { parseAuditScorecard } from '../../services/draftAnalyzerService';

type EditorViewMode = 'preview' | 'edit' | 'split';

const JUSTITIA_LOGO_URL = '/assets/aistudio/Justice__Small__854bff18.png';

interface AnalyzerDocumentEditorProps {
  markdown: string;
  originalAiMarkdown: string;
  onMarkdownChange: (value: string) => void;
  onResetToAi: () => void;
  isDirty: boolean;
  isAnalyzing: boolean;
  legalProductType: AnalyzerLegalProductType;
  draftFileName: string;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  jumpRequest?: { stageId: AnalyzerStageId; nonce: number } | null;
}

const STAGE_HEADING_KEYWORDS: Record<AnalyzerStageId, string[]> = {
  judul: ['II. ANALISIS STRUKTUR', 'JUDUL'],
  menimbang: ['II. ANALISIS STRUKTUR', 'MENIMBANG'],
  mengingat: ['II. ANALISIS STRUKTUR', 'MENGINGAT'],
  memperhatikan: ['II. ANALISIS STRUKTUR', 'MEMPERHATIKAN'],
  batang_tubuh: ['III. MATRIKS BEDAH', 'PASAL DEMI PASAL', 'DIKTUM DEMI DIKTUM'],
  lampiran: ['IV. ANALISIS & AUDIT LAMPIRAN', 'AUDIT LAMPIRAN', 'LAMPIRAN'],
  ringkasan_eksekutif: ['I. RINGKASAN EKSEKUTIF', 'SKOR KEPATUHAN'],
};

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

function detectRiskLevel(text: string): 'KRITIS' | 'SEDANG' | 'MINOR' | 'SESUAI' | null {
  const cleaned = text.replace(/[\*\[\]\_\(\):]/g, '').trim().toUpperCase();
  if (cleaned === 'KRITIS' || cleaned === 'TINGGI' || cleaned === 'KRITIS/MERAH') return 'KRITIS';
  if (cleaned === 'SEDANG' || cleaned === 'MENENGAH' || cleaned === 'SEDANG/KUNING') return 'SEDANG';
  if (cleaned === 'MINOR' || cleaned === 'RENDAH' || cleaned === 'MINOR/BIRU') return 'MINOR';
  if (cleaned === 'SESUAI' || cleaned === 'AMAN' || cleaned === 'SESUAI/HIJAU') return 'SESUAI';
  return null;
}

export const AnalyzerDocumentEditor: React.FC<AnalyzerDocumentEditorProps> = ({
  markdown,
  originalAiMarkdown,
  onMarkdownChange,
  onResetToAi,
  isDirty,
  isAnalyzing,
  legalProductType,
  draftFileName,
  isFullscreen,
  onToggleFullscreen,
  jumpRequest,
}) => {
  const { theme, isLight } = useAppTheme();
  const [viewMode, setViewMode] = useState<EditorViewMode>('preview');
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<'docx' | 'pdf' | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const hasContent = markdown.trim().length > 0;
  const scorecard = useMemo(() => parseAuditScorecard(markdown), [markdown]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(event.target as Node)
      ) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Smooth jump to selected stage heading inside preview
  useEffect(() => {
    if (!jumpRequest || !previewContainerRef.current) return;
    if (viewMode === 'edit') {
      setViewMode('split');
    }
    const keywords = STAGE_HEADING_KEYWORDS[jumpRequest.stageId] || [];
    const timer = setTimeout(() => {
      const container = previewContainerRef.current;
      if (!container) return;
      const headings = Array.from(container.querySelectorAll('h1, h2, h3'));
      const matched = headings.find((el) => {
        const text = (el.textContent || '').toUpperCase();
        return keywords.some((kw) => text.includes(kw));
      });
      if (matched) {
        matched.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [jumpRequest, viewMode]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  };

  const buildSafeFilename = (ext: 'docx' | 'pdf') => {
    const cleanBase = (draftFileName || 'Draf_Regulasi')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .slice(0, 48);
    return `Telaahan_Yuridis_${legalProductType}_${cleanBase}.${ext}`;
  };

  const handleExportDocx = async () => {
    if (!hasContent) return;
    setIsExportOpen(false);
    setIsExporting('docx');
    try {
      await exportToDocx(markdown, {
        filename: buildSafeFilename('docx'),
        documentCategory: 'audit_report',
        logoUrl: JUSTITIA_LOGO_URL,
        headerTitle: 'TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING',
        headerSubtitle: 'LAMPIRAN TELAAHAN STAF • ANALISIS PRODUK HUKUM DAERAH',
        headerBasis:
          'Batu Uji: UU No. 12/2011 jo. UU 15/2019 & UU 13/2022 • Permendagri No. 80/2015 jo. 120/2018 • UU Sektoral Terbaru',
        runningHeader: 'ADHI LEGISLATIVE ENGINE • TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING',
      });
      showToast('success', 'Dokumen Word (.docx) format Landscape & tabel berbatas rapi berhasil diunduh.');
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal mengekspor dokumen ke Microsoft Word (.docx).');
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!hasContent) return;
    setIsExportOpen(false);
    setIsExporting('pdf');
    try {
      await exportAuditReportToPdf(markdown, {
        filename: buildSafeFilename('pdf'),
        logoUrl: JUSTITIA_LOGO_URL,
        headerTitle: 'TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING',
        headerSubtitle:
          'Lampiran Telaahan Staf • Batu Uji: UU No. 12/2011 jo. UU 15/2019 & UU 13/2022 • Permendagri No. 80/2015 jo. 120/2018',
        footerLabel: 'ADHI LEGISLATIVE ENGINE — Telaahan Yuridis & Audit Legal Drafting',
      });
      showToast('success', 'Dokumen PDF (.pdf) Landscape siap cetak berhasil diunduh.');
    } catch (err: any) {
      showToast('error', err?.message || 'Gagal mengekspor dokumen ke PDF (.pdf).');
    } finally {
      setIsExporting(null);
    }
  };

  const handleCopy = async () => {
    if (!hasContent) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      showToast('success', 'Teks laporan audit yuridis berhasil disalin ke clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('error', 'Gagal menyalin teks ke clipboard.');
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

  const wordCount = hasContent
    ? markdown
        .trim()
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col overflow-hidden transition-colors duration-200 ${
        isFullscreen ? 'min-h-[82vh]' : 'min-h-[680px] lg:h-[calc(100vh-140px)] lg:max-h-[940px]'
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
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2.5 transition-colors duration-200 ${
          isLight
            ? 'bg-slate-50 border-slate-300'
            : theme === 'amber-crimson'
            ? 'bg-[#171221] border-[#3B2836]'
            : 'bg-slate-950/90 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Scale
            className={`w-4 h-4 shrink-0 ${
              isLight
                ? 'text-emerald-700'
                : theme === 'amber-crimson'
                ? 'text-amber-300'
                : 'text-amber-400'
            }`}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className={`text-xs font-bold uppercase tracking-wider truncate ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                Rich Document Viewer &amp; Editor
              </h2>
              {isDirty && (
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                    isLight
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  }`}
                >
                  Diedit Manual
                </span>
              )}
              {isAnalyzing && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  Live Streaming Tahap
                </span>
              )}
            </div>
            <p className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {hasContent
                ? `${wordCount.toLocaleString('id-ID')} kata • Tabel matriks komparasi aktif (edit langsung sebelum ekspor)`
                : 'Menunggu eksekusi analisis yuridis'}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Switcher */}
          <div
            className={`inline-flex rounded-xl border p-0.5 text-[11px] font-semibold ${
              isLight
                ? 'bg-white border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0F19] border-[#3B2836]'
                : 'bg-slate-900 border-slate-700'
            }`}
          >
            {(
              [
                { id: 'preview', label: 'Pratinjau', icon: Eye },
                { id: 'edit', label: 'Editor', icon: Edit3 },
                { id: 'split', label: 'Split', icon: Columns2 },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-emerald-700 text-white'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-700 text-white'
                        : 'bg-emerald-600 text-white'
                      : isLight
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Copy Button */}
          <button
            type="button"
            disabled={!hasContent}
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0F19] hover:bg-[#1E1420] border-[#3B2836] text-rose-100'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
            title="Salin seluruh laporan"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0F19] hover:bg-[#1E1420] border-[#3B2836] text-rose-100'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
            title={isFullscreen ? 'Keluar layar penuh' : 'Perluas tampilan dokumen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Export Document Dropdown */}
          <div className="relative" ref={exportDropdownRef}>
            <button
              type="button"
              disabled={!hasContent || isExporting !== null}
              onClick={() => setIsExportOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isLight
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-700 hover:bg-rose-600 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Export Document</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isExportOpen && (
              <div
                className={`absolute right-0 mt-1.5 w-72 rounded-xl border shadow-2xl z-30 p-1.5 transition-colors ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : theme === 'amber-crimson'
                    ? 'bg-[#151A27] border-[#4A2536] text-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={handleExportDocx}
                  className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                    isLight ? 'hover:bg-emerald-50' : 'hover:bg-slate-800'
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isLight ? 'text-blue-700' : 'text-blue-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold">Export ke Microsoft Word (.docx)</div>
                    <div className={`text-[10px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      A4 Landscape, kop Telaahan Staf, garis batas rapi, header tabel berulang, &amp; badge risiko berwarna.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer mt-0.5 ${
                    isLight ? 'hover:bg-emerald-50' : 'hover:bg-slate-800'
                  }`}
                >
                  <FileDown
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isLight ? 'text-red-700' : 'text-rose-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold">Export ke PDF (.pdf)</div>
                    <div className={`text-[10px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      A4 Landscape siap cetak, kolom proporsional anti-terpotong, header berulang, &amp; badge warna cetak.
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          className={`px-4 py-2 border-b text-xs flex items-center justify-between gap-2 ${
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

      {/* Markdown Formatting Toolbar (Editor & Split modes) */}
      {(viewMode === 'edit' || viewMode === 'split') && (
        <div
          className={`px-3 py-1.5 border-b flex items-center justify-between gap-2 flex-wrap ${
            isLight
              ? 'bg-slate-100/80 border-slate-200'
              : theme === 'amber-crimson'
              ? 'bg-[#0E111B] border-[#2E202B]'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-1 flex-wrap">
            {[
              {
                label: 'H2',
                title: 'Sisipkan Judul Bagian (H2)',
                icon: Heading2,
                action: () => insertSnippet('\n## ', '\n', 'JUDUL BAGIAN'),
              },
              {
                label: 'H3',
                title: 'Sisipkan Subjudul (H3)',
                icon: Heading3,
                action: () => insertSnippet('\n### ', '\n', 'Subjudul Analisis'),
              },
              {
                label: 'Bold',
                title: 'Tebalkan teks',
                icon: Bold,
                action: () => insertSnippet('**', '**', 'teks penting'),
              },
              {
                label: 'Kutipan',
                title: 'Sisipkan blok catatan yuridis',
                icon: Quote,
                action: () => insertSnippet('\n> **Catatan Yuridis:** ', '\n', 'Isi catatan'),
              },
              {
                label: 'Baris Tabel',
                title: 'Sisipkan template baris matriks 5 kolom (Pasal/Diktum)',
                icon: Table2,
                action: () =>
                  insertSnippet(
                    '\n| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |\n| --- | --- | --- | --- | --- |\n| **Pasal ...** | ... | SEDANG | ... | ... |\n'
                  ),
              },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.label}
                  type="button"
                  onClick={tool.action}
                  title={tool.title}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    isLight
                      ? 'text-slate-700 hover:bg-white border border-transparent hover:border-slate-300'
                      : 'text-slate-300 hover:bg-slate-800 border border-transparent hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tool.label}</span>
                </button>
              );
            })}
          </div>

          {isDirty && originalAiMarkdown && (
            <button
              type="button"
              onClick={onResetToAi}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                isLight
                  ? 'text-amber-800 hover:bg-amber-100'
                  : 'text-amber-300 hover:bg-amber-950/60'
              }`}
              title="Kembalikan teks ke hasil analisis AI semula"
            >
              <RotateCcw className="w-3 h-3" />
              Reset ke Hasil AI
            </button>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col">
        {!hasContent ? (
          <div
            className={`flex-1 flex flex-col items-center justify-center p-8 text-center transition-colors ${
              isLight ? 'bg-slate-50/60 text-slate-600' : 'text-slate-400'
            }`}
          >
            <div
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-4 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-950/50 border-rose-500/30 text-amber-300'
                  : 'bg-slate-800/80 border-slate-700 text-amber-400'
              }`}
            >
              <Scale className="w-7 h-7" />
            </div>
            <h3
              className={`text-sm font-bold mb-1.5 ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              Area Laporan Kritik &amp; Audit Yuridis
            </h3>
            <p className="text-xs max-w-md leading-relaxed">
              Unggah draf produk hukum (PDF / DOCX / TXT) di panel kiri atau muat contoh draf, lalu klik{' '}
              <strong>&ldquo;Mulai Analisis Yuridis Komprehensif&rdquo;</strong>. Laporan resmi <strong>Telaahan Yuridis &amp; Audit Legal Drafting</strong> lengkap dengan kartu skor kepatuhan, matriks struktur 4 kolom, matriks pasal/diktum 5 kolom, matriks audit lampiran 5 kolom ber-badge risiko, dan rekomendasi tindak lanjut akan tersaji siap ekspor ke <strong>Word (.docx)</strong> dan <strong>PDF (.pdf)</strong>.
            </p>
          </div>
        ) : (() => {
          const markdownComponents: Components = {
            table: ({ children, ...props }) => (
              <div className="my-4 w-full overflow-x-auto rounded-lg border border-slate-500/30 shadow-xs">
                <table className="audit-matrix-table" {...props}>
                  {children}
                </table>
              </div>
            ),
            td: ({ children, ...props }) => {
              const plainText = extractPlainNodeText(children);
              const risk = detectRiskLevel(plainText);
              if (risk) {
                const badgeClass =
                  risk === 'KRITIS'
                    ? isLight
                      ? 'bg-red-100 text-red-800 border-red-400'
                      : 'bg-rose-950 text-rose-200 border-rose-500/60'
                    : risk === 'SEDANG'
                    ? isLight
                      ? 'bg-amber-100 text-amber-900 border-amber-400'
                      : 'bg-amber-950 text-amber-200 border-amber-500/60'
                    : risk === 'MINOR'
                    ? isLight
                      ? 'bg-sky-100 text-sky-900 border-sky-400'
                      : 'bg-sky-950 text-sky-200 border-sky-500/60'
                    : isLight
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                    : 'bg-emerald-950 text-emerald-200 border-emerald-500/60';
                const labelText =
                  risk === 'KRITIS'
                    ? 'KRITIS'
                    : risk === 'SEDANG'
                    ? 'SEDANG'
                    : risk === 'MINOR'
                    ? 'MINOR'
                    : 'SESUAI';
                const dotColor =
                  risk === 'KRITIS'
                    ? 'bg-red-500'
                    : risk === 'SEDANG'
                    ? 'bg-amber-500'
                    : risk === 'MINOR'
                    ? 'bg-sky-500'
                    : 'bg-emerald-500';
                return (
                  <td {...props} style={{ textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold tracking-wider uppercase font-sans ${badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      {labelText}
                    </span>
                  </td>
                );
              }
              return <td {...props}>{children}</td>;
            },
          };

          const renderKopDokumen = () => (
            <div className="mb-6 font-sans">
              <div className="flex flex-col items-center text-center gap-2.5 pb-3.5">
                <div
                  className={`w-[3cm] h-[3cm] shrink-0 rounded-full flex items-center justify-center p-1 transition-colors ${
                    isLight
                      ? 'bg-white'
                      : 'bg-white/95 shadow-md ring-1 ring-amber-400/40'
                  }`}
                >
                  <img
                    src={JUSTITIA_LOGO_URL}
                    alt="Logo Justitia ADHI Legal Drafting System"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-center min-w-0 max-w-2xl">
                  <div
                    className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] ${
                      isLight
                        ? 'text-emerald-800'
                        : theme === 'amber-crimson'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    ADHI LEGAL DRAFTING SYSTEM
                  </div>
                  <div
                    className={`text-sm sm:text-base font-bold uppercase tracking-wider mt-0.5 leading-snug ${
                      isLight ? 'text-slate-900' : 'text-slate-100'
                    }`}
                    style={{ fontFamily: "'Cinzel', serif" }}
                  >
                    TELAAHAN YURIDIS &amp; AUDIT LEGAL DRAFTING
                  </div>
                  <div
                    className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mt-0.5 ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    LAMPIRAN TELAAHAN STAF • ANALISIS PRODUK HUKUM DAERAH
                  </div>
                  <div
                    className={`text-[10px] italic mt-0.5 ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Batu Uji: UU No. 12/2011 jo. UU 15/2019 &amp; UU 13/2022 • Permendagri No. 80/2015 jo. 120/2018
                  </div>
                </div>
              </div>
              <div
                className={`border-t-2 border-b h-[4px] ${
                  isLight
                    ? 'border-slate-900'
                    : theme === 'amber-crimson'
                    ? 'border-amber-400/70'
                    : 'border-slate-400/70'
                }`}
              />
            </div>
          );

          const renderScorecardBanner = () => {
            if (!scorecard) return null;
            const total = scorecard.overallScore ?? 0;
            const isFail = /Tidak Layak/i.test(scorecard.statusVerdict) || total < 55;
            const isMinor = /Layak Ditetapkan/i.test(scorecard.statusVerdict) && !isFail;
            const accentBg = isFail
              ? isLight
                ? 'bg-red-50 border-red-300'
                : 'bg-rose-950/35 border-rose-500/40'
              : isMinor
              ? isLight
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-emerald-950/35 border-emerald-500/40'
              : isLight
              ? 'bg-amber-50 border-amber-300'
              : 'bg-amber-950/30 border-amber-500/40';
            const verdictBadge = isFail
              ? isLight
                ? 'bg-red-600 text-white'
                : 'bg-rose-600 text-white'
              : isMinor
              ? isLight
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 text-white'
              : isLight
              ? 'bg-amber-600 text-white'
              : 'bg-amber-500 text-slate-950';

            return (
              <div className={`mb-6 rounded-xl border p-4 font-sans transition-colors ${accentBg}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center font-bold border shrink-0 ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-slate-950/80 border-slate-700 text-white'
                      }`}
                    >
                      <span className="text-base leading-none">{scorecard.overallScore ?? '—'}%</span>
                      <span className="text-[9px] font-semibold opacity-70 uppercase">Skor</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-80">
                        <Award className="w-3.5 h-3.5" />
                        <span>Kartu Skor Kepatuhan Regulasi</span>
                      </div>
                      {scorecard.statusVerdict && (
                        <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${verdictBadge}`}>
                          {scorecard.statusVerdict}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {scorecard.indicators.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {scorecard.indicators.map((ind, idx) => {
                      const barColor =
                        ind.score >= 80
                          ? 'bg-emerald-500'
                          : ind.score >= 55
                          ? 'bg-amber-500'
                          : 'bg-rose-500';
                      return (
                        <div
                          key={`${ind.label}-${idx}`}
                          className={`rounded-lg border px-3 py-2 ${
                            isLight ? 'bg-white/90 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                            <span className={`font-semibold leading-tight ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                              {ind.label}
                            </span>
                            <span className={`font-mono font-bold shrink-0 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {ind.score}%
                            </span>
                          </div>
                          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${ind.score}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {scorecard.redFlags.length > 0 && (
                  <div
                    className={`mt-3 pt-2.5 border-t text-[11px] ${
                      isLight ? 'border-slate-300/70 text-red-900' : 'border-slate-700/60 text-rose-200'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5 mb-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Temuan Kritis Utama (Red Flags):</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {scorecard.redFlags.slice(0, 4).map((rf, i) => (
                        <li key={i} className="leading-snug">{rf.replace(/\*\*/g, '')}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          };

          if (viewMode === 'preview') {
            return (
              <div
                ref={previewContainerRef}
                className={`flex-1 overflow-y-auto p-5 sm:p-7 legal-document-body legal-theme-${theme} font-serif transition-colors duration-200`}
              >
                {renderKopDokumen()}
                {renderScorecardBanner()}
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {markdown}
                </ReactMarkdown>
              </div>
            );
          }

          if (viewMode === 'edit') {
            return (
              <textarea
                ref={textareaRef}
                value={markdown}
                onChange={(e) => onMarkdownChange(e.target.value)}
                spellCheck={false}
                className={`flex-1 w-full resize-none p-5 font-mono text-xs leading-relaxed focus:outline-none transition-colors duration-200 ${
                  isLight
                    ? 'bg-white text-slate-900'
                    : theme === 'amber-crimson'
                    ? 'bg-[#0B0F19] text-slate-100'
                    : 'bg-slate-950 text-slate-100'
                }`}
                placeholder="Sunting laporan Telaahan Yuridis dalam format Markdown..."
              />
            );
          }

          return (
            <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-300 dark:divide-slate-800">
              <textarea
                ref={textareaRef}
                value={markdown}
                onChange={(e) => onMarkdownChange(e.target.value)}
                spellCheck={false}
                className={`w-full h-72 xl:h-full resize-none p-4 font-mono text-xs leading-relaxed focus:outline-none transition-colors duration-200 ${
                  isLight
                    ? 'bg-white text-slate-900'
                    : theme === 'amber-crimson'
                    ? 'bg-[#0B0F19] text-slate-100'
                    : 'bg-slate-950 text-slate-100'
                }`}
                placeholder="Sunting teks laporan Markdown..."
              />
              <div
                ref={previewContainerRef}
                className={`h-80 xl:h-full overflow-y-auto p-4 sm:p-5 legal-document-body legal-theme-${theme} font-serif transition-colors duration-200`}
              >
                {renderKopDokumen()}
                {renderScorecardBanner()}
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {markdown}
                </ReactMarkdown>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
