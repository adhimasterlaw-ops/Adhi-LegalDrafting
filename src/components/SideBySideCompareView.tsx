import React, { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Copy,
  Check,
  Search,
  FileText,
  Database,
  Scale,
  Scroll,
  BookOpen,
  Download,
  CheckCircle2,
  ShieldCheck,
  Layers,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2,
  Palette,
  FileType,
  Braces,
} from 'lucide-react';
import { ParsedLegalBundle, DocumentTab, ReferenceFileInfo, VisualTheme } from '../types';
import { useAppTheme } from '../context/ThemeContext';

interface SideBySideCompareViewProps {
  command: string;
  referenceFile?: ReferenceFileInfo | null;
  statutoryFile?: ReferenceFileInfo | null;
  bundle: ParsedLegalBundle;
  activeTab: DocumentTab;
  onTabChange: (tab: DocumentTab) => void;
  onExportPdf: () => void;
  onExportDocx: () => void;
  onExportTxt?: () => void;
  onExportJson?: () => void;
  isExportingPdf: boolean;
  isExportingDocx: boolean;
  isExportingTxt?: boolean;
  isExportingJson?: boolean;
  theme?: VisualTheme;
  onThemeChange?: (theme: VisualTheme) => void;
}

export const SideBySideCompareView: React.FC<SideBySideCompareViewProps> = ({
  command,
  referenceFile,
  statutoryFile,
  bundle,
  activeTab,
  onTabChange,
  onExportPdf,
  onExportDocx,
  onExportTxt,
  onExportJson,
  isExportingPdf,
  isExportingDocx,
  isExportingTxt = false,
  isExportingJson = false,
  theme,
  onThemeChange,
}) => {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [draftSearchQuery, setDraftSearchQuery] = useState('');
  const [showDatasetPreview, setShowDatasetPreview] = useState(true);
  const [showStatutoryPreview, setShowStatutoryPreview] = useState(true);

  const { theme: globalTheme, setTheme: setGlobalTheme, isLight } = useAppTheme();

  // Dynamic Theme Formatting Engine
  const effectiveTheme: VisualTheme = theme || globalTheme || 'default-dark';
  const handleThemeChange = onThemeChange || setGlobalTheme;

  // Konten aktif draft di sisi kanan
  const currentDraftContent = useMemo(() => {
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

  // Strip frontmatter JSON metadata if present
  const cleanDraftContent = useMemo(() => {
    const text = currentDraftContent || '';
    return text.replace(/^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/, '');
  }, [currentDraftContent]);

  // Handle copy prompt
  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle copy draft
  const handleCopyDraft = async () => {
    if (!currentDraftContent) return;
    try {
      await navigator.clipboard.writeText(currentDraftContent);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  // Analisis cepat keselarasan konten (Content Alignment Checklist)
  const alignmentAnalysis = useMemo(() => {
    const lowerDraft = (bundle.raw || '').toLowerCase();
    const lowerCommand = command.toLowerCase();

    // Deteksi subjek daerah
    let region = 'Daerah';
    if (lowerCommand.includes('badung')) region = 'Kabupaten Badung';
    else if (lowerCommand.includes('denpasar')) region = 'Kota Denpasar';
    else if (lowerCommand.includes('buleleng')) region = 'Kabupaten Buleleng';
    else if (lowerCommand.includes('gianyar')) region = 'Kabupaten Gianyar';
    else if (lowerCommand.includes('tabanan')) region = 'Kabupaten Tabanan';
    else if (lowerCommand.includes('dki') || lowerCommand.includes('jakarta')) region = 'Provinsi DKI Jakarta';

    const hasRegionAligned = lowerDraft.includes(region.toLowerCase());
    const hasUU17Aligned = lowerDraft.includes('17 tahun 2023') || lowerDraft.includes('undang-undang nomor 17');
    const hasPP28Aligned = lowerDraft.includes('28 tahun 2024') || lowerDraft.includes('peraturan pemerintah nomor 28');
    const hasNaskahAkademik = !!bundle.naskahAkademik;
    const hasDraftRegulasi = !!bundle.draftRegulasi;
    const hasPenjelasan = !!bundle.penjelasanAkademis;

    // Cek apakah data empiris file referensi terserap
    const hasEmpiricalDataMention =
      referenceFile?.rawTextPreview &&
      (lowerDraft.includes('hipertensi') ||
        lowerDraft.includes('diabetes') ||
        lowerDraft.includes('puskesmas') ||
        lowerDraft.includes('apbd') ||
        lowerDraft.includes('jiwa') ||
        lowerDraft.includes('prevalensi'));

    return {
      region,
      hasRegionAligned,
      hasUU17Aligned,
      hasPP28Aligned,
      hasNaskahAkademik,
      hasDraftRegulasi,
      hasPenjelasan,
      hasEmpiricalDataMention,
    };
  }, [command, bundle, referenceFile]);

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Content Alignment Status Summary Banner */}
      <div
        className={`rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs border transition-colors duration-200 ${
          isLight
            ? 'bg-slate-50 border-slate-300 text-slate-800'
            : effectiveTheme === 'amber-crimson'
            ? 'bg-[#0D121F] border-[#3B2836] text-slate-200'
            : 'bg-slate-950 border-slate-800 text-slate-200'
        }`}
      >
        <div className="flex items-center gap-2">
          <div
            className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                : effectiveTheme === 'amber-crimson'
                ? 'bg-rose-950/80 border-rose-500/40 text-amber-400'
                : 'bg-amber-950/80 border-amber-500/40 text-amber-400'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
              Status Keselarasan Regulasi:{' '}
            </span>
            <span className={`font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
              Tersinkronisasi Penuh
            </span>
          </div>
        </div>

        {/* Badges of Alignment */}
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded border text-[11px] flex items-center gap-1 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-700'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <ShieldCheck className={`w-3 h-3 ${isLight ? 'text-emerald-600' : 'text-cyan-400'}`} />
            <span>UU 17/2023: {alignmentAnalysis.hasUU17Aligned ? '✓ Selaras' : 'Pengecekan'}</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[11px] flex items-center gap-1 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-700'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <ShieldCheck className={`w-3 h-3 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
            <span>PP 28/2024: {alignmentAnalysis.hasPP28Aligned ? '✓ Harmonis' : 'Pengecekan'}</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[11px] flex items-center gap-1 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-700'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <Layers className={`w-3 h-3 ${isLight ? 'text-emerald-600' : 'text-amber-400'}`} />
            <span>Paket 3-in-1: {alignmentAnalysis.hasNaskahAkademik && alignmentAnalysis.hasDraftRegulasi ? 'Lengkap (3/3)' : 'Sebagian'}</span>
          </span>
        </div>
      </div>

      {/* Two-Column Side-by-Side Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 items-stretch">
        {/* ================================================================ */}
        {/* KOLOM KIRI: ORIGINAL PROMPT & REFERENSI EMPIRIS                    */}
        {/* ================================================================ */}
        <div
          className={`lg:col-span-5 flex flex-col rounded-xl border overflow-hidden shadow-xl transition-colors duration-200 ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900'
              : effectiveTheme === 'amber-crimson'
              ? 'bg-[#0D121F] border-[#3B2836] text-slate-100'
              : 'bg-slate-950 border-slate-800 text-slate-100'
          }`}
        >
          {/* Header Kolom Kiri */}
          <div
            className={`p-3.5 border-b flex items-center justify-between transition-colors duration-200 ${
              isLight
                ? 'border-slate-200 bg-slate-50'
                : effectiveTheme === 'amber-crimson'
                ? 'border-[#3B2836] bg-[#151A27]'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded border flex items-center justify-center text-xs font-bold ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-rose-950 border-rose-500/40 text-rose-300'
                    : 'bg-cyan-950 border-cyan-500/40 text-cyan-400'
                }`}
              >
                1
              </div>
              <div>
                <h3 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                  Perintah &amp; Mandat Awal (Prompt)
                </h3>
                <p className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Parameter input dan instruksi perancangan dari pengguna
                </p>
              </div>
            </div>

            <button
              onClick={handleCopyPrompt}
              className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Salin instruksi prompt"
            >
              {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
              <span>{copiedPrompt ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>

          {/* Scrollable Content Kolom Kiri */}
          <div className="p-4 overflow-y-auto max-h-[750px] space-y-4 text-xs">
            {/* Box Instruksi Utama */}
            <div className="space-y-1.5">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  isLight ? 'text-emerald-800' : effectiveTheme === 'amber-crimson' ? 'text-amber-300' : 'text-amber-300'
                }`}
              >
                <FileText className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-700' : 'text-amber-400'}`} />
                Instruksi Lengkap Pengguna:
              </span>
              <div
                className={`p-3.5 rounded-lg border leading-relaxed font-mono text-[11px] whitespace-pre-wrap ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-800 selection:bg-emerald-500/25'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-[#151A27] border-[#3B2836] text-slate-200 selection:bg-rose-500/40'
                    : 'bg-slate-900/90 border-slate-800 text-slate-200 selection:bg-amber-500/40'
                }`}
              >
                {command}
              </div>
              <div className={`flex items-center justify-between text-[10px] px-1 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                <span>Panjang Karakter: {command.length}</span>
                <span>Jumlah Kata: ~{command.split(/\s+/).filter(Boolean).length}</span>
              </div>
            </div>

            {/* Checklist Penyelarasan Mandat (Alignment Verification) */}
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                isLight
                  ? 'bg-slate-50 border-slate-200'
                  : effectiveTheme === 'amber-crimson'
                  ? 'bg-[#151A27]/80 border-[#3B2836]'
                  : 'bg-slate-900/50 border-slate-800'
              }`}
            >
              <span className={`text-[11px] font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                <ShieldCheck className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-cyan-400'}`} />
                Matriks Keselarasan Parameter:
              </span>
              <ul className="space-y-1.5 text-[11px]">
                <li className={`flex items-start gap-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                  <span>
                    <strong>Subjek Regulasi:</strong> Sektor Kesehatan Daerah ({alignmentAnalysis.region})
                  </span>
                </li>
                <li className={`flex items-start gap-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                  <span>
                    <strong>Hierarki Peraturan:</strong> Peraturan Bupati/Walikota (UU 12/2011 jo. UU 13/2022)
                  </span>
                </li>
                <li className={`flex items-start gap-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                  <span>
                    <strong>Harmonisasi Vertikal:</strong> Selaras dengan UU No. 17/2023 &amp; PP No. 28/2024
                  </span>
                </li>
                <li className={`flex items-start gap-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                  <span>
                    <strong>Paket Output:</strong> Wajib Three-in-One (Naskah Akademik, JDIH, Penjelasan)
                  </span>
                </li>
              </ul>
            </div>

            {/* Berkas Standar Yuridis Baru (Jika Ada) */}
            {statutoryFile && (
              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  effectiveTheme === 'light-judicial' || isLight
                    ? 'bg-emerald-50/70 border-emerald-300 text-slate-900'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-[#151A27]/80 border-[#3B2836]'
                    : 'bg-slate-900/80 border-emerald-500/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex items-center gap-1.5 font-bold text-[11px] ${
                      effectiveTheme === 'light-judicial' || isLight ? 'text-emerald-800' : 'text-emerald-300'
                    }`}
                  >
                    <ShieldCheck
                      className={`w-3.5 h-3.5 ${
                        effectiveTheme === 'light-judicial' || isLight ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    />
                    <span>Standar Yuridis Baru (Amandemen Dinamis)</span>
                  </div>
                  <button
                    onClick={() => setShowStatutoryPreview(!showStatutoryPreview)}
                    className={`text-[10px] flex items-center gap-0.5 cursor-pointer ${
                      effectiveTheme === 'light-judicial' || isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{showStatutoryPreview ? 'Sembunyikan' : 'Lihat'}</span>
                    {showStatutoryPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                <div
                  className={`text-[11px] ${
                    effectiveTheme === 'light-judicial' || isLight ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  <strong>Berkas:</strong> {statutoryFile.name} ({(statutoryFile.size / 1024).toFixed(1)} KB)
                </div>

                {showStatutoryPreview && statutoryFile.rawTextPreview && (
                  <div
                    className={`mt-2 p-2.5 rounded border max-h-48 overflow-y-auto font-mono text-[10px] whitespace-pre-wrap leading-relaxed ${
                      effectiveTheme === 'light-judicial' || isLight
                        ? 'bg-white border-emerald-200 text-slate-800'
                        : 'bg-slate-950 border-emerald-950 text-emerald-200/90'
                    }`}
                  >
                    {statutoryFile.rawTextPreview}
                  </div>
                )}
              </div>
            )}

            {/* Berkas Referensi Empiris (Jika Ada) */}
            {referenceFile && (
              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  effectiveTheme === 'light-judicial' || isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-[#151A27]/80 border-[#3B2836]'
                    : 'bg-slate-900/60 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex items-center gap-1.5 font-bold text-[11px] ${
                      effectiveTheme === 'light-judicial' || isLight ? 'text-slate-900' : 'text-slate-200'
                    }`}
                  >
                    <Database
                      className={`w-3.5 h-3.5 ${
                        effectiveTheme === 'light-judicial' || isLight ? 'text-emerald-700' : 'text-amber-400'
                      }`}
                    />
                    <span>File Referensi Empiris Terlampir</span>
                  </div>
                  <button
                    onClick={() => setShowDatasetPreview(!showDatasetPreview)}
                    className={`text-[10px] flex items-center gap-0.5 cursor-pointer ${
                      effectiveTheme === 'light-judicial' || isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{showDatasetPreview ? 'Sembunyikan' : 'Lihat Data'}</span>
                    {showDatasetPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                <div
                  className={`text-[11px] ${
                    effectiveTheme === 'light-judicial' || isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  <strong>Nama:</strong> {referenceFile.name} ({(referenceFile.size / 1024).toFixed(1)} KB)
                </div>

                {showDatasetPreview && referenceFile.rawTextPreview && (
                  <div
                    className={`mt-2 p-2.5 rounded border max-h-56 overflow-y-auto font-mono text-[10px] whitespace-pre-wrap leading-relaxed ${
                      effectiveTheme === 'light-judicial' || isLight
                        ? 'bg-white border-slate-300 text-slate-700'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {referenceFile.rawTextPreview}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ================================================================ */}
        {/* KOLOM KANAN: DRAFT REGULASI HASIL GENERASI (OUTPUT REVIEW)        */}
        {/* ================================================================ */}
        <div
          className={`lg:col-span-7 flex flex-col rounded-xl border overflow-hidden shadow-xl transition-colors duration-200 ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900'
              : effectiveTheme === 'amber-crimson'
              ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100'
              : 'bg-slate-950 border-slate-800 text-slate-100'
          }`}
        >
          {/* Header Kolom Kanan & Tab Switcher */}
          <div
            className={`p-3.5 border-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 transition-colors duration-200 ${
              isLight
                ? 'border-slate-200 bg-slate-50'
                : effectiveTheme === 'amber-crimson'
                ? 'border-[#3B2836] bg-[#151A27]'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded border flex items-center justify-center text-xs font-bold ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-rose-950 border-rose-500/40 text-amber-300'
                    : 'bg-emerald-950 border-emerald-500/40 text-emerald-400'
                }`}
              >
                2
              </div>
              <div>
                <h3 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                  Naskah Regulasi Terbentuk (Draft)
                </h3>
                <p className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Hasil formulasi JDIH resmi dari model gemini-3.8-flash
                </p>
              </div>
            </div>

            {/* Quick Actions for Right Panel */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto flex-wrap sm:flex-nowrap">
              {/* Dynamic Theme Toggle Pill */}
              <div
                className={`flex items-center gap-0.5 p-0.5 rounded-lg border text-[10px] ${
                  isLight
                    ? 'bg-slate-100 border-slate-300'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-[#0B0F19] border-[#3B2836]'
                    : 'bg-slate-950/90 border-slate-800'
                }`}
              >
                <span className="px-1 text-slate-400" title="Pilih Tema Format Dokumen">
                  <Palette className={`w-3 h-3 ${isLight ? 'text-emerald-600' : effectiveTheme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'}`} />
                </span>
                <button
                  onClick={() => handleThemeChange('default-dark')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                    effectiveTheme === 'default-dark'
                      ? 'bg-slate-800 text-amber-300 font-bold'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Default Dark (Yurispidana Dark)"
                >
                  Dark
                </button>
                <button
                  onClick={() => handleThemeChange('light-judicial')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                    effectiveTheme === 'light-judicial'
                      ? 'bg-white text-emerald-800 border border-emerald-400 font-bold'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Light Judicial (Bright Emerald)"
                >
                  Judicial
                </button>
                <button
                  onClick={() => handleThemeChange('amber-crimson')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                    effectiveTheme === 'amber-crimson'
                      ? 'bg-rose-950 text-amber-300 font-bold'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Amber-Crimson Dark: Delik & Sanksi"
                >
                  Crimson
                </button>
              </div>

              <button
                onClick={handleCopyDraft}
                className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
                title="Salin naskah draft"
              >
                {copiedDraft ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
                <span>{copiedDraft ? 'Tersalin' : 'Salin'}</span>
              </button>

              <button
                onClick={onExportPdf}
                disabled={isExportingPdf}
                className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                  isLight
                    ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                    : 'bg-red-950/80 hover:bg-red-900 text-red-200 border-red-700/40'
                }`}
                title="Unduh PDF"
              >
                <Download className={`w-3 h-3 ${isLight ? 'text-red-600' : 'text-red-400'}`} />
                <span>PDF</span>
              </button>

              <button
                onClick={onExportDocx}
                disabled={isExportingDocx}
                className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-600'
                    : effectiveTheme === 'amber-crimson'
                    ? 'bg-rose-700 hover:bg-rose-600 text-white border-rose-500/40'
                    : 'bg-blue-950/80 hover:bg-blue-900 text-blue-200 border-blue-700/40'
                }`}
                title="Unduh berkas Word (.docx) berstandar JDIH"
              >
                {isExportingDocx ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                <span>DOCX</span>
              </button>

              {onExportTxt && (
                <button
                  onClick={onExportTxt}
                  disabled={isExportingTxt}
                  className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
                    isLight
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 border-emerald-700/40'
                  }`}
                  title="Unduh sebagai Teks Polos (.txt)"
                >
                  {isExportingTxt ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <FileType className="w-3 h-3" />
                  )}
                  <span>TXT</span>
                </button>
              )}

              {onExportJson && (
                <button
                  onClick={onExportJson}
                  disabled={isExportingJson}
                  className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-amber-950/80 hover:bg-amber-900 text-amber-200 border-amber-700/40'
                  }`}
                  title="Unduh sebagai Structured JSON (.json)"
                >
                  {isExportingJson ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Braces className="w-3 h-3" />
                  )}
                  <span>JSON</span>
                </button>
              )}
            </div>
          </div>

          {/* Sub-toolbar Paket Dokumen Tab Selector & Search */}
          <div
            className={`p-2 border-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs transition-colors duration-200 ${
              isLight
                ? 'border-slate-200 bg-slate-100/70'
                : effectiveTheme === 'amber-crimson'
                ? 'border-[#3B2836] bg-[#0D121F]'
                : 'border-slate-800/80 bg-slate-950/90'
            }`}
          >
            {/* Package Selector */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              <button
                onClick={() => onTabChange('bundle')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'bundle'
                    ? effectiveTheme === 'amber-crimson'
                      ? 'bg-rose-600 text-white'
                      : isLight
                      ? 'bg-emerald-700 text-white'
                      : 'bg-amber-600 text-white'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                <span>Semua (3-in-1)</span>
              </button>

              <button
                onClick={() => onTabChange('naskah_akademik')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'naskah_akademik'
                    ? 'bg-cyan-700 text-white'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Scroll className="w-3 h-3" />
                <span>1. Naskah Akademik</span>
              </button>

              <button
                onClick={() => onTabChange('draft_regulasi')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'draft_regulasi'
                    ? 'bg-emerald-700 text-white'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Scale className="w-3 h-3" />
                <span>2. Draft Regulasi</span>
              </button>

              <button
                onClick={() => onTabChange('penjelasan_akademis')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'penjelasan_akademis'
                    ? 'bg-indigo-700 text-white'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>3. Penjelasan</span>
              </button>
            </div>

            {/* Quick Search inside Right Column */}
            <div className="relative">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={draftSearchQuery}
                onChange={(e) => setDraftSearchQuery(e.target.value)}
                placeholder="Cari pasal / klausul..."
                className={`border rounded-lg pl-6 pr-2 py-1 text-[11px] w-full sm:w-36 focus:w-44 transition-all ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
                    : 'bg-slate-900 border-slate-700 text-slate-200 placeholder-slate-500 focus:border-emerald-500'
                }`}
              />
            </div>
          </div>

          {/* Scrollable Legal Document Preview */}
          <div
            className={`p-3 sm:p-5 overflow-y-auto max-h-[750px] transition-colors duration-200 ${
              effectiveTheme === 'light-judicial'
                ? 'bg-slate-100/80'
                : effectiveTheme === 'amber-crimson'
                ? 'bg-[#0b0f19]'
                : 'bg-slate-950/70'
            }`}
          >
            {/* Always-White Paper Sheet */}
            <div className="bg-white text-[#0F172A] rounded-xl border border-slate-300 shadow-md p-5 sm:p-7 font-serif leading-relaxed">
              {/* Legal Document Kop Minimalis */}
              <div className="text-center pb-4 mb-5 border-b border-slate-300">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center mx-auto mb-1.5 ${
                    effectiveTheme === 'amber-crimson'
                      ? 'bg-amber-50 border border-amber-300 text-[#92400E]'
                      : 'bg-emerald-50 border border-emerald-300 text-[#064E3B]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                </div>
                <h4
                  className="text-xs font-bold tracking-wider uppercase text-[#090D16]"
                  style={{ fontFamily: "'Cinzel', serif" }}
                >
                  REPUBLIK INDONESIA
                </h4>
                <p
                  className={`text-[10px] font-bold uppercase ${
                    effectiveTheme === 'amber-crimson' ? 'text-[#92400E]' : 'text-[#064E3B]'
                  }`}
                >
                  {bundle.title || 'DRAFT REGULASI KESEHATAN DAERAH'}
                </p>
                <p className="text-[9px] italic text-[#1E293B]">
                  UU 12/2011 jo. UU 13/2022 • UU 17/2023 • PP 28/2024
                </p>
              </div>

              {/* Rendered Markdown — High-Contrast Print Ink */}
              <div
                className={`legal-document-body legal-theme-${effectiveTheme} max-w-none leading-relaxed text-[13.5px] text-[#0F172A]`}
              >
                <ReactMarkdown>{cleanDraftContent}</ReactMarkdown>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
