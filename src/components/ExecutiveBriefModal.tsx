import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Edit3,
  FileDown,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import type {
  ExecutiveBriefCitationSummary,
  ExecutiveBriefData,
  ExecutiveBriefDecisionStatus,
  ExecutiveBriefModuleType,
  ExecutiveBriefRiskLevel,
} from '../types';
import { generateExecutiveBrief } from '../services/executiveBriefService';
import {
  exportExecutiveBriefToDocx,
  exportExecutiveBriefToPdf,
} from '../utils/documentExporter';

const JUSTITIA_LOGO_URL = '/assets/aistudio/Justice__Small__854bff18.png';

interface ExecutiveBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  moduleType: ExecutiveBriefModuleType;
  documentMarkdown: string;
  contextLabel?: string;
  scorecardScore?: number | null;
  citationSummary?: ExecutiveBriefCitationSummary | null;
  defaultFilenameBase?: string;
}

const DECISION_OPTIONS: ExecutiveBriefDecisionStatus[] = [
  'DITUNDA UNTUK PENYEMPURNAAN',
  'SETUJUI DENGAN CATATAN REVISI',
  'LAYAK DITETAPKAN',
  'PERLU KAJIAN LANJUTAN',
];

function getDecisionBannerStyle(status: ExecutiveBriefDecisionStatus): {
  box: string;
  badge: string;
  text: string;
} {
  if (status === 'DITUNDA UNTUK PENYEMPURNAAN') {
    return {
      box: 'bg-red-50 border-red-700 border-l-4',
      badge: 'bg-red-700 text-white',
      text: 'text-red-900',
    };
  }
  if (status === 'LAYAK DITETAPKAN') {
    return {
      box: 'bg-emerald-50 border-emerald-700 border-l-4',
      badge: 'bg-emerald-700 text-white',
      text: 'text-emerald-900',
    };
  }
  if (status === 'SETUJUI DENGAN CATATAN REVISI') {
    return {
      box: 'bg-amber-50 border-amber-700 border-l-4',
      badge: 'bg-amber-700 text-white',
      text: 'text-amber-900',
    };
  }
  return {
    box: 'bg-sky-50 border-sky-700 border-l-4',
    badge: 'bg-sky-700 text-white',
    text: 'text-sky-900',
  };
}

function getRiskBadgeStyle(level: ExecutiveBriefRiskLevel): string {
  if (level === 'KRITIS') return 'bg-red-100 text-red-900 border-red-300';
  if (level === 'SEDANG') return 'bg-amber-100 text-amber-900 border-amber-300';
  if (level === 'AMAN') return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  return 'bg-sky-100 text-sky-900 border-sky-300';
}

function formatModuleName(mod: ExecutiveBriefModuleType): string {
  if (mod === 'legal_opinion') return 'Legal Opinion';
  if (mod === 'telaahan_staf') return 'Telaahan Staf';
  return 'Legislative Draft Analyzer';
}

export const ExecutiveBriefModal: React.FC<ExecutiveBriefModalProps> = ({
  isOpen,
  onClose,
  moduleType,
  documentMarkdown,
  contextLabel,
  scorecardScore,
  citationSummary,
  defaultFilenameBase,
}) => {
  const { theme, isLight } = useAppTheme();

  const [brief, setBrief] = useState<ExecutiveBriefData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<'pdf' | 'docx' | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [recipientDraft, setRecipientDraft] = useState<string>(
    'Yth. Kepala Daerah / Pimpinan Instansi'
  );

  const loadBrief = async (recipientOverride?: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const generated = await generateExecutiveBrief({
        moduleType,
        documentMarkdown,
        contextLabel,
        recipientTitle: recipientOverride || recipientDraft,
        scorecardScore: typeof scorecardScore === 'number' ? scorecardScore : null,
        citationSummary: citationSummary || null,
      });
      setBrief(generated);
      setRecipientDraft(generated.tujuan);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setErrorMsg(err?.message || 'Gagal menyusun Ringkasan Eksekutif satu halaman.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadBrief();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const buildSafeFilename = (ext: 'pdf' | 'docx') => {
    const clean = (defaultFilenameBase || contextLabel || moduleType)
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .slice(0, 46);
    return `Ringkasan_Eksekutif_1Hal_${clean}.${ext}`;
  };

  const handleExportPdf = async () => {
    if (!brief || isExporting) return;
    setIsExporting('pdf');
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await exportExecutiveBriefToPdf(brief, {
        filename: buildSafeFilename('pdf'),
        logoUrl: JUSTITIA_LOGO_URL,
      });
      setSuccessMsg('Ringkasan Eksekutif 1 Halaman (.pdf) berhasil diunduh.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengekspor PDF satu halaman.');
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportDocx = async () => {
    if (!brief || isExporting) return;
    setIsExporting('docx');
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await exportExecutiveBriefToDocx(brief, {
        filename: buildSafeFilename('docx'),
        logoUrl: JUSTITIA_LOGO_URL,
      });
      setSuccessMsg('Ringkasan Eksekutif 1 Halaman (.docx) berhasil diunduh.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengekspor Word (.docx) satu halaman.');
    } finally {
      setIsExporting(null);
    }
  };

  const shellClasses = isLight
    ? 'bg-slate-100 text-slate-900 border-slate-300'
    : theme === 'amber-crimson'
    ? 'bg-[#0E111B] text-slate-100 border-[#4A2536]'
    : 'bg-slate-950 text-slate-100 border-slate-800';

  const toolbarClasses = isLight
    ? 'bg-white border-slate-300'
    : theme === 'amber-crimson'
    ? 'bg-[#171221] border-[#3B2836]'
    : 'bg-slate-900 border-slate-800';

  const decisionPalette = brief
    ? getDecisionBannerStyle(brief.rekomendasiKeputusan)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Ringkasan Eksekutif Satu Halaman Pimpinan"
    >
      <div
        className={`w-full max-w-5xl max-h-[95vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${shellClasses}`}
      >
        {/* Top Action Bar */}
        <div
          className={`px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${toolbarClasses}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold leading-tight truncate">
                Ringkasan Eksekutif 1 Halaman (Pimpinan &amp; Kepala Daerah)
              </h2>
              <p
                className={`text-[13px] truncate ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Format nota keputusan satu halaman A4 siap cetak dan lembar disposisi pimpinan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              disabled={!brief || isLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isEditing
                  ? 'bg-amber-600 text-white border-amber-500'
                  : isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              {isEditing ? 'Selesai Sunting' : 'Sunting Cepat'}
            </button>

            <button
              type="button"
              onClick={() => loadBrief()}
              disabled={isLoading || isExporting !== null}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Buat Ulang
            </button>

            <button
              type="button"
              onClick={handleExportDocx}
              disabled={!brief || isLoading || isExporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-700 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isExporting === 'docx' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              Word (.docx)
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!brief || isLoading || isExporting !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isExporting === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              Unduh PDF (1 Hal.)
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              aria-label="Tutup jendela ringkasan eksekutif"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notices */}
        {(errorMsg || successMsg || brief?.sourceNotice) && (
          <div className="px-4 sm:px-5 pt-3 space-y-2">
            {errorMsg && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 text-rose-900 px-3.5 py-2.5 text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 px-3.5 py-2.5 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            {brief?.sourceNotice && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 px-3.5 py-2.5 text-[13px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{brief.sourceNotice}</span>
              </div>
            )}
          </div>
        )}

        {/* Scrollable Sheet Preview */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {isLoading ? (
            <div className="max-w-[794px] mx-auto bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 p-8 sm:p-12 flex flex-col items-center justify-center min-h-[520px] gap-4">
              <Loader2 className="w-10 h-10 animate-spin text-emerald-700" />
              <div className="text-center space-y-1">
                <p className="text-base font-bold text-slate-900">
                  Menyusun Ringkasan Eksekutif Satu Halaman...
                </p>
                <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                  Menyaring inti persoalan, rekomendasi keputusan anti-kontradiksi, risiko hukum
                  &amp; anggaran, serta rencana tindak lanjut untuk pimpinan instansi dan kepala
                  daerah.
                </p>
              </div>
            </div>
          ) : brief && decisionPalette ? (
            <article className="max-w-[794px] mx-auto bg-white text-slate-900 rounded-xl shadow-xl border border-slate-300 overflow-hidden">
              {/* Top Institutional Header */}
              <div className="bg-slate-900 text-white px-5 sm:px-7 py-4 border-b-4 border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center">
                    <img
                      src={JUSTITIA_LOGO_URL}
                      alt="Logo Justitia ADHI LEXIA"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      ADHI LEXIA &nbsp;|&nbsp; Nota Keputusan Eksekutif (1 Halaman)
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight leading-tight">
                      RINGKASAN EKSEKUTIF PIMPINAN
                    </h3>
                    <p className="text-[12.5px] text-slate-300">
                      Bahan Pengambilan Keputusan Kepala Daerah / Pimpinan Instansi
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right text-[12.5px] shrink-0">
                  <div className="font-bold text-amber-200">{brief.tanggalDokumen}</div>
                  <div className="text-slate-300">Sumber: {formatModuleName(brief.sumberModul)}</div>
                  <div className="text-slate-400 italic">Halaman 1 dari 1</div>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4">
                {/* Metadata */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 space-y-2 text-[13.5px]">
                  <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr] gap-1 sm:gap-2 items-center">
                    <span className="font-bold text-slate-600 uppercase text-xs tracking-wide">
                      Kepada
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={brief.tujuan}
                        onChange={(e) => {
                          setRecipientDraft(e.target.value);
                          setBrief({ ...brief, tujuan: e.target.value });
                        }}
                        className="w-full px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
                      />
                    ) : (
                      <span className="font-bold text-slate-900">{brief.tujuan}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr] gap-1 sm:gap-2 items-start">
                    <span className="font-bold text-slate-600 uppercase text-xs tracking-wide pt-0.5">
                      Perihal
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={brief.perihal}
                        onChange={(e) => setBrief({ ...brief, perihal: e.target.value })}
                        className="w-full px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 text-sm"
                      />
                    ) : (
                      <span className="font-medium text-slate-900 leading-snug">
                        {brief.perihal}
                      </span>
                    )}
                  </div>
                </div>

                {/* Hero Decision Banner */}
                <div
                  className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${decisionPalette.box}`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className={`text-[11px] font-bold uppercase tracking-wider ${decisionPalette.text}`}
                    >
                      Rekomendasi Keputusan Pimpinan
                    </div>
                    {isEditing ? (
                      <select
                        value={brief.rekomendasiKeputusan}
                        onChange={(e) =>
                          setBrief({
                            ...brief,
                            rekomendasiKeputusan: e.target.value as ExecutiveBriefDecisionStatus,
                          })
                        }
                        className="w-full sm:w-auto px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                      >
                        {DECISION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className={`text-base sm:text-lg font-extrabold ${decisionPalette.text}`}>
                        {brief.rekomendasiKeputusan}
                      </div>
                    )}
                    {isEditing ? (
                      <input
                        type="text"
                        value={brief.alasanKeputusanSingkat}
                        onChange={(e) =>
                          setBrief({ ...brief, alasanKeputusanSingkat: e.target.value })
                        }
                        className="w-full px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-800 text-[13px]"
                      />
                    ) : (
                      <p className="text-[13px] text-slate-800 leading-snug">
                        {brief.alasanKeputusanSingkat}
                      </p>
                    )}
                  </div>

                  {typeof brief.skorKepatuhan === 'number' && (
                    <div className="bg-white rounded-xl border border-slate-300 px-4 py-2.5 text-center shrink-0 min-w-[116px]">
                      <div
                        className={`text-2xl font-extrabold leading-none tabular-nums ${decisionPalette.text}`}
                      >
                        {brief.skorKepatuhan}%
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-600">
                        <Award className="w-3 h-3" />
                        Skor Kepatuhan
                      </div>
                    </div>
                  )}
                </div>

                {/* I. Intisari Eksekutif */}
                <section>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-emerald-700 pb-1 mb-2">
                    I. Intisari Eksekutif
                  </h4>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      value={brief.ringkasanEksekutif}
                      onChange={(e) =>
                        setBrief({ ...brief, ringkasanEksekutif: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-900 text-[13.5px] leading-relaxed"
                    />
                  ) : (
                    <p className="bg-slate-50 border-l-4 border-slate-900 rounded-r-lg px-3.5 py-2.5 text-[13.5px] leading-relaxed text-slate-800 text-justify">
                      {brief.ringkasanEksekutif}
                    </p>
                  )}
                </section>

                {/* Two Column Block */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* II. Temuan Strategis Utama */}
                  <section>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-emerald-700 pb-1 mb-2.5">
                      II. Temuan Strategis Utama
                    </h4>
                    <ol className="space-y-2">
                      {brief.temuanUtama.slice(0, 4).map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-[13px] leading-snug text-slate-800"
                        >
                          <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ol>
                  </section>

                  {/* III. Matriks Risiko & Dampak */}
                  <section>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-emerald-700 pb-1 mb-2.5">
                      III. Matriks Risiko &amp; Dampak
                    </h4>
                    <div className="space-y-2">
                      {brief.risikoDanDampak.slice(0, 3).map((risk, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10.5px] font-extrabold uppercase px-2 py-0.5 rounded border ${getRiskBadgeStyle(
                                risk.level
                              )}`}
                            >
                              {risk.level}
                            </span>
                            <span className="text-[13px] font-bold text-slate-900">
                              {risk.title}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-slate-700 leading-snug mt-1">
                            {risk.impact}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* IV. Opsi Keputusan Pimpinan */}
                <section>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-emerald-700 pb-1 mb-2">
                    IV. Opsi Keputusan Pimpinan
                  </h4>
                  <div className="legal-table-scroll-wrapper rounded-lg border border-slate-300">
                    <table className="w-full table-auto border-collapse text-[13px]">
                      <thead>
                        <tr className="bg-slate-900 text-white">
                          <th className="text-left px-2.5 py-1.5 font-semibold">Opsi Kebijakan</th>
                          <th className="text-left px-2.5 py-1.5 font-semibold">
                            Implikasi Hukum / Operasional
                          </th>
                          <th className="text-center px-2.5 py-1.5 font-semibold w-36">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {brief.opsiKeputusanPimpinan.slice(0, 2).map((opt, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-200 align-top bg-white"
                          >
                            <td className="px-2.5 py-2 font-bold text-slate-900 break-words">
                              {opt.opsi}
                            </td>
                            <td className="px-2.5 py-2 text-slate-700 break-words">
                              {opt.implikasi}
                            </td>
                            <td
                              className={`px-2.5 py-2 text-center font-bold text-[11px] uppercase ${
                                opt.direkomendasikan
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {opt.direkomendasikan ? 'Direkomendasikan' : 'Alternatif'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* V. Rencana Tindak Lanjut Segera */}
                <section>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-emerald-700 pb-1 mb-2">
                    V. Rencana Tindak Lanjut Segera
                  </h4>
                  <div className="legal-table-scroll-wrapper rounded-lg border border-slate-300">
                    <table className="w-full table-auto border-collapse text-[13px]">
                      <thead>
                        <tr className="bg-slate-900 text-white">
                          <th className="text-center px-2 py-1.5 font-semibold w-10">No</th>
                          <th className="text-left px-2.5 py-1.5 font-semibold">
                            Langkah Aksi Prioritas
                          </th>
                          <th className="text-left px-2.5 py-1.5 font-semibold w-44">
                            Penanggung Jawab
                          </th>
                          <th className="text-center px-2.5 py-1.5 font-semibold w-28">
                            Target Waktu
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {brief.rencanaTindakLanjut.slice(0, 3).map((act, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-200 align-top bg-white"
                          >
                            <td className="px-2 py-2 text-center font-bold text-slate-900">
                              {idx + 1}
                            </td>
                            <td className="px-2.5 py-2 text-slate-800 break-words">{act.step}</td>
                            <td className="px-2.5 py-2 text-slate-700 break-words">{act.owner}</td>
                            <td className="px-2.5 py-2 text-center font-semibold text-slate-900">
                              {act.timeline}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Citation Strip */}
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] italic text-emerald-950">
                  <strong>Status Dasar Hukum &amp; Sitasi:</strong> {brief.catatanSitasiTerbaru}
                </div>

                {/* Lembar Disposisi Singkat */}
                <div className="rounded-lg border-2 border-slate-900 bg-slate-50 grid grid-cols-1 sm:grid-cols-[1fr_195px]">
                  <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-slate-300 space-y-2.5">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      Lembar Disposisi / Arahan Singkat Pimpinan
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-slate-800">
                      <span>☐ Setujui Rekomendasi</span>
                      <span>☐ Tunda &amp; Lakukan Revisi</span>
                      <span>☐ Jadwalkan Rapat Koordinasi</span>
                    </div>
                    <div className="text-[12px] text-slate-600 pt-1">
                      Catatan / Instruksi Khusus:
                      <div className="border-b border-slate-400 h-5" />
                      <div className="border-b border-slate-400 h-5" />
                    </div>
                  </div>
                  <div className="p-3.5 flex flex-col justify-between text-center">
                    <div className="text-[12px] font-bold text-slate-900">
                      Paraf / Tanda Tangan &amp; Tanggal
                    </div>
                    <div className="border-b border-slate-500 h-14 mx-2" />
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-slate-200 px-5 sm:px-7 py-2.5 flex items-center justify-between text-[11.5px] italic text-slate-600 bg-slate-50/70">
                <span>
                  ADHI LEXIA — Ringkasan Eksekutif Satu Halaman untuk Pimpinan Instansi &amp;
                  Kepala Daerah
                </span>
                <span>Halaman 1 dari 1</span>
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
};
