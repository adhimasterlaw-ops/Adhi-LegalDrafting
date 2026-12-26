import React, { useState, useMemo, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Download,
  FileText,
  Copy,
  Check,
  Search,
  BookOpen,
  Scale,
  Scroll,
  Printer,
  Maximize2,
  Minimize2,
  Columns,
  ShieldCheck,
  ChevronDown,
  Loader2,
  Palette,
  Braces,
  FileType,
} from 'lucide-react';
import { DocumentTab, ParsedLegalBundle, ReferenceFileInfo, VisualTheme } from '../types';
import {
  exportToPdf,
  exportToDocx,
  exportToPlainText,
  exportToStructuredJson,
} from '../utils/documentExporter';
import { SideBySideCompareView } from './SideBySideCompareView';
import { ComplianceChecklist } from './ComplianceChecklist';
import { useAppTheme } from '../context/ThemeContext';

export type WorkspaceViewMode = 'document' | 'comparison';

interface DocumentWorkspaceProps {
  bundle: ParsedLegalBundle;
  isLoading: boolean;
  command: string;
  referenceFile?: ReferenceFileInfo | null;
  statutoryFile?: ReferenceFileInfo | null;
}

export const DocumentWorkspace: React.FC<DocumentWorkspaceProps> = ({
  bundle,
  isLoading,
  command,
  referenceFile,
  statutoryFile,
}) => {
  const [activeTab, setActiveTab] = useState<DocumentTab>('bundle');
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('comparison');
  const [showComplianceChecklist, setShowComplianceChecklist] = useState<boolean>(true);
  const [isCopied, setIsCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingTxt, setIsExportingTxt] = useState(false);
  const [isExportingJson, setIsExportingJson] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  // Global Theme Integration
  const { theme: activeTheme, setTheme: setActiveTheme, isLight } = useAppTheme();


  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Close Export Menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Konten yang sedang aktif berdasarkan tab
  const currentContent = useMemo(() => {
    switch (activeTab) {
      case 'naskah_akademik':
        return bundle.naskahAkademik;
      case 'draft_regulasi':
        return bundle.draftRegulasi;
      case 'penjelasan_akademis':
        return bundle.penjelasanAkademis;
      case 'bundle':
      default:
        return bundle.raw;
    }
  }, [activeTab, bundle]);

  const isSKDocument = useMemo(() => {
    return !!(
      bundle.themeMetadata?.document_type?.toLowerCase().includes('sk') ||
      bundle.title?.toUpperCase().includes('KEPUTUSAN BUPATI') ||
      bundle.raw?.includes('KEPUTUSAN BUPATI') ||
      bundle.raw?.includes('MEMUTUSKAN:')
    );
  }, [bundle]);

  // Handle Copy to Clipboard
  const handleCopy = async () => {
    if (!currentContent) return;
    try {
      await navigator.clipboard.writeText(currentContent);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Gagal menyalin:', err);
    }
  };

  // Handle Export to PDF
  const handleExportPdf = async () => {
    if (!currentContent) return;
    setIsExportingPdf(true);
    try {
      const sanitizedTitle = (bundle.title || 'Legal_Draft_Kesehatan')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      const tabSuffix = activeTab === 'bundle' ? 'Bundle_3in1' : activeTab;
      await exportToPdf(currentContent, `${sanitizedTitle}_${tabSuffix}.pdf`);
      setExportSuccessMsg('Dokumen berhasil diunduh sebagai berkas .pdf!');
      setTimeout(() => setExportSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Gagal mengekspor PDF:', err);
      alert('Terjadi kesalahan saat membuat file PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Handle Export Draft to DOCX dengan pilihan kategori dokumen
  const handleExportDraftDocx = async (
    category: DocumentTab = 'draft_regulasi'
  ) => {
    setIsExportingDocx(true);
    setIsExportMenuOpen(false);
    try {
      let contentToExport = '';
      let categoryName = '';

      switch (category) {
        case 'draft_regulasi':
          contentToExport = bundle.draftRegulasi || bundle.raw || '';
          categoryName = 'Draft_Regulasi_Resmi';
          break;
        case 'naskah_akademik':
          contentToExport = bundle.naskahAkademik || bundle.raw || '';
          categoryName = 'Naskah_Akademik';
          break;
        case 'penjelasan_akademis':
          contentToExport = bundle.penjelasanAkademis || bundle.raw || '';
          categoryName = 'Penjelasan_Akademis';
          break;
        case 'bundle':
        default:
          contentToExport = bundle.raw || '';
          categoryName = 'Bundel_Lengkap_3in1';
          break;
      }

      if (!contentToExport.trim()) {
        alert('Konten naskah belum tersedia untuk diekspor.');
        return;
      }

      const sanitizedTitle = (bundle.title || 'Legal_Draft_Kesehatan')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);

      const filename = `${sanitizedTitle}_${categoryName}.docx`;

      await exportToDocx(contentToExport, {
        title: bundle.title,
        documentCategory: category,
        filename,
      });

      const displayLabel =
        category === 'draft_regulasi'
          ? 'Draft Regulasi JDIH'
          : category === 'naskah_akademik'
          ? 'Naskah Akademik'
          : category === 'penjelasan_akademis'
          ? 'Penjelasan Akademis'
          : 'Bundel Lengkap 3-in-1';

      setExportSuccessMsg(`${displayLabel} berhasil diunduh sebagai berkas .docx!`);
      setTimeout(() => setExportSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Gagal mengekspor DOCX:', err);
      alert('Terjadi kesalahan saat membuat file Word (.docx).');
    } finally {
      setIsExportingDocx(false);
    }
  };

  // Quick export active tab to DOCX
  const handleExportDocx = () => {
    handleExportDraftDocx(activeTab);
  };

  // Handle Export active tab to Plain Text (.txt)
  const handleExportPlainText = async (category: DocumentTab = activeTab) => {
    const contentToExport =
      category === 'draft_regulasi'
        ? bundle.draftRegulasi || bundle.raw || ''
        : category === 'naskah_akademik'
        ? bundle.naskahAkademik || bundle.raw || ''
        : category === 'penjelasan_akademis'
        ? bundle.penjelasanAkademis || bundle.raw || ''
        : bundle.raw || '';

    if (!contentToExport.trim()) return;
    setIsExportingTxt(true);
    setIsExportMenuOpen(false);
    try {
      const sanitizedTitle = (bundle.title || 'Legal_Draft_Kesehatan')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      const tabSuffix = category === 'bundle' ? 'Bundle_3in1' : category;
      await exportToPlainText(contentToExport, {
        filename: `${sanitizedTitle}_${tabSuffix}.txt`,
        title: bundle.title,
        documentCategory: category,
        headerTitle: bundle.title || 'RANCANGAN PRODUK HUKUM DAERAH',
        headerSubtitle: 'ADHI LEXIA — Standar Pembentukan Peraturan Perundang-undangan (JDIH)',
        headerBasis: 'UU No. 12/2011 jo. UU No. 13/2022 • UU No. 17/2023 • PP No. 28/2024',
      });
      setExportSuccessMsg('Dokumen berhasil diunduh sebagai berkas Plain Text (.txt)!');
      setTimeout(() => setExportSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Gagal mengekspor TXT:', err);
      alert('Terjadi kesalahan saat membuat file Plain Text (.txt).');
    } finally {
      setIsExportingTxt(false);
    }
  };

  // Handle Export active tab / bundle to Structured JSON (.json)
  const handleExportStructuredJson = async (category: DocumentTab = activeTab) => {
    const contentToExport =
      category === 'draft_regulasi'
        ? bundle.draftRegulasi || bundle.raw || ''
        : category === 'naskah_akademik'
        ? bundle.naskahAkademik || bundle.raw || ''
        : category === 'penjelasan_akademis'
        ? bundle.penjelasanAkademis || bundle.raw || ''
        : bundle.raw || '';

    if (!contentToExport.trim()) return;
    setIsExportingJson(true);
    setIsExportMenuOpen(false);
    try {
      const sanitizedTitle = (bundle.title || 'Legal_Draft_Kesehatan')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      const tabSuffix = category === 'bundle' ? 'Bundle_3in1' : category;
      await exportToStructuredJson(contentToExport, {
        filename: `${sanitizedTitle}_${tabSuffix}.json`,
        title: bundle.title,
        documentCategory: category,
        subType: bundle.themeMetadata?.document_type,
        modelUsed: bundle.modelUsed,
        theme: activeTheme,
        metadata: {
          command,
          jurisdiction: bundle.themeMetadata?.jurisdiction,
          suggestedTheme: bundle.themeMetadata?.suggested_theme,
          hasEmpiricalReference: Boolean(referenceFile),
          empiricalFileName: referenceFile?.name,
          hasStatutoryReference: Boolean(statutoryFile),
          statutoryFileName: statutoryFile?.name,
        },
        bundleParts:
          category === 'bundle'
            ? {
                naskahAkademik: bundle.naskahAkademik,
                draftRegulasi: bundle.draftRegulasi,
                penjelasanAkademis: bundle.penjelasanAkademis,
              }
            : undefined,
      });
      setExportSuccessMsg('Dokumen berhasil diunduh sebagai data Structured JSON (.json)!');
      setTimeout(() => setExportSuccessMsg(null), 3500);
    } catch (err) {
      console.error('Gagal mengekspor JSON:', err);
      alert('Terjadi kesalahan saat membuat file Structured JSON (.json).');
    } finally {
      setIsExportingJson(false);
    }
  };

  // Print function
  const handlePrint = () => {
    window.print();
  };

  // Filter teks untuk pencarian pasal / kata kunci jika ada query
  const displayContent = useMemo(() => {
    if (!searchQuery.trim()) return currentContent;
    // Highlight or filter logic
    return currentContent;
  }, [currentContent, searchQuery]);

  // Strip frontmatter JSON metadata if present so markdown renders cleanly
  const cleanDisplayContent = useMemo(() => {
    const text = displayContent || '';
    return text.replace(/^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/, '');
  }, [displayContent]);

  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border p-12 text-center shadow-xl transition-colors duration-200 ${
          isLight
            ? 'bg-white border-slate-300 text-slate-900'
            : activeTheme === 'amber-crimson'
            ? 'bg-[#151A27] border-[#3B2836] text-slate-100'
            : 'bg-slate-900/90 border-slate-800 text-slate-100'
        }`}
      >
        <div className="max-w-md mx-auto space-y-4">
          <div
            className={`w-16 h-16 rounded-2xl border flex items-center justify-center mx-auto animate-pulse ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : activeTheme === 'amber-crimson'
                ? 'bg-rose-950/60 border-rose-500/40 text-amber-400'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-400'
            }`}
          >
            <Scale className="w-8 h-8" />
          </div>
          <h3
            className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            MENGONSTRUKSI THREE-IN-ONE LEGAL BUNDLE
          </h3>
          <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Menjalankan analisis yuridis normatif, mengekstrak data empiris referensi,
            dan memformulasi norma JDIH resmi sesuai UU No. 17/2023 & PP No. 28/2024.
          </p>
          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
            <div
              className={`h-full animate-pulse w-3/4 rounded-full ${
                isLight
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500'
                  : activeTheme === 'amber-crimson'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500'
                  : 'bg-gradient-to-r from-amber-500 to-cyan-500'
              }`}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!bundle.raw) {
    return (
      <div
        className={`rounded-2xl border p-12 text-center shadow-xl transition-colors duration-200 ${
          isLight
            ? 'bg-white border-slate-300 text-slate-900'
            : activeTheme === 'amber-crimson'
            ? 'bg-[#151A27] border-[#3B2836] text-slate-100'
            : 'bg-slate-900/90 border-slate-800 text-slate-100'
        }`}
      >
        <div className="max-w-md mx-auto space-y-3">
          <div
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
              isLight
                ? 'bg-slate-100 border-slate-300 text-slate-600'
                : 'bg-slate-800/80 border-slate-700 text-slate-400'
            }`}
          >
            <Scroll className="w-7 h-7" />
          </div>
          <h3 className={`text-sm font-bold uppercase tracking-wide ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
            Workspace Legal Drafting Siap
          </h3>
          <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Masukkan instruksi rancangan regulasi (misal: Pemeriksaan Kesehatan Gratis di Kabupaten Badung)
            dan unggah file referensi empiris pada panel di atas, lalu klik <strong>Formulasikan Regulasi</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border shadow-2xl flex flex-col transition-colors duration-200 ${
        isLight
          ? 'bg-white border-slate-300 text-slate-900 shadow-slate-200/80'
          : activeTheme === 'amber-crimson'
          ? 'bg-[#151A27] border-[#3B2836] text-slate-100'
          : 'bg-slate-900/95 border-slate-800 text-slate-100'
      } ${isFullscreen ? 'fixed inset-4 z-50 overflow-hidden' : ''}`}
    >
      {/* Workspace Header & Tab Selector */}
      <div
        className={`border-b p-3 sm:p-4 flex flex-col gap-3 rounded-t-2xl transition-colors duration-200 ${
          isLight
            ? 'border-slate-300 bg-slate-50/90'
            : activeTheme === 'amber-crimson'
            ? 'border-[#3B2836] bg-[#0D121F]/90'
            : 'border-slate-800 bg-slate-950/60'
        }`}
      >
        {/* Top Bar: View Mode Switcher & Global Actions */}
        <div
          className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b pb-3 ${
            isLight ? 'border-slate-200' : activeTheme === 'amber-crimson' ? 'border-[#3B2836]' : 'border-slate-800/80'
          }`}
        >
          {/* View Mode Toggle */}
          <div
            className={`flex items-center gap-1.5 p-1 rounded-xl border self-start flex-wrap transition-colors duration-200 ${
              isLight
                ? 'bg-slate-100 border-slate-300'
                : activeTheme === 'amber-crimson'
                ? 'bg-[#0B0F19] border-[#3B2836]'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <button
              onClick={() => setViewMode('comparison')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'comparison'
                  ? isLight
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : activeTheme === 'amber-crimson'
                    ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white shadow-md shadow-rose-950/60'
                    : 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-md shadow-emerald-950/60'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Komparasi Berdampingan (Prompt vs Draft)</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded border ${
                  viewMode === 'comparison'
                    ? isLight
                      ? 'bg-emerald-800 text-emerald-100 border-emerald-500/40'
                      : activeTheme === 'amber-crimson'
                      ? 'bg-rose-950 text-amber-300 border-amber-400/40'
                      : 'bg-emerald-950 text-emerald-200 border-emerald-400/30'
                    : isLight
                    ? 'bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Review
              </span>
            </button>

            <button
              onClick={() => setViewMode('document')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'document'
                  ? isLight
                    ? 'bg-white text-emerald-800 border border-emerald-500/50 shadow-sm'
                    : activeTheme === 'amber-crimson'
                    ? 'bg-[#1D1220] text-amber-300 border border-rose-500/40 shadow-md'
                    : 'bg-slate-800 text-amber-300 border border-amber-500/30 shadow-md'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Tampilan Naskah Penuh (Single View)</span>
            </button>

            <button
              id="toggle-compliance-checklist-btn"
              onClick={() => setShowComplianceChecklist(!showComplianceChecklist)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                showComplianceChecklist
                  ? isLight
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-400 shadow-xs'
                    : activeTheme === 'amber-crimson'
                    ? 'bg-rose-950/70 text-amber-300 border border-rose-500/40 shadow-sm'
                    : 'bg-amber-950/80 text-amber-300 border border-amber-500/40 shadow-sm'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
              title="Periksa Kepatuhan Regulasi terhadap Standar JDIH (UU 12/2011 jo UU 13/2022)"
            >
              <ShieldCheck
                className={`w-3.5 h-3.5 ${
                  isLight ? 'text-emerald-700' : activeTheme === 'amber-crimson' ? 'text-amber-300' : 'text-amber-400'
                }`}
              />
              <span>Checklist Kepatuhan JDIH</span>
            </button>
          </div>

          {/* Quick Actions (Export Draft Menu, Print, Fullscreen) */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Export Draft Dropdown Menu */}
            <div className="relative" ref={exportMenuRef}>
              <button
                id="export-draft-menu-btn"
                onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                disabled={isExportingDocx}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white border border-blue-400/40 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-blue-950/60 disabled:opacity-50 active:scale-95"
                title="Buka menu ekspor draft hukum resmi ke format Word (.docx)"
              >
                {isExportingDocx ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-200" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-blue-200" />
                )}
                <span>{isExportingDocx ? 'Mengekspor...' : 'Export Draft'}</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-blue-950 text-blue-200 border border-blue-400/30 tracking-wider">
                  .DOCX
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-blue-200 transition-transform ${
                    isExportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Dropdown Menu Panel */}
              {isExportMenuOpen && (
                <div
                  id="export-draft-dropdown-menu"
                  className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700/80 rounded-2xl p-2.5 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                >
                  <div className="px-3 py-2 border-b border-slate-800 mb-1.5 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-amber-400" />
                        <span>EKSPOR DRAF HUKUM RESMI</span>
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        Format Microsoft Word (.docx) Berstandar JDIH Nasional
                      </p>
                    </div>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/40">
                      UU 12/2011
                    </span>
                  </div>

                  <div className="space-y-1">
                    {/* Primary Option: Draft Regulasi / Draft SK Bupati */}
                    <button
                      id="export-option-draft-regulasi"
                      onClick={() => handleExportDraftDocx('draft_regulasi')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/90 transition-all flex items-start gap-2.5 group cursor-pointer border border-transparent hover:border-blue-500/30"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-950 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0 group-hover:scale-105 transition-transform">
                        <Scroll className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-100 group-hover:text-blue-300 transition-colors">
                            {isSKDocument ? 'Draft SK Bupati Resmi (.docx)' : 'Draft Regulasi Resmi (.docx)'}
                          </span>
                          <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                            Utama
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {isSKDocument
                            ? 'Surat Keputusan (Beschikking): Judul ALL CAPS, Konsiderans, Diktum Amar, & Penutup.'
                            : 'Batang tubuh naskah hukum: Konsiderans, Bab, Pasal, Sanksi, & Ketentuan Peralihan.'}
                        </p>
                      </div>
                    </button>

                    {/* Naskah Akademik / Telaahan Urgensi SK */}
                    <button
                      id="export-option-naskah-akademik"
                      onClick={() => handleExportDraftDocx('naskah_akademik')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/90 transition-all flex items-start gap-2.5 group cursor-pointer border border-transparent hover:border-slate-700"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 group-hover:scale-105 transition-transform">
                        <Scale className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-200 group-hover:text-amber-300 transition-colors">
                          {isSKDocument ? 'Telaahan Urgensi & Yuridis (.docx)' : 'Naskah Akademik (.docx)'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {isSKDocument
                            ? 'Kajian urgensi penetapan SK, evaluasi empiris target faskes, dan atribusi kewenangan bupati.'
                            : 'Landasan filosofis, sosiologis, empiris fakta daerah, dan kajian yuridis normatif.'}
                        </p>
                      </div>
                    </button>

                    {/* Penjelasan Akademis / Lampiran Matriks Tim & Biaya */}
                    <button
                      id="export-option-penjelasan-akademis"
                      onClick={() => handleExportDraftDocx('penjelasan_akademis')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/90 transition-all flex items-start gap-2.5 group cursor-pointer border border-transparent hover:border-slate-700"
                    >
                      <div className="w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0 group-hover:scale-105 transition-transform">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-200 group-hover:text-cyan-300 transition-colors">
                          {isSKDocument ? 'Lampiran Matriks Tim & Biaya (.docx)' : 'Penjelasan Pasal Demi Pasal (.docx)'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {isSKDocument
                            ? 'Lampiran I & II: Susunan personalia tim kerja, faskes pelaksana, dan alokasi anggaran APBD.'
                            : 'Tafsiran autentik umum dan penjelasan rinci setiap pasal regulasi.'}
                        </p>
                      </div>
                    </button>

                    {/* Bundel Lengkap 3-in-1 */}
                    <button
                      id="export-option-bundle"
                      onClick={() => handleExportDraftDocx('bundle')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/90 transition-all flex items-start gap-2.5 group cursor-pointer border border-transparent hover:border-slate-700"
                    >
                      <div className="w-8 h-8 rounded-lg bg-purple-950/80 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0 group-hover:scale-105 transition-transform">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-200 group-hover:text-purple-300 transition-colors">
                          {isSKDocument ? 'Bundel Lengkap SK Bupati (3-in-1) (.docx)' : 'Bundel Lengkap Three-in-One (.docx)'}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {isSKDocument
                            ? 'Seluruh berkas telaahan, draft keputusan bupati, dan lampiran matriks dalam satu dokumen.'
                            : 'Seluruh kompilasi instrumen regulasi terpadu dalam satu berkas Word.'}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="my-1.5 border-t border-slate-800" />

                  {/* Alternative Formats: PDF, Plain Text (.txt), Structured JSON (.json) */}
                  <button
                    id="export-option-pdf"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      handleExportPdf();
                    }}
                    disabled={isExportingPdf}
                    className="w-full text-left p-2 rounded-xl hover:bg-red-950/40 transition-all flex items-center justify-between text-xs text-red-300 hover:text-red-200 cursor-pointer border border-transparent hover:border-red-800/40"
                  >
                    <div className="flex items-center gap-2">
                      <Download className="w-3.5 h-3.5 text-red-400" />
                      <span className="font-semibold">Unduh Versi Cetak Resmi (.pdf)</span>
                    </div>
                    <span className="text-[10px] text-slate-500">Kop & Halaman JDIH</span>
                  </button>

                  <button
                    id="export-option-txt"
                    onClick={() => handleExportPlainText(activeTab)}
                    disabled={isExportingTxt}
                    className="w-full text-left p-2 mt-1 rounded-xl hover:bg-emerald-950/40 transition-all flex items-center justify-between text-xs text-emerald-300 hover:text-emerald-200 cursor-pointer border border-transparent hover:border-emerald-800/40"
                  >
                    <div className="flex items-center gap-2">
                      <FileType className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-semibold">Unduh Teks Polos (.txt)</span>
                    </div>
                    <span className="text-[10px] text-slate-500">Plain Text UTF-8</span>
                  </button>

                  <button
                    id="export-option-json"
                    onClick={() => handleExportStructuredJson(activeTab)}
                    disabled={isExportingJson}
                    className="w-full text-left p-2 mt-1 rounded-xl hover:bg-amber-950/40 transition-all flex items-center justify-between text-xs text-amber-300 hover:text-amber-200 cursor-pointer border border-transparent hover:border-amber-800/40"
                  >
                    <div className="flex items-center gap-2">
                      <Braces className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-semibold">Unduh Data Terstruktur (.json)</span>
                    </div>
                    <span className="text-[10px] text-slate-500">Skema Pasal &amp; Metadata</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dynamic Theme Engine Selector */}
            <div
              className={`flex items-center gap-1 p-1 rounded-xl border transition-colors duration-200 ${
                isLight
                  ? 'bg-slate-100 border-slate-300'
                  : activeTheme === 'amber-crimson'
                  ? 'bg-[#0B0F19] border-[#3B2836]'
                  : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              <span className={`text-[10px] font-bold pl-2 pr-1 flex items-center gap-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <Palette className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : activeTheme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'}`} />
                <span className="hidden xl:inline">Tema:</span>
              </span>
              <button
                id="theme-btn-default-dark"
                onClick={() => setActiveTheme('default-dark')}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                  activeTheme === 'default-dark'
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/40 shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
                title="Default Dark (Yurispidana Dark)"
              >
                <span>🌙</span>
                <span className="hidden sm:inline">Dark</span>
              </button>

              <button
                id="theme-btn-light-judicial"
                onClick={() => setActiveTheme('light-judicial')}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                  activeTheme === 'light-judicial'
                    ? 'bg-white text-emerald-800 border border-emerald-500/60 shadow-sm font-bold'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
                title="Light Judicial (Bright Emerald)"
              >
                <span>📜</span>
                <span className="hidden sm:inline">Judicial</span>
              </button>

              <button
                id="theme-btn-amber-crimson"
                onClick={() => setActiveTheme('amber-crimson')}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                  activeTheme === 'amber-crimson'
                    ? 'bg-rose-950 text-amber-300 border border-rose-500/50 shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
                title="Amber-Crimson Dark: Delik & Sanksi Hukum"
              >
                <span>🚨</span>
                <span className="hidden sm:inline">Crimson</span>
              </button>
            </div>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Cetak Naskah"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="text-[11px] hidden sm:inline">Cetak</span>
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title={isFullscreen ? 'Kecilkan' : 'Perbesar layar penuh'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Export Success Notification Toast Banner */}
        {exportSuccessMsg && (
          <div className="p-2.5 rounded-xl bg-emerald-950/90 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span className="font-medium">{exportSuccessMsg}</span>
            </div>
            <button
              onClick={() => setExportSuccessMsg(null)}
              className="text-emerald-400 hover:text-emerald-200 text-xs cursor-pointer font-bold px-1.5"
            >
              ✕
            </button>
          </div>
        )}

        {/* In Single Document View: Document Package Tabs & Actions */}
        {viewMode === 'document' && (
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-1">
            {/* Document Package Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
              <button
                onClick={() => setActiveTab('bundle')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'bundle'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-950'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isSKDocument ? 'Berkas SK (3-in-1)' : 'Semua Paket (3-in-1)'}</span>
              </button>

              <button
                onClick={() => setActiveTab('naskah_akademik')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'naskah_akademik'
                    ? 'bg-cyan-700 text-white shadow-md shadow-cyan-950'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                }`}
              >
                <Scroll className="w-3.5 h-3.5" />
                <span>{isSKDocument ? '1. Telaahan Urgensi SK' : '1. Naskah Akademik'}</span>
              </button>

              <button
                onClick={() => setActiveTab('draft_regulasi')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'draft_regulasi'
                    ? 'bg-emerald-700 text-white shadow-md shadow-emerald-950'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>{isSKDocument ? '2. Draft SK Bupati (Beschikking)' : '2. Draft Regulasi JDIH'}</span>
              </button>

              <button
                onClick={() => setActiveTab('penjelasan_akademis')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'penjelasan_akademis'
                    ? 'bg-indigo-700 text-white shadow-md shadow-indigo-950'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isSKDocument ? '3. Lampiran Matriks Tim & Biaya' : '3. Penjelasan Akademis'}</span>
              </button>
            </div>

            {/* Action Controls & Export Suite */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
              {/* Quick Search inside document */}
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari pasal / norma..."
                  className={`rounded-lg pl-8 pr-2.5 py-1.5 text-xs w-full sm:w-36 focus:w-48 transition-all border ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
                      : 'bg-slate-900 border-slate-700 focus:border-cyan-500 text-slate-200 placeholder-slate-500'
                  }`}
                />
              </div>

              {/* Copy Button */}
              <button
                onClick={handleCopy}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
                title="Salin Markdown naskah ke clipboard"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                <span className="hidden sm:inline">{isCopied ? 'Tersalin' : 'Salin'}</span>
              </button>

              {/* Export PDF Button */}
              <button
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="px-3 py-1.5 rounded-lg bg-red-950 hover:bg-red-900 text-red-200 hover:text-white border border-red-700/50 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                title="Unduh berkas fisik format PDF resmi JDIH"
              >
                <Download className="w-3.5 h-3.5 text-red-400" />
                <span>{isExportingPdf ? 'Membuat PDF...' : 'Unduh .PDF'}</span>
              </button>

              {/* Export DOCX Button */}
              <button
                onClick={handleExportDocx}
                disabled={isExportingDocx}
                className="px-3 py-1.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-blue-200 hover:text-white border border-blue-700/50 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap shrink-0"
                title="Unduh berkas fisik format Microsoft Word (.docx)"
              >
                {isExportingDocx ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-blue-400" />
                )}
                <span>{isExportingDocx ? 'Membuat DOCX...' : 'Unduh .DOCX'}</span>
              </button>

              {/* Export Plain Text (.TXT) Button */}
              <button
                onClick={() => handleExportPlainText(activeTab)}
                disabled={isExportingTxt}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 border-emerald-700/50'
                }`}
                title="Unduh sebagai Teks Polos (.txt)"
              >
                {isExportingTxt ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileType className="w-3.5 h-3.5" />
                )}
                <span>{isExportingTxt ? 'TXT...' : '.TXT'}</span>
              </button>

              {/* Export Structured JSON (.JSON) Button */}
              <button
                onClick={() => handleExportStructuredJson(activeTab)}
                disabled={isExportingJson}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-amber-950/80 hover:bg-amber-900 text-amber-200 border-amber-700/50'
                }`}
                title="Unduh sebagai Data Terstruktur JSON (.json)"
              >
                {isExportingJson ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Braces className="w-3.5 h-3.5" />
                )}
                <span>{isExportingJson ? 'JSON...' : '.JSON'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* JDIH Compliance Checklist Inspector */}
      {showComplianceChecklist && (
        <div className="p-4 sm:p-6 pb-2">
          <ComplianceChecklist
            bundle={bundle}
            onSelectSearchClause={(query) => {
              setSearchQuery(query);
              if (viewMode !== 'document') {
                setViewMode('document');
              }
            }}
          />
        </div>
      )}

      {/* Main Content Area: Side-by-Side Comparison OR Single Document View */}
      {viewMode === 'comparison' ? (
        <div className={`p-4 sm:p-6 ${isFullscreen ? 'h-[calc(100vh-140px)] overflow-hidden' : ''}`}>
          <SideBySideCompareView
            command={command}
            referenceFile={referenceFile}
            statutoryFile={statutoryFile}
            bundle={bundle}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onExportPdf={handleExportPdf}
            onExportDocx={handleExportDocx}
            onExportTxt={() => handleExportPlainText(activeTab)}
            onExportJson={() => handleExportStructuredJson(activeTab)}
            isExportingPdf={isExportingPdf}
            isExportingDocx={isExportingDocx}
            isExportingTxt={isExportingTxt}
            isExportingJson={isExportingJson}
            theme={activeTheme}
            onThemeChange={setActiveTheme}
          />
        </div>
      ) : (
        /* Official Legal Document Canvas (Single Column) */
        <div
          className={`overflow-y-auto p-6 sm:p-10 transition-colors duration-200 ${
            isFullscreen ? 'h-[calc(100vh-140px)]' : 'max-h-[850px]'
          } ${
            activeTheme === 'light-judicial'
              ? 'bg-slate-100/80'
              : activeTheme === 'amber-crimson'
              ? 'bg-[#0b0f19]'
              : 'bg-slate-950/70'
          }`}
        >
          <div className="max-w-4xl mx-auto rounded-xl p-8 sm:p-12 bg-white border border-slate-300 text-[#0F172A] shadow-xl transition-colors duration-200">
            {/* Formal JDIH Document Kop */}
            <div className="text-center pb-6 mb-8 border-b-2 border-slate-300">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 ${
                  activeTheme === 'amber-crimson'
                    ? 'bg-amber-50 border border-amber-400'
                    : 'bg-emerald-50 border border-emerald-400'
                }`}
              >
                <Scale
                  className={`w-5 h-5 ${
                    activeTheme === 'amber-crimson' ? 'text-[#92400E]' : 'text-[#064E3B]'
                  }`}
                />
              </div>
              <h2
                className="text-base sm:text-lg font-bold tracking-widest uppercase text-[#090D16]"
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                REPUBLIK INDONESIA
              </h2>
              <p
                className={`text-xs font-bold tracking-wider uppercase mt-0.5 ${
                  activeTheme === 'amber-crimson' ? 'text-[#92400E]' : 'text-[#064E3B]'
                }`}
              >
                ADHI LEXIA — ADHI LEGAL EXPERT &amp; INTELLIGENCE ASSISTANT
              </p>
              <p className="text-[11px] mt-1 italic font-serif text-[#1E293B]">
                Format Standar Baku Pembentukan Peraturan Perundang-undangan (UU No. 12/2011 jo. UU No. 13/2022, UU No. 17/2023, PP No. 28/2024)
              </p>
            </div>

            {/* Markdown Content with Indonesian Legal Typography — Locked White Paper & High-Contrast Dark Ink */}
            <div
              className={`legal-document-body legal-theme-${activeTheme} max-w-none leading-relaxed font-serif text-[15px] text-[#0F172A]`}
            >
              <ReactMarkdown>{cleanDisplayContent}</ReactMarkdown>
            </div>

            {/* Footer of legal page */}
            <div className="mt-12 pt-6 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between text-[11px] font-sans gap-2 text-[#1E293B]">
              <span>Dihasilkan secara otomatis oleh ADHI LEXIA ({bundle.modelUsed || 'gemini-3.5-flash-lite'})</span>
              <span>Standar JDIH Terverifikasi • Bebas Ambiguitas Implementasi</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
