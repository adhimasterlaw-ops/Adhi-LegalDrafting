import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FilePlus2,
  Globe2,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  XCircle,
  HelpCircle,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  AnalyzerLegalProductType,
  CitationComparisonResponse,
  CitationComparisonRow,
  CitationComparisonStatus,
  CitationHierarchyTier,
  ExecutiveBriefCitationSummary,
  VerticalSyncAlignment,
} from '../../types';
import {
  compareDraftCitations,
  extractLocalCitationCandidates,
} from '../../services/draftAnalyzerService';

type StatusFilter = 'Semua' | 'Perlu Pembaruan' | CitationComparisonStatus;

interface CitationComparisonPanelProps {
  draftText: string;
  draftFileName: string;
  legalProductType: AnalyzerLegalProductType;
  reportMarkdown: string;
  isAnalyzing: boolean;
  autoTriggerNonce: number;
  onInsertToReport?: (markdownSection: string) => void;
  onSummaryChange?: (summary: ExecutiveBriefCitationSummary | null) => void;
}

function escapeMarkdownCell(value: string): string {
  return String(value || '-')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

function isSafeHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

const HIERARCHY_TIERS_ORDERED: CitationHierarchyTier[] = [
  'UUD 1945',
  'TAP MPR',
  'UU / Perppu',
  'PP',
  'Perpres',
  'Permen / Lembaga',
  'Perda / Perkada / Daerah',
];

function buildCitationMarkdownSection(data: CitationComparisonResponse): string {
  const checkedDate = new Date(data.checkedAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const modeLabel =
    data.groundingMode === 'google-search'
      ? 'Verifikasi Web Langsung (JDIH / BPK)'
      : 'Basis Pengetahuan Hukum Internal (Fallback — verifikasi ulang tautan resmi di peraturan.bpk.go.id / JDIH)';

  const syncLine =
    typeof data.skorSinkronisasiVertikal === 'number'
      ? `**Skor Sinkronisasi Vertikal:** ${data.skorSinkronisasiVertikal}% (${data.statusSinkronisasiVertikal || 'PERLU HARMONISASI'})  `
      : '';

  const header = [
    '## PERBANDINGAN SITASI REGULASI SEKTORAL PUSAT TERBARU & SINKRONISASI VERTIKAL',
    '',
    `**Tanggal Pemeriksaan:** ${checkedDate}  `,
    `**Metode Verifikasi:** ${modeLabel}  `,
    ...(syncLine ? [syncLine] : []),
    `**Ringkasan:** ${data.ringkasanUmum}`,
    '',
    '| Sitasi dalam Draf & Hierarki | Status & Sinkronisasi | Peraturan Sektoral Pusat Terbaru | Perbandingan & Perubahan Inti | Rekomendasi Penyesuaian |',
    '| :--- | :--- | :--- | :--- | :--- |',
  ];

  const body = data.rows.map((row) => {
    const tierPart = row.tingkatHierarki ? ` — *${escapeMarkdownCell(row.tingkatHierarki)}*` : '';
    const citeCell = `${escapeMarkdownCell(row.sitasiDalamDraf)} *(${escapeMarkdownCell(
      row.lokasiDalamDraf
    )})*${tierPart}`;
    const alignPart = row.kesesuaianVertikal ? ` / ${escapeMarkdownCell(row.kesesuaianVertikal)}` : '';
    const regCell = isSafeHttpUrl(row.tautanResmi)
      ? `[${escapeMarkdownCell(row.regulasiPusatTerbaru)}](${row.tautanResmi.trim()})`
      : escapeMarkdownCell(row.regulasiPusatTerbaru);
    return `| ${citeCell} | **${escapeMarkdownCell(
      row.statusKeberlakuan
    )}**${alignPart} | ${regCell} | ${escapeMarkdownCell(row.ringkasanPerubahan)} | ${escapeMarkdownCell(
      row.rekomendasiPenyesuaian
    )} |`;
  });

  const missingBlock =
    data.regulasiWajibHilang && data.regulasiWajibHilang.length > 0
      ? [
          '',
          '**Regulasi Sektoral Pusat Wajib yang Belum Tercantum:**',
          ...data.regulasiWajibHilang.map((m) => {
            const label = isSafeHttpUrl(m.tautanResmi)
              ? `[${escapeMarkdownCell(m.regulasi)}](${m.tautanResmi.trim()})`
              : escapeMarkdownCell(m.regulasi);
            return `- **${label}** *(${escapeMarkdownCell(m.tingkatHierarki)})*: ${escapeMarkdownCell(m.alasanWajib)}`;
          }),
        ]
      : [];

  const sourcesBlock =
    data.groundedSources.length > 0
      ? [
          '',
          '**Sumber Web Rujukan:**',
          ...data.groundedSources
            .filter((s) => isSafeHttpUrl(s.uri))
            .slice(0, 8)
            .map((s) => `- [${escapeMarkdownCell(s.title || s.domain || s.uri)}](${s.uri.trim()})`),
        ]
      : [];

  return [...header, ...body, ...missingBlock, ...sourcesBlock].join('\n');
}

export const CitationComparisonPanel: React.FC<CitationComparisonPanelProps> = ({
  draftText,
  draftFileName,
  legalProductType,
  reportMarkdown,
  isAnalyzing,
  autoTriggerNonce,
  onInsertToReport,
  onSummaryChange,
}) => {
  const { theme, isLight } = useAppTheme();

  const [result, setResult] = useState<CitationComparisonResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [tierFilter, setTierFilter] = useState<CitationHierarchyTier | 'Semua'>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedMatrix, setCopiedMatrix] = useState<boolean>(false);
  const [insertedNotice, setInsertedNotice] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const lastAutoNonceRef = useRef<number>(0);
  const lastDraftHashRef = useRef<string>('');

  const trimmedDraft = draftText.trim();
  const hasUsableDraft = trimmedDraft.length >= 20;

  const localCandidates = useMemo(
    () => extractLocalCitationCandidates(trimmedDraft),
    [trimmedDraft]
  );

  // Reset hasil jika draf utama diganti dengan berkas baru
  useEffect(() => {
    const nextSignature = `${draftFileName}::${trimmedDraft.length}::${trimmedDraft.slice(0, 80)}`;
    if (lastDraftHashRef.current && lastDraftHashRef.current !== nextSignature) {
      abortRef.current?.abort();
      setResult(null);
      setErrorMsg(null);
      setStatusFilter('Semua');
      setTierFilter('Semua');
      setSearchQuery('');
      setInsertedNotice(false);
      onSummaryChange?.(null);
    }
    lastDraftHashRef.current = nextSignature;
  }, [draftFileName, trimmedDraft, onSummaryChange]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runComparison = async () => {
    if (!hasUsableDraft) {
      setErrorMsg('Unggah Draf Utama terlebih dahulu agar sitasi peraturan dapat dibandingkan.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);
    setInsertedNotice(false);

    try {
      const response = await compareDraftCitations(
        {
          draftFileName: draftFileName || 'Draf_Regulasi',
          legalProductType,
          draftText: trimmedDraft,
          reportMarkdown,
        },
        controller.signal
      );
      setResult(response);
      setStatusFilter('Semua');
      setTierFilter('Semua');
      onSummaryChange?.({
        totalSitasi: response.rows.length,
        perluPembaruan: response.perluPembaruan,
        dicabut: response.rows.filter((r) => r.statusKeberlakuan === 'Dicabut').length,
        diubah: response.rows.filter((r) => r.statusKeberlakuan === 'Diubah Sebagian').length,
        ringkasanUmum: response.ringkasanUmum,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setErrorMsg(
        err?.message || 'Gagal menjalankan perbandingan sitasi regulasi sektoral pusat.'
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsLoading(false);
    }
  };

  // Picu perbandingan otomatis begitu analisis utama selesai (autoTriggerNonce berubah)
  useEffect(() => {
    if (autoTriggerNonce <= 0 || autoTriggerNonce === lastAutoNonceRef.current) return;
    if (!hasUsableDraft) return;
    lastAutoNonceRef.current = autoTriggerNonce;
    void runComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTriggerNonce, hasUsableDraft]);

  const counts = useMemo(() => {
    const rows = result?.rows || [];
    return {
      total: rows.length,
      berlaku: rows.filter((r) => r.statusKeberlakuan === 'Berlaku').length,
      diubah: rows.filter((r) => r.statusKeberlakuan === 'Diubah Sebagian').length,
      dicabut: rows.filter((r) => r.statusKeberlakuan === 'Dicabut').length,
      perluVerifikasi: rows.filter((r) => r.statusKeberlakuan === 'Perlu Verifikasi').length,
      perluPembaruan: rows.filter(
        (r) => r.statusKeberlakuan === 'Dicabut' || r.statusKeberlakuan === 'Diubah Sebagian'
      ).length,
    };
  }, [result]);

  const hierarchyStats = useMemo(() => {
    const rows = result?.rows || [];
    return HIERARCHY_TIERS_ORDERED.map((tier) => {
      const items = rows.filter((r) => r.tingkatHierarki === tier);
      const conflicts = items.filter(
        (r) => r.kesesuaianVertikal === 'Konflik Norma' || r.statusKeberlakuan === 'Dicabut'
      ).length;
      const updates = items.filter(
        (r) =>
          r.kesesuaianVertikal === 'Perlu Pemutakhiran' ||
          r.statusKeberlakuan === 'Diubah Sebagian'
      ).length;
      return {
        tier,
        total: items.length,
        conflicts,
        updates,
      };
    }).filter((t) => t.total > 0 || t.tier === 'UU / Perppu' || t.tier === 'PP' || t.tier === 'Perpres' || t.tier === 'Permen / Lembaga');
  }, [result]);

  const filteredRows = useMemo(() => {
    const rows = result?.rows || [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (tierFilter !== 'Semua' && row.tingkatHierarki !== tierFilter) {
        return false;
      }

      if (statusFilter === 'Perlu Pembaruan') {
        if (
          row.statusKeberlakuan !== 'Dicabut' &&
          row.statusKeberlakuan !== 'Diubah Sebagian'
        ) {
          return false;
        }
      } else if (statusFilter !== 'Semua' && row.statusKeberlakuan !== statusFilter) {
        return false;
      }

      if (!q) return true;
      return (
        row.sitasiDalamDraf.toLowerCase().includes(q) ||
        row.lokasiDalamDraf.toLowerCase().includes(q) ||
        (row.tingkatHierarki || '').toLowerCase().includes(q) ||
        row.regulasiPusatTerbaru.toLowerCase().includes(q) ||
        row.ringkasanPerubahan.toLowerCase().includes(q) ||
        row.rekomendasiPenyesuaian.toLowerCase().includes(q)
      );
    });
  }, [result, statusFilter, tierFilter, searchQuery]);

  const handleCopyMatrix = async () => {
    if (!result) return;
    const md = buildCitationMarkdownSection(result);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMatrix(true);
      setTimeout(() => setCopiedMatrix(false), 2500);
    } catch {
      setErrorMsg('Tidak dapat menyalin teks ke clipboard peramban.');
    }
  };

  const handleInsertMatrix = () => {
    if (!result || !onInsertToReport) return;
    const md = buildCitationMarkdownSection(result);
    onInsertToReport(md);
    setInsertedNotice(true);
    setTimeout(() => setInsertedNotice(false), 3000);
  };

  const panelSurface = isLight
    ? 'bg-white border-slate-300 shadow-slate-200/70 text-slate-900'
    : theme === 'amber-crimson'
    ? 'bg-[#121622] border-[#3B2836] text-slate-100'
    : 'bg-slate-900/90 border-slate-800 text-slate-100';

  const subtleCard = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-800'
    : theme === 'amber-crimson'
    ? 'bg-[#0B0F19] border-[#3B2836] text-slate-200'
    : 'bg-slate-950/70 border-slate-800 text-slate-200';

  const inputSurface = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-500 focus:border-emerald-600'
    : theme === 'amber-crimson'
    ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 placeholder:text-slate-400 focus:border-amber-500'
    : 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-400 focus:border-emerald-500';

  const getStatusBadgeClasses = (status: CitationComparisonStatus) => {
    if (status === 'Berlaku') {
      return isLight
        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
        : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40';
    }
    if (status === 'Diubah Sebagian') {
      return isLight
        ? 'bg-amber-50 text-amber-800 border-amber-300'
        : 'bg-amber-950/70 text-amber-300 border-amber-500/40';
    }
    if (status === 'Dicabut') {
      return isLight
        ? 'bg-rose-50 text-rose-800 border-rose-300'
        : 'bg-rose-950/70 text-rose-300 border-rose-500/40';
    }
    return isLight
      ? 'bg-sky-50 text-sky-800 border-sky-300'
      : 'bg-sky-950/70 text-sky-300 border-sky-500/40';
  };

  const renderStatusIcon = (status: CitationComparisonStatus) => {
    if (status === 'Berlaku') return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
    if (status === 'Diubah Sebagian') return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
    if (status === 'Dicabut') return <XCircle className="w-3.5 h-3.5 shrink-0" />;
    return <HelpCircle className="w-3.5 h-3.5 shrink-0" />;
  };

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'Semua', label: 'Semua', count: counts.total },
    { key: 'Perlu Pembaruan', label: 'Perlu Pembaruan', count: counts.perluPembaruan },
    { key: 'Dicabut', label: 'Dicabut', count: counts.dicabut },
    { key: 'Diubah Sebagian', label: 'Diubah Sebagian', count: counts.diubah },
    { key: 'Berlaku', label: 'Berlaku', count: counts.berlaku },
    { key: 'Perlu Verifikasi', label: 'Perlu Verifikasi', count: counts.perluVerifikasi },
  ];

  const primaryBtnClasses = isLight
    ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-800'
    : theme === 'amber-crimson'
    ? 'bg-gradient-to-r from-amber-600 to-rose-700 hover:from-amber-500 hover:to-rose-600 text-white border-amber-500/40'
    : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/50';

  const secondaryBtnClasses = isLight
    ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
    : theme === 'amber-crimson'
    ? 'bg-[#1A1320] hover:bg-[#26192C] text-slate-100 border-[#4A2536]'
    : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700';

  return (
    <section
      aria-label="Perbandingan Sitasi Regulasi Sektoral Pusat Terbaru"
      className={`rounded-2xl border shadow-lg overflow-hidden transition-colors duration-200 ${panelSurface}`}
    >
      {/* Header Panel */}
      <div
        className={`px-4 sm:px-5 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 ${
          isLight
            ? 'bg-slate-50/90 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-gradient-to-r from-[#21101B] via-[#141826] to-[#121622] border-[#3B2836]'
            : 'bg-gradient-to-r from-emerald-950/35 via-slate-900 to-slate-900 border-slate-800'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : theme === 'amber-crimson'
                ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
            }`}
          >
            <Scale className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h3
                className={`text-sm sm:text-[15px] font-bold uppercase tracking-wide ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                Perbandingan Sitasi &amp; Sinkronisasi Vertikal Regulasi Pusat
              </h3>
              {result && (
                <span
                  className={`inline-flex items-center gap-1.5 text-[13px] font-medium px-2.5 py-0.5 rounded-full border ${
                    result.groundingMode === 'google-search'
                      ? isLight
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                      : isLight
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                  }`}
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  {result.groundingMode === 'google-search'
                    ? 'Terverifikasi Web BPK/JDIH'
                    : 'Fallback Pengetahuan Hukum'}
                </span>
              )}
            </div>
            <p
              className={`text-[13.5px] leading-relaxed mt-1 ${
                isLight ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              Otomatis mendeteksi dasar hukum di dalam draf, memetakan hierarki UU No. 12/2011 jo.
              UU 13/2022, menguji status pencabutan/perubahan, serta menandai regulasi sektoral
              pusat wajib yang belum tercantum guna memastikan sinkronisasi vertikal yang sempurna.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {result && result.rows.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopyMatrix}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${secondaryBtnClasses}`}
                title="Salin matriks perbandingan dalam format tabel Markdown"
              >
                {copiedMatrix ? (
                  <ClipboardCheck className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedMatrix ? 'Tersalin' : 'Salin Matriks'}
              </button>
              {onInsertToReport && (
                <button
                  type="button"
                  onClick={handleInsertMatrix}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${secondaryBtnClasses}`}
                  title="Sisipkan atau perbarui bagian perbandingan sitasi di Rich Document Viewer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  {insertedNotice ? 'Disisipkan!' : 'Sisipkan ke Laporan'}
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={runComparison}
            disabled={!hasUsableDraft || isLoading}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
              !hasUsableDraft || isLoading
                ? 'opacity-50 cursor-not-allowed'
                : 'cursor-pointer shadow-sm'
            } ${primaryBtnClasses}`}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : result ? (
              <RefreshCw className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isLoading
              ? 'Memeriksa Sitasi...'
              : result
              ? 'Periksa Ulang'
              : 'Bandingkan Sitasi Terbaru'}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Error Banner */}
        {errorMsg && (
          <div
            className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isLight
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-start gap-2.5 text-sm leading-relaxed">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={runComparison}
              disabled={!hasUsableDraft || isLoading}
              className={`self-start sm:self-auto px-3 py-1.5 rounded-lg border text-sm font-medium shrink-0 cursor-pointer ${
                isLight
                  ? 'bg-white border-rose-300 text-rose-800 hover:bg-rose-100'
                  : 'bg-rose-900/50 border-rose-500/50 text-rose-100 hover:bg-rose-900'
              }`}
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Grounding Fallback Notice */}
        {result?.groundingNotice && (
          <div
            className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-sm leading-relaxed ${
              isLight
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{result.groundingNotice}</span>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border px-4 py-3.5 flex items-center gap-3 ${subtleCard}`}
            >
              <Loader2 className="w-5 h-5 animate-spin text-emerald-500 shrink-0" />
              <div className="text-sm leading-relaxed">
                <span className="font-semibold">
                  Membandingkan sitasi draf dengan peraturan sektoral pusat terbaru...
                </span>{' '}
                <span className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                  Memeriksa status pencabutan, perubahan sebagian, dan regulasi pengganti di JDIH
                  / BPK.
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-18 rounded-xl border animate-pulse ${
                    isLight
                      ? 'bg-slate-100 border-slate-200'
                      : 'bg-slate-800/60 border-slate-700/60'
                  }`}
                />
              ))}
            </div>
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-12 rounded-xl border animate-pulse ${
                    isLight
                      ? 'bg-slate-100 border-slate-200'
                      : 'bg-slate-800/50 border-slate-700/50'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty / Pre-run State */}
        {!isLoading && !result && (
          <div className={`rounded-xl border p-4 sm:p-5 space-y-3.5 ${subtleCard}`}>
            {hasUsableDraft ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    {localCandidates.length > 0
                      ? `${localCandidates.length} kandidat sitasi peraturan terdeteksi di draf`
                      : 'Draf siap diperiksa terhadap regulasi sektoral pusat terbaru'}
                  </div>
                  <div
                    className={`text-[13px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}
                  >
                    {isAnalyzing
                      ? 'Panel akan berjalan otomatis setelah analisis utama selesai...'
                      : 'Klik "Bandingkan Sitasi Terbaru" untuk memverifikasi status keberlakuan.'}
                  </div>
                </div>
                {localCandidates.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {localCandidates.slice(0, 14).map((candidate) => (
                      <span
                        key={candidate}
                        className={`text-[13px] px-2.5 py-1 rounded-lg border leading-snug ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-800'
                            : theme === 'amber-crimson'
                            ? 'bg-[#171221] border-[#3B2836] text-slate-200'
                            : 'bg-slate-900 border-slate-700 text-slate-200'
                        }`}
                      >
                        {candidate}
                      </span>
                    ))}
                    {localCandidates.length > 14 && (
                      <span
                        className={`text-[13px] px-2.5 py-1 rounded-lg border font-medium ${
                          isLight
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-emerald-950/50 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        +{localCandidates.length - 14} sitasi lainnya
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div
                className={`text-sm leading-relaxed ${
                  isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                Unggah Draf Utama pada panel di atas untuk mengaktifkan deteksi sitasi instan dan
                perbandingan otomatis terhadap peraturan sektoral pusat terbaru (UU, PP, Perpres,
                dan Permen).
              </div>
            )}
          </div>
        )}

        {/* Result State */}
        {!isLoading && result && (
          <div className="space-y-4">
            {/* Summary & Vertical Sync Score Banner */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_250px] gap-3">
              <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${subtleCard}`}>
                <p className={isLight ? 'text-slate-900' : 'text-slate-100'}>
                  {result.ringkasanUmum}
                </p>
                <div
                  className={`mt-1.5 text-[13px] flex flex-wrap items-center gap-x-4 gap-y-1 ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  <span>
                    Berkas diuji:{' '}
                    <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                      {draftFileName}
                    </strong>
                  </span>
                  <span>
                    Waktu pemeriksaan:{' '}
                    {new Date(result.checkedAt).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              {typeof result.skorSinkronisasiVertikal === 'number' && (() => {
                const syncStatus = result.statusSinkronisasiVertikal || 'PERLU HARMONISASI';
                const syncClasses =
                  syncStatus === 'SINKRON PENUH'
                    ? isLight
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-100'
                    : syncStatus === 'RISIKO KONFLIK VERTIKAL'
                    ? isLight
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-100'
                    : isLight
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-amber-950/45 border-amber-500/40 text-amber-100';
                return (
                  <div className={`rounded-xl border px-4 py-3 flex flex-col justify-center ${syncClasses}`}>
                    <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide opacity-85">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Sinkronisasi Vertikal</span>
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl font-extrabold tabular-nums leading-none">
                        {result.skorSinkronisasiVertikal}%
                      </span>
                      <span className="text-[12.5px] font-bold uppercase leading-tight">
                        {syncStatus}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Interactive Vertical Hierarchy Chain */}
            {hierarchyStats.length > 0 && (
              <div className={`rounded-xl border px-4 py-3 space-y-2.5 ${subtleCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    <Layers className="w-4 h-4 text-emerald-500" />
                    <span>Rantai Hierarki Tata Urutan Perundang-undangan (klik untuk filter)</span>
                  </div>
                  {tierFilter !== 'Semua' && (
                    <button
                      type="button"
                      onClick={() => setTierFilter('Semua')}
                      className={`text-[13px] font-semibold underline cursor-pointer ${
                        isLight ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      Tampilkan Semua Jenjang
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {hierarchyStats.map((node, idx) => {
                    const isSelected = tierFilter === node.tier;
                    const tone =
                      node.conflicts > 0
                        ? isLight
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                        : node.updates > 0
                        ? isLight
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                        : node.total > 0
                        ? isLight
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                        : isLight
                        ? 'bg-white border-slate-200 text-slate-600'
                        : 'bg-slate-900 border-slate-800 text-slate-400';
                    return (
                      <React.Fragment key={node.tier}>
                        <button
                          type="button"
                          onClick={() =>
                            setTierFilter((prev) => (prev === node.tier ? 'Semua' : node.tier))
                          }
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[13px] transition-all cursor-pointer ${
                            isSelected ? 'ring-2 ring-emerald-500 font-bold' : 'font-medium'
                          } ${tone}`}
                        >
                          <span>{node.tier}</span>
                          <span className="tabular-nums opacity-85">({node.total})</span>
                        </button>
                        {idx < hierarchyStats.length - 1 && (
                          <ArrowRight
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isLight ? 'text-slate-400' : 'text-slate-600'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Missing Mandatory Central Regulations Alert */}
            {result.regulasiWajibHilang && result.regulasiWajibHilang.length > 0 && (
              <div
                className={`rounded-xl border px-4 py-3.5 space-y-2.5 ${
                  isLight
                    ? 'bg-amber-50/75 border-amber-300 text-amber-950'
                    : 'bg-amber-950/30 border-amber-500/40 text-amber-100'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {result.regulasiWajibHilang.length} Regulasi Sektoral Pusat Wajib Belum
                    Tercantum di Draf
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {result.regulasiWajibHilang.map((item, idx) => (
                    <div
                      key={`${item.regulasi}-${idx}`}
                      className={`rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed ${
                        isLight
                          ? 'bg-white border-amber-200 text-slate-800'
                          : 'bg-slate-950/70 border-amber-500/25 text-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold">{item.regulasi}</span>
                        <span
                          className={`text-[12px] font-semibold px-2 py-0.5 rounded border shrink-0 ${
                            isLight
                              ? 'bg-slate-100 border-slate-300 text-slate-700'
                              : 'bg-slate-800 border-slate-700 text-slate-200'
                          }`}
                        >
                          {item.tingkatHierarki}
                        </span>
                      </div>
                      <p className={`mt-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                        {item.alasanWajib}
                      </p>
                      {isSafeHttpUrl(item.tautanResmi) && (
                        <a
                          href={item.tautanResmi.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`mt-1 inline-flex items-center gap-1 font-medium underline underline-offset-2 ${
                            isLight ? 'text-emerald-700' : 'text-emerald-300'
                          }`}
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          Sumber Resmi
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className={`rounded-xl border px-3.5 py-3 ${subtleCard}`}>
                <div
                  className={`text-[13px] font-medium ${
                    isLight ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  Total Sitasi Diuji
                </div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">{counts.total}</div>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-3 ${
                  isLight
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200'
                }`}
              >
                <div className="text-[13px] font-medium">Berlaku</div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">{counts.berlaku}</div>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-3 ${
                  isLight
                    ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                    : 'bg-amber-950/35 border-amber-500/30 text-amber-200'
                }`}
              >
                <div className="text-[13px] font-medium">Diubah Sebagian</div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">{counts.diubah}</div>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-3 ${
                  isLight
                    ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                    : 'bg-rose-950/35 border-rose-500/30 text-rose-200'
                }`}
              >
                <div className="text-[13px] font-medium">Dicabut</div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">{counts.dicabut}</div>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-3 col-span-2 sm:col-span-1 ${
                  isLight
                    ? 'bg-sky-50/80 border-sky-200 text-sky-950'
                    : 'bg-sky-950/35 border-sky-500/30 text-sky-200'
                }`}
              >
                <div className="text-[13px] font-medium">Perlu Verifikasi</div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">
                  {counts.perluVerifikasi}
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {filterOptions.map((opt) => {
                  const active = statusFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setStatusFilter(opt.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-emerald-700 text-white border-emerald-800'
                            : theme === 'amber-crimson'
                            ? 'bg-amber-600 text-white border-amber-500'
                            : 'bg-emerald-600 text-white border-emerald-500'
                          : isLight
                          ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`text-[13px] tabular-nums ${
                          active ? 'text-white/90' : isLight ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      >
                        ({opt.count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72 shrink-0">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nomor atau substansi regulasi..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-sm outline-none transition-colors ${inputSurface}`}
                />
              </div>
            </div>

            {/* Responsive Matrix Table */}
            <div
              className={`rounded-xl border overflow-hidden ${
                isLight
                  ? 'border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'border-[#3B2836]'
                  : 'border-slate-700/80'
              }`}
            >
              <div className="legal-table-scroll-wrapper">
                <table className="w-full table-auto border-collapse text-[13px] leading-relaxed">
                  <thead>
                    <tr
                      className={
                        isLight
                          ? 'bg-slate-100 text-slate-900 border-b border-slate-300'
                          : theme === 'amber-crimson'
                          ? 'bg-[#1D1422] text-amber-100 border-b border-[#3B2836]'
                          : 'bg-slate-800/90 text-slate-100 border-b border-slate-700'
                      }
                    >
                      <th className="text-left font-semibold px-[10px] py-[8px] break-words whitespace-normal min-w-[200px]">
                        Sitasi dalam Draf
                      </th>
                      <th className="text-left font-semibold px-[10px] py-[8px] break-words whitespace-normal min-w-[140px]">
                        Status
                      </th>
                      <th className="text-left font-semibold px-[10px] py-[8px] break-words whitespace-normal min-w-[210px]">
                        Peraturan Sektoral Pusat Terbaru
                      </th>
                      <th className="text-left font-semibold px-[10px] py-[8px] break-words whitespace-normal min-w-[240px]">
                        Perbandingan &amp; Perubahan Inti
                      </th>
                      <th className="text-left font-semibold px-[10px] py-[8px] break-words whitespace-normal min-w-[240px]">
                        Rekomendasi Penyesuaian
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className={`px-4 py-8 text-center text-sm ${
                            isLight ? 'text-slate-600' : 'text-slate-300'
                          }`}
                        >
                          Tidak ada baris sitasi yang cocok dengan filter atau kata kunci pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row: CitationComparisonRow, idx: number) => (
                        <tr
                          key={`${row.sitasiDalamDraf}-${idx}`}
                          className={`align-top border-b last:border-b-0 transition-colors ${
                            isLight
                              ? idx % 2 === 0
                                ? 'bg-white border-slate-200 hover:bg-slate-50'
                                : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70'
                              : theme === 'amber-crimson'
                              ? idx % 2 === 0
                                ? 'bg-[#121622] border-[#2E2030] hover:bg-[#191525]'
                                : 'bg-[#0F131F] border-[#2E2030] hover:bg-[#191525]'
                              : idx % 2 === 0
                              ? 'bg-slate-900/70 border-slate-800 hover:bg-slate-800/50'
                              : 'bg-slate-950/50 border-slate-800 hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="px-[10px] py-[8px] break-words whitespace-normal">
                            <div
                              className={`font-semibold ${
                                isLight ? 'text-slate-900' : 'text-slate-100'
                              }`}
                            >
                              {row.sitasiDalamDraf}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {row.tingkatHierarki && (
                                <span
                                  className={`inline-block text-[12px] font-semibold px-2 py-0.5 rounded border ${
                                    isLight
                                      ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                                      : 'bg-indigo-950/60 border-indigo-500/35 text-indigo-200'
                                  }`}
                                >
                                  {row.tingkatHierarki}
                                </span>
                              )}
                              <span
                                className={`inline-block text-[12px] px-2 py-0.5 rounded border ${
                                  isLight
                                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                                    : 'bg-slate-800/80 border-slate-700 text-slate-300'
                                }`}
                              >
                                {row.lokasiDalamDraf}
                              </span>
                            </div>
                          </td>
                          <td className="px-[10px] py-[8px] break-words whitespace-normal">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold text-[13px] ${getStatusBadgeClasses(
                                row.statusKeberlakuan
                              )}`}
                            >
                              {renderStatusIcon(row.statusKeberlakuan)}
                              <span>{row.statusKeberlakuan}</span>
                            </span>
                            {row.kesesuaianVertikal && (() => {
                              const align: VerticalSyncAlignment = row.kesesuaianVertikal;
                              const alignClass =
                                align === 'Selaras'
                                  ? isLight
                                    ? 'text-emerald-800'
                                    : 'text-emerald-300'
                                  : align === 'Konflik Norma'
                                  ? isLight
                                    ? 'text-rose-800'
                                    : 'text-rose-300'
                                  : isLight
                                  ? 'text-amber-800'
                                  : 'text-amber-300';
                              return (
                                <div className={`mt-1.5 text-[12px] font-semibold ${alignClass}`}>
                                  Vertikal: {align}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="px-[10px] py-[8px] break-words whitespace-normal">
                            <div
                              className={`font-medium ${
                                isLight ? 'text-slate-900' : 'text-slate-100'
                              }`}
                            >
                              {row.regulasiPusatTerbaru}
                            </div>
                            {isSafeHttpUrl(row.tautanResmi) && (
                              <a
                                href={row.tautanResmi.trim()}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium underline underline-offset-2 ${
                                  isLight
                                    ? 'text-emerald-700 hover:text-emerald-900'
                                    : 'text-emerald-300 hover:text-emerald-200'
                                }`}
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                Sumber Resmi
                              </a>
                            )}
                          </td>
                          <td
                            className={`px-[10px] py-[8px] break-words whitespace-normal ${
                              isLight ? 'text-slate-800' : 'text-slate-200'
                            }`}
                          >
                            {row.ringkasanPerubahan}
                          </td>
                          <td
                            className={`px-[10px] py-[8px] break-words whitespace-normal ${
                              isLight ? 'text-slate-800' : 'text-slate-200'
                            }`}
                          >
                            {row.rekomendasiPenyesuaian}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grounded Web Sources */}
            {result.groundedSources.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div
                  className={`flex items-center gap-2 text-sm font-semibold ${
                    isLight ? 'text-slate-800' : 'text-slate-200'
                  }`}
                >
                  <Globe2 className="w-4 h-4 text-emerald-500" />
                  <span>Sumber Web Resmi yang Dirujuk</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {result.groundedSources
                    .filter((src) => isSafeHttpUrl(src.uri))
                    .slice(0, 9)
                    .map((src, idx) => (
                      <a
                        key={`${src.uri}-${idx}`}
                        href={src.uri.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`rounded-xl border px-3 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 text-slate-900'
                            : theme === 'amber-crimson'
                            ? 'bg-[#0B0F19] border-[#3B2836] hover:border-amber-500/50 text-slate-100'
                            : 'bg-slate-950/70 border-slate-800 hover:border-emerald-500/50 text-slate-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold line-clamp-2 break-words">
                            {src.title || src.domain || 'Rujukan Web'}
                          </div>
                          {src.domain && (
                            <div
                              className={`text-[13px] mt-0.5 truncate ${
                                isLight ? 'text-slate-600' : 'text-slate-400'
                              }`}
                            >
                              {src.domain}
                            </div>
                          )}
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-75" />
                      </a>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
