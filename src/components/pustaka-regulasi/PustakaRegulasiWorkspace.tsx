import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Library,
  Search,
  UploadCloud,
  ExternalLink,
  RefreshCw,
  Trash2,
  Eye,
  Send,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  LayoutGrid,
  Table as TableIcon,
  PenTool,
  FileSearch,
  MessageSquareText,
  ClipboardList,
  BookOpen,
  RotateCcw,
  Globe,
  X,
  FileText,
  ShieldCheck,
  Sparkles,
  Check,
  FolderOpen,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  PustakaBridgeTarget,
  PustakaCategory,
  PustakaRegulationItem,
  PustakaStatus,
} from '../../types';
import {
  BIDANG_HUKUM_OPTIONS,
  PUSTAKA_CATEGORY_OPTIONS,
  getCategoryLabel,
  loadPustakaCatalog,
  savePustakaCatalog,
  resetPustakaCatalogToDefault,
  searchAndFetchOfficialRegulation,
  checkRegulationUpdateStatus,
  extractInternalRegulationFile,
  buildRegulationDedupeKey,
  discoverRegulationsByDomain,
} from '../../services/pustakaRegulasiService';
import { getShortBidangLabel } from '../../data/bidangHukumOptions';

interface PustakaRegulasiWorkspaceProps {
  onSendAsReference: (target: PustakaBridgeTarget, regulation: PustakaRegulationItem) => void;
}

const SAMPLE_SEARCH_QUERIES = [
  'Permendagri 1 Tahun 2023',
  'Putusan MK terkait UU Kesehatan',
  'UU No. 1 Tahun 2022 HKPD',
  'PP No. 12 Tahun 2019 Pengelolaan Keuangan Daerah',
];

function getStatusBadgeClasses(status: PustakaStatus, isLight: boolean): string {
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
  return isLight
    ? 'bg-rose-50 text-rose-800 border-rose-300'
    : 'bg-rose-950/70 text-rose-300 border-rose-500/40';
}

function StatusIcon({ status }: { status: PustakaStatus }) {
  if (status === 'Berlaku') return <CheckCircle2 className="w-3 h-3 shrink-0" />;
  if (status === 'Diubah Sebagian') return <AlertTriangle className="w-3 h-3 shrink-0" />;
  return <XCircle className="w-3 h-3 shrink-0" />;
}

export const PustakaRegulasiWorkspace: React.FC<PustakaRegulasiWorkspaceProps> = ({
  onSendAsReference,
}) => {
  const { theme, isLight } = useAppTheme();
  const [catalog, setCatalog] = useState<PustakaRegulationItem[]>(() => loadPustakaCatalog());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBidangHukum, setSelectedBidangHukum] = useState<string>('');
  const [isDomainDropdownOpen, setIsDomainDropdownOpen] = useState(false);
  const [domainSearchQuery, setDomainSearchQuery] = useState('');
  const [isDiscoveringDomain, setIsDiscoveringDomain] = useState(false);

  const [localFilter, setLocalFilter] = useState('');
  const [activeCategory, setActiveCategory] = useState<'ALL' | PustakaCategory>('ALL');
  const [activeBidangFilter, setActiveBidangFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [isSearchingJdih, setIsSearchingJdih] = useState(false);
  const [isUploadingInternal, setIsUploadingInternal] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [openBridgeMenuId, setOpenBridgeMenuId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<PustakaRegulationItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const domainDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    savePustakaCatalog(catalog);
  }, [catalog]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Tutup dropdown aksi cepat & dropdown bidang hukum jika klik di luar
  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (openBridgeMenuId) setOpenBridgeMenuId(null);
      if (
        isDomainDropdownOpen &&
        domainDropdownRef.current &&
        !domainDropdownRef.current.contains(e.target as Node)
      ) {
        setIsDomainDropdownOpen(false);
      }
    };
    window.addEventListener('click', handleDocClick);
    return () => window.removeEventListener('click', handleDocClick);
  }, [openBridgeMenuId, isDomainDropdownOpen]);

  const filteredDomainOptions = useMemo(() => {
    const q = domainSearchQuery.trim().toLowerCase();
    if (!q) return BIDANG_HUKUM_OPTIONS;
    return BIDANG_HUKUM_OPTIONS.filter((opt) => opt.toLowerCase().includes(q));
  }, [domainSearchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: catalog.length };
    for (const opt of PUSTAKA_CATEGORY_OPTIONS) {
      if (opt.id !== 'ALL') {
        counts[opt.id] = catalog.filter((item) => item.category === opt.id).length;
      }
    }
    return counts;
  }, [catalog]);

  const bidangCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of catalog) {
      if (item.bidangHukum) {
        map.set(item.bidangHukum, (map.get(item.bidangHukum) || 0) + 1);
      }
    }
    return map;
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const q = localFilter.trim().toLowerCase();
    return catalog.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
      if (activeBidangFilter !== 'ALL' && item.bidangHukum !== activeBidangFilter) return false;
      if (!q) return true;
      const haystack = [
        item.jenisNomorTahun,
        item.judulLengkap,
        item.ringkasanMateri,
        item.catatanStatus || '',
        item.bidangHukum || '',
        item.sumberPortal,
        ...(item.pasalKunci || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [catalog, activeCategory, activeBidangFilter, localFilter]);

  const handleSearchAndAdd = async (overrideQuery?: string) => {
    const q = (overrideQuery !== undefined ? overrideQuery : searchQuery).trim();
    if (!q || isSearchingJdih || isDiscoveringDomain) return;

    if (overrideQuery !== undefined) {
      setSearchQuery(overrideQuery);
    }

    setIsSearchingJdih(true);
    try {
      const result = await searchAndFetchOfficialRegulation(q);
      const fetched = result.regulation;
      const fetchedKey = buildRegulationDedupeKey(fetched.jenisNomorTahun);
      const alreadyExists = catalog.some(
        (item) => buildRegulationDedupeKey(item.jenisNomorTahun) === fetchedKey
      );
      if (alreadyExists) {
        setToast({
          type: 'warning',
          message: `"${fetched.jenisNomorTahun}" sudah tersedia di database Pustaka Regulasi.`,
        });
      } else {
        setCatalog((prev) => [fetched, ...prev]);
        setActiveCategory('ALL');
        setActiveBidangFilter('ALL');
        setLocalFilter('');
        setSearchQuery('');
        setToast({
          type: result.groundingMode === 'quota-fallback' ? 'warning' : 'success',
          message:
            result.groundingMode === 'quota-fallback'
              ? `"${fetched.jenisNomorTahun}" ditambahkan (mode fallback tanpa web search langsung). Periksa tautan resmi bila perlu.`
              : `"${fetched.jenisNomorTahun}" berhasil diverifikasi dari portal resmi dan disimpan ke database.`,
        });
      }
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal menarik regulasi dari portal resmi JDIH.',
      });
    } finally {
      setIsSearchingJdih(false);
    }
  };

  const handleAutoDiscoverByDomain = async () => {
    if (!selectedBidangHukum) {
      setIsDomainDropdownOpen(true);
      setToast({
        type: 'warning',
        message: 'Pilih salah satu dari 30 Bidang Hukum pada dropdown terlebih dahulu.',
      });
      return;
    }
    if (isDiscoveringDomain || isSearchingJdih) return;

    setIsDiscoveringDomain(true);
    try {
      const existingNames = catalog.map((item) => item.jenisNomorTahun);
      const result = await discoverRegulationsByDomain(selectedBidangHukum, existingNames);

      const existingKeys = new Set(
        catalog.map((item) => buildRegulationDedupeKey(item.jenisNomorTahun))
      );

      const uniqueNewItems: PustakaRegulationItem[] = [];
      let skippedDuplicates = 0;

      for (const reg of result.regulations) {
        const key = buildRegulationDedupeKey(reg.jenisNomorTahun);
        if (existingKeys.has(key)) {
          skippedDuplicates += 1;
          continue;
        }
        existingKeys.add(key);
        uniqueNewItems.push({
          ...reg,
          bidangHukum: selectedBidangHukum,
        });
      }

      if (uniqueNewItems.length > 0) {
        setCatalog((prev) => [...uniqueNewItems, ...prev]);
        setActiveCategory('ALL');
        setActiveBidangFilter(selectedBidangHukum);
        setLocalFilter('');
      }

      const shortDomain = getShortBidangLabel(selectedBidangHukum);
      if (uniqueNewItems.length === 0) {
        setToast({
          type: 'warning',
          message: `Seluruh regulasi yang ditemukan di bidang ${shortDomain} sudah ada di database lokal Anda.`,
        });
      } else {
        setToast({
          type: result.groundingMode === 'quota-fallback' ? 'warning' : 'success',
          message:
            skippedDuplicates > 0
              ? `Berhasil menambahkan ${uniqueNewItems.length} regulasi utama di bidang ${shortDomain} ke database (${skippedDuplicates} duplikat dilewati).`
              : `Berhasil menambahkan ${uniqueNewItems.length} regulasi utama di bidang ${shortDomain} ke database.`,
        });
      }
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal mengkurasi regulasi otomatis untuk bidang hukum terpilih.',
      });
    } finally {
      setIsDiscoveringDomain(false);
    }
  };

  const handleUploadInternalFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx') && !lower.endsWith('.txt')) {
      setToast({
        type: 'error',
        message: `Format "${file.name}" tidak didukung. Gunakan file PDF, DOCX, atau TXT.`,
      });
      return;
    }

    setIsUploadingInternal(true);
    try {
      const extracted = await extractInternalRegulationFile(file);
      setCatalog((prev) => [extracted, ...prev]);
      setActiveCategory('ALL');
      setLocalFilter('');
      setToast({
        type: 'success',
        message: `Regulasi internal "${extracted.jenisNomorTahun}" berhasil diekstrak dan ditambahkan ke katalog.`,
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal memproses dokumen regulasi internal.',
      });
    } finally {
      setIsUploadingInternal(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCheckStatus = async (item: PustakaRegulationItem) => {
    if (checkingId) return;
    setCheckingId(item.id);
    try {
      const result = await checkRegulationUpdateStatus(item);
      setCatalog((prev) =>
        prev.map((curr) =>
          curr.id === item.id
            ? {
                ...curr,
                status: result.status,
                catatanStatus: result.catatanStatus || curr.catatanStatus,
                sumberPortal: result.sumberPortal || curr.sumberPortal,
                tautanResmi: result.tautanResmi || curr.tautanResmi,
                lastVerifiedAt: result.checkedAt,
                groundingMode: result.groundingMode,
                groundingNotice: result.groundingNotice,
                groundedSources:
                  result.groundedSources && result.groundedSources.length > 0
                    ? result.groundedSources
                    : curr.groundedSources,
              }
            : curr
        )
      );
      setToast({
        type: result.groundingMode === 'quota-fallback' ? 'warning' : 'success',
        message: `Status "${item.jenisNomorTahun}": ${result.status}. ${result.catatanStatus}`,
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        message: err?.message || 'Gagal memeriksa pembaruan status peraturan.',
      });
    } finally {
      setCheckingId(null);
    }
  };

  const handleDeleteItem = (item: PustakaRegulationItem) => {
    setCatalog((prev) => prev.filter((x) => x.id !== item.id));
    if (detailItem?.id === item.id) {
      setDetailItem(null);
    }
    setToast({
      type: 'success',
      message: `"${item.jenisNomorTahun}" dihapus dari database lokal.`,
    });
  };

  const handleResetDefaults = () => {
    const restored = resetPustakaCatalogToDefault();
    setCatalog(restored);
    setActiveCategory('ALL');
    setActiveBidangFilter('ALL');
    setLocalFilter('');
    setToast({
      type: 'success',
      message: 'Katalog berhasil direset ke 15 Regulasi Inti Standar.',
    });
  };

  const cardSurface = isLight
    ? 'bg-white border-slate-300 shadow-sm'
    : theme === 'amber-crimson'
    ? 'bg-[#121622] border-[#3B2836]'
    : 'bg-slate-900/90 border-slate-800';

  const subtleSurface = isLight
    ? 'bg-slate-50 border-slate-200'
    : theme === 'amber-crimson'
    ? 'bg-[#17121E] border-[#3B2836]'
    : 'bg-slate-950/60 border-slate-800';

  const accentBtn = isLight
    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
    : theme === 'amber-crimson'
    ? 'bg-rose-700 hover:bg-rose-600 text-amber-100'
    : 'bg-emerald-600 hover:bg-emerald-500 text-white';

  const bridgeTargets: Array<{
    id: PustakaBridgeTarget;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'drafting',
      label: 'Perancang Regulasi (Drafting)',
      desc: 'Pasang sebagai Standar Yuridis Override',
      icon: PenTool,
    },
    {
      id: 'analyzer',
      label: 'Legislative Draft Analyzer',
      desc: 'Tambahkan sebagai Bahan Rujukan / Batu Uji',
      icon: FileSearch,
    },
    {
      id: 'legal-opinion',
      label: 'Legal Opinion',
      desc: 'Lampirkan di chat Konsultasi Yuridis',
      icon: MessageSquareText,
    },
    {
      id: 'telaahan-staf',
      label: 'Telaahan Staf',
      desc: 'Lampirkan sebagai bahan telaahan staf',
      icon: ClipboardList,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Smart Search & Upload Bar */}
      <section className={`rounded-2xl border p-5 shadow-lg transition-colors ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-inherit">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-950/70 border-rose-500/40 text-amber-300'
                  : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
              }`}
            >
              <Library className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2
                  className={`text-base font-bold tracking-tight ${
                    isLight ? 'text-slate-900' : 'text-slate-50'
                  }`}
                >
                  Pustaka Regulasi &amp; Yurisprudensi Terkurasi
                </h2>
                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  · {catalog.length} item tersimpan lokal
                </span>
              </div>
              <p
                className={`text-xs mt-0.5 leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                Cari otomatis dari portal resmi (<strong>JDIH BPK</strong>, <strong>JDIHN</strong>,{' '}
                <strong>MKRI</strong>, <strong>Mahkamah Agung</strong>,{' '}
                <strong>JDIH Kementerian</strong>) atau unggah Perda/Perbup internal untuk dijadikan
                Batu Uji 1-klik.
              </p>
            </div>
          </div>

          {/* Upload Regulasi Internal Button */}
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadInternalFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingInternal}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  : theme === 'amber-crimson'
                  ? 'bg-[#1B1424] hover:bg-rose-950/60 border-[#4A2536] text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
              }`}
            >
              {isUploadingInternal ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mengekstrak Dokumen...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>+ Unggah Regulasi Internal (PDF/DOCX)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Smart JDIH Search & Batch Domain Auto-Populate Action Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearchAndAdd();
          }}
          className="mt-4 space-y-3"
        >
          <div className="flex flex-wrap xl:flex-nowrap items-stretch gap-2.5">
            {/* 1. Input Teks Pencarian Spesifik + Tombol Cari & Tambahkan */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2 flex-1 min-w-[260px]">
              <div className="relative flex-1">
                <Search
                  className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isLight ? 'text-slate-400' : 'text-slate-500'
                  }`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nomor/judul regulasi (misal: Permendagri 1 Tahun 2023)..."
                  disabled={isSearchingJdih || isDiscoveringDomain}
                  className={`w-full h-full pl-10 pr-4 py-2.5 rounded-xl border text-xs outline-none transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white'
                      : theme === 'amber-crimson'
                      ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 placeholder:text-slate-500 focus:border-rose-500'
                      : 'bg-slate-950/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={!searchQuery.trim() || isSearchingJdih || isDiscoveringDomain}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 ${accentBtn}`}
              >
                {isSearchingJdih ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menelusuri JDIH...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    <span>Cari &amp; Tambahkan Otomatis ke Database</span>
                  </>
                )}
              </button>
            </div>

            {/* 2. Searchable Dropdown List "Pilih Bidang Hukum" (30 Bidang) + 3. Tombol "Tambahkan Otomatis ke Database" */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2 flex-1 min-w-[260px]">
              <div
                ref={domainDropdownRef}
                className="relative flex-1 min-w-[220px]"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={isDiscoveringDomain || isSearchingJdih}
                  onClick={() => setIsDomainDropdownOpen((prev) => !prev)}
                  className={`w-full h-full px-3 py-2.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900 hover:bg-white focus:border-emerald-600'
                      : theme === 'amber-crimson'
                      ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 hover:border-rose-500/70'
                      : 'bg-slate-950/90 border-slate-700 text-slate-100 hover:border-emerald-500/70'
                  }`}
                >
                  <span className="truncate">
                    {selectedBidangHukum ? (
                      <span className="font-semibold">
                        {getShortBidangLabel(selectedBidangHukum)}
                      </span>
                    ) : (
                      <span className={isLight ? 'text-slate-400' : 'text-slate-500'}>
                        Pilih Bidang Hukum (30 Bidang)...
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 opacity-70 transition-transform ${
                      isDomainDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isDomainDropdownOpen && (
                  <div
                    className={`absolute left-0 right-0 top-full mt-1.5 rounded-xl border shadow-2xl z-40 overflow-hidden ${
                      isLight
                        ? 'bg-white border-slate-300'
                        : theme === 'amber-crimson'
                        ? 'bg-[#17121E] border-[#4A2536]'
                        : 'bg-slate-900 border-slate-700'
                    }`}
                  >
                    <div className="p-2 border-b border-inherit">
                      <div className="relative">
                        <Search
                          className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                            isLight ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        />
                        <input
                          type="text"
                          value={domainSearchQuery}
                          onChange={(e) => setDomainSearchQuery(e.target.value)}
                          placeholder="Cari bidang hukum (misal: Kesehatan, Pengadaan, Pajak)..."
                          autoFocus
                          className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none ${
                            isLight
                              ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-600'
                              : theme === 'amber-crimson'
                              ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 focus:border-rose-500'
                              : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-emerald-500'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1 space-y-0.5">
                      {filteredDomainOptions.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-slate-500">
                          Bidang hukum tidak ditemukan.
                        </div>
                      ) : (
                        filteredDomainOptions.map((option) => {
                          const isSelected = selectedBidangHukum === option;
                          const shortName = getShortBidangLabel(option);
                          const parenIdx = option.indexOf(' (');
                          const scopeDesc = parenIdx > 0 ? option.slice(parenIdx + 1) : '';
                          return (
                            <button
                              key={option}
                              type="button"
                              onClick={() => {
                                setSelectedBidangHukum(option);
                                setIsDomainDropdownOpen(false);
                                setDomainSearchQuery('');
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                                isSelected
                                  ? isLight
                                    ? 'bg-emerald-50 text-emerald-900'
                                    : theme === 'amber-crimson'
                                    ? 'bg-rose-950/60 text-amber-200'
                                    : 'bg-emerald-950/70 text-emerald-200'
                                  : isLight
                                  ? 'hover:bg-slate-100 text-slate-800'
                                  : 'hover:bg-slate-800 text-slate-200'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold leading-snug">{shortName}</div>
                                {scopeDesc && (
                                  <div
                                    className={`text-[10px] leading-snug ${
                                      isLight ? 'text-slate-500' : 'text-slate-400'
                                    }`}
                                  >
                                    {scopeDesc}
                                  </div>
                                )}
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleAutoDiscoverByDomain}
                disabled={isDiscoveringDomain || isSearchingJdih}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 ${
                  isLight
                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                    : theme === 'amber-crimson'
                    ? 'bg-amber-600 hover:bg-amber-500 text-slate-950'
                    : 'bg-cyan-600 hover:bg-cyan-500 text-slate-950'
                }`}
              >
                {isDiscoveringDomain ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengkurasi 5–7 Regulasi...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Tambahkan Otomatis ke Database</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Progress Bar Khusus Batch Discovery Bidang Hukum */}
          {isDiscoveringDomain && selectedBidangHukum && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-950/50 border-rose-500/40 text-amber-200'
                  : 'bg-cyan-950/50 border-cyan-500/40 text-cyan-200'
              }`}
            >
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                Menelusuri &amp; mengkurasi regulasi terbaru di bidang{' '}
                <strong>{getShortBidangLabel(selectedBidangHukum)}</strong> dari JDIH BPK /
                JDIHN...
              </span>
            </div>
          )}

          {/* Contoh Pencarian Cepat + Portal Terhubung */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>Contoh kueri:</span>
              {SAMPLE_SEARCH_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSearchingJdih || isDiscoveringDomain}
                  onClick={() => handleSearchAndAdd(q)}
                  className={`underline underline-offset-2 cursor-pointer transition-colors disabled:opacity-50 ${
                    isLight
                      ? 'text-emerald-700 hover:text-emerald-900'
                      : theme === 'amber-crimson'
                      ? 'text-amber-300 hover:text-amber-200'
                      : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
            <span className={isLight ? 'text-slate-500' : 'text-slate-500'}>
              Grounded: peraturan.bpk.go.id · jdihn.go.id · jdih.mkri.id · jdih.kemendagri.go.id
            </span>
          </div>
        </form>

        {/* Inline Toast Banner */}
        {toast && (
          <div
            className={`mt-3 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              toast.type === 'success'
                ? isLight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : toast.type === 'warning'
                ? isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                : isLight
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Category Filter Tabs, Local Filter & View Switcher */}
      <section className={`rounded-2xl border p-3.5 transition-colors ${cardSurface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {PUSTAKA_CATEGORY_OPTIONS.map((cat) => {
              const active = activeCategory === cat.id;
              const count = categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-700 text-amber-100 border-rose-600'
                        : 'bg-emerald-600 text-white border-emerald-500'
                      : isLight
                      ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      : theme === 'amber-crimson'
                      ? 'bg-[#17121E] text-slate-300 border-[#3B2836] hover:text-white'
                      : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] tabular-nums opacity-80 ${
                      active ? 'text-white/90' : ''
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Local Filter + Bidang Hukum Filter + View Toggle + Reset */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={activeBidangFilter}
              onChange={(e) => setActiveBidangFilter(e.target.value)}
              aria-label="Filter berdasarkan Bidang Hukum"
              className={`max-w-[230px] px-2.5 py-1.5 rounded-lg border text-xs outline-none cursor-pointer ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-600'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 focus:border-rose-500'
                  : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-emerald-500'
              }`}
            >
              <option value="ALL">Semua Bidang Hukum (30 Bidang)</option>
              {BIDANG_HUKUM_OPTIONS.map((opt) => {
                const count = bidangCounts.get(opt) || 0;
                return (
                  <option key={opt} value={opt}>
                    {getShortBidangLabel(opt)} {count > 0 ? `(${count})` : ''}
                  </option>
                );
              })}
            </select>

            <div className="relative flex-1 sm:w-48">
              <Search
                className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                  isLight ? 'text-slate-400' : 'text-slate-500'
                }`}
              />
              <input
                type="text"
                value={localFilter}
                onChange={(e) => setLocalFilter(e.target.value)}
                placeholder="Saring katalog tersimpan..."
                className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600'
                    : theme === 'amber-crimson'
                    ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 placeholder:text-slate-500 focus:border-rose-500'
                    : 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500'
                }`}
              />
            </div>

            <div
              className={`inline-flex rounded-lg border p-0.5 ${
                isLight
                  ? 'bg-slate-100 border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0B0F19] border-[#3B2836]'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'bg-slate-800 text-white'
                    : isLight
                    ? 'text-slate-600'
                    : 'text-slate-400'
                }`}
                title="Tampilan Kartu"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kartu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'table'
                    ? isLight
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'bg-slate-800 text-white'
                    : isLight
                    ? 'text-slate-600'
                    : 'text-slate-400'
                }`}
                title="Tampilan Tabel"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tabel</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetDefaults}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-600'
                  : theme === 'amber-crimson'
                  ? 'bg-[#17121E] hover:bg-rose-950/40 border-[#3B2836] text-slate-400 hover:text-slate-200'
                  : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Reset katalog ke 15 Regulasi Inti Standar"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset ke Regulasi Standar</span>
            </button>
          </div>
        </div>
      </section>

      {/* Catalog Display: Grid Kartu OR Tabel */}
      {filteredItems.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center space-y-2 ${cardSurface}`}>
          <BookOpen
            className={`w-8 h-8 mx-auto ${isLight ? 'text-slate-400' : 'text-slate-600'}`}
          />
          <p className={`text-sm font-bold ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
            Tidak ada regulasi yang cocok pada filter ini
          </p>
          <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Gunakan bilah pencarian JDIH di atas untuk menarik regulasi resmi otomatis, atau ubah
            filter kategori.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const isChecking = checkingId === item.id;
            const isMenuOpen = openBridgeMenuId === item.id;

            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-colors relative ${cardSurface}`}
              >
                <div className="space-y-2.5">
                  {/* Row 1: Category + Jenis/Nomor + Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap text-[11px]">
                        <span
                          className={`font-semibold uppercase tracking-wide ${
                            isLight
                              ? 'text-emerald-700'
                              : theme === 'amber-crimson'
                              ? 'text-amber-300'
                              : 'text-cyan-400'
                          }`}
                        >
                          {getCategoryLabel(item.category)}
                        </span>
                        {item.bidangHukum && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-700'
                                : theme === 'amber-crimson'
                                ? 'bg-[#17121E] border-[#3B2836] text-amber-200/90'
                                : 'bg-slate-800/80 border-slate-700 text-slate-300'
                            }`}
                            title={item.bidangHukum}
                          >
                            <FolderOpen className="w-2.5 h-2.5 shrink-0 opacity-75" />
                            <span>{getShortBidangLabel(item.bidangHukum)}</span>
                          </span>
                        )}
                        {item.sourceType === 'upload-internal' && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-700'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            Internal Upload
                          </span>
                        )}
                      </div>
                      <h3
                        className={`text-sm font-bold leading-snug ${
                          isLight ? 'text-slate-900' : 'text-slate-50'
                        }`}
                      >
                        {item.jenisNomorTahun}
                      </h3>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold shrink-0 ${getStatusBadgeClasses(
                        item.status,
                        isLight
                      )}`}
                    >
                      <StatusIcon status={item.status} />
                      <span>{item.status}</span>
                    </span>
                  </div>

                  {/* Row 2: Judul Lengkap */}
                  <p
                    className={`text-xs font-semibold leading-relaxed ${
                      isLight ? 'text-slate-800' : 'text-slate-200'
                    }`}
                  >
                    {item.judulLengkap}
                  </p>

                  {item.catatanStatus && (
                    <p
                      className={`text-[11px] leading-relaxed px-2.5 py-1.5 rounded-lg border ${subtleSurface} ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      <strong>Catatan Status:</strong> {item.catatanStatus}
                    </p>
                  )}

                  {/* Row 3: Ringkasan Materi Muatan */}
                  <p
                    className={`text-xs leading-relaxed line-clamp-3 ${
                      isLight ? 'text-slate-600' : 'text-slate-300'
                    }`}
                  >
                    {item.ringkasanMateri}
                  </p>

                  {/* Row 4: Pasal Kunci Preview */}
                  {item.pasalKunci && item.pasalKunci.length > 0 && (
                    <div
                      className={`rounded-xl border p-2.5 space-y-1 ${subtleSurface}`}
                    >
                      <p
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isLight ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      >
                        Pasal Kunci / Kaidah Utama
                      </p>
                      <ul
                        className={`space-y-1 text-[11px] leading-snug ${
                          isLight ? 'text-slate-700' : 'text-slate-300'
                        }`}
                      >
                        {item.pasalKunci.slice(0, 2).map((pasal, idx) => (
                          <li key={idx} className="line-clamp-2">
                            • {pasal}
                          </li>
                        ))}
                        {item.pasalKunci.length > 2 && (
                          <li className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                            +{item.pasalKunci.length - 2} pasal kunci lainnya (klik Detail)
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  {/* Row 5: Sumber Portal & Tautan Resmi */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ShieldCheck
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isLight ? 'text-emerald-700' : 'text-emerald-400'
                        }`}
                      />
                      <span
                        className={`truncate font-medium ${
                          isLight ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {item.sumberPortal}
                      </span>
                    </div>

                    {item.tautanResmi && (
                      <a
                        href={item.tautanResmi}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 font-semibold hover:underline shrink-0 ${
                          isLight
                            ? 'text-emerald-700'
                            : theme === 'amber-crimson'
                            ? 'text-amber-300'
                            : 'text-cyan-400'
                        }`}
                      >
                        <span>Buka Naskah Asli</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-inherit flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCheckStatus(item)}
                      disabled={isChecking}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                        isLight
                          ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                          : theme === 'amber-crimson'
                          ? 'bg-[#17121E] hover:bg-rose-950/40 border-[#3B2836] text-slate-200'
                          : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                      title="Periksa status pencabutan/perubahan terbaru via Google Search Grounding"
                    >
                      <RefreshCw className={`w-3 h-3 ${isChecking ? 'animate-spin' : ''}`} />
                      <span>{isChecking ? 'Memeriksa...' : 'Cek Pembaruan'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                          : theme === 'amber-crimson'
                          ? 'bg-[#17121E] hover:bg-rose-950/40 border-[#3B2836] text-slate-200'
                          : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      <span>Detail</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item)}
                      className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-white hover:bg-rose-50 border-slate-200 text-slate-400 hover:text-rose-700'
                          : 'bg-slate-950 hover:bg-rose-950/50 border-slate-800 text-slate-500 hover:text-rose-300'
                      }`}
                      title="Hapus dari katalog"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Primary 1-Click Integration Dropdown: Gunakan di Analisis / Drafting */}
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setOpenBridgeMenuId(isMenuOpen ? null : item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors shadow-xs ${accentBtn}`}
                    >
                      <Send className="w-3 h-3" />
                      <span>Gunakan di Analisis / Drafting</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>

                    {isMenuOpen && (
                      <div
                        className={`absolute right-0 bottom-full mb-1.5 w-72 rounded-xl border shadow-2xl p-1.5 z-30 ${
                          isLight
                            ? 'bg-white border-slate-300'
                            : theme === 'amber-crimson'
                            ? 'bg-[#17121E] border-[#4A2536]'
                            : 'bg-slate-900 border-slate-700'
                        }`}
                      >
                        <p
                          className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                            isLight ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          Kirim sebagai Batu Uji ke Modul:
                        </p>
                        {bridgeTargets.map((target) => {
                          const Icon = target.icon;
                          return (
                            <button
                              key={target.id}
                              type="button"
                              onClick={() => {
                                setOpenBridgeMenuId(null);
                                onSendAsReference(target.id, item);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                                isLight
                                  ? 'hover:bg-emerald-50 text-slate-800'
                                  : theme === 'amber-crimson'
                                  ? 'hover:bg-rose-950/50 text-slate-100'
                                  : 'hover:bg-slate-800 text-slate-100'
                              }`}
                            >
                              <Icon
                                className={`w-4 h-4 mt-0.5 shrink-0 ${
                                  isLight
                                    ? 'text-emerald-700'
                                    : theme === 'amber-crimson'
                                    ? 'text-amber-300'
                                    : 'text-emerald-400'
                                }`}
                              />
                              <div>
                                <div className="text-xs font-bold">{target.label}</div>
                                <div
                                  className={`text-[10px] ${
                                    isLight ? 'text-slate-500' : 'text-slate-400'
                                  }`}
                                >
                                  {target.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                    isLight
                      ? 'bg-slate-100 border-slate-300 text-slate-700'
                      : theme === 'amber-crimson'
                      ? 'bg-[#17121E] border-[#3B2836] text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <th className="py-3 px-4">Regulasi / Putusan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Ringkasan Materi</th>
                  <th className="py-3 px-4">Portal</th>
                  <th className="py-3 px-4 text-right">Aksi Batu Uji</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit">
                {filteredItems.map((item) => {
                  const isChecking = checkingId === item.id;
                  const isMenuOpen = openBridgeMenuId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={
                        isLight
                          ? 'hover:bg-slate-50/90'
                          : theme === 'amber-crimson'
                          ? 'hover:bg-[#17121E]/70'
                          : 'hover:bg-slate-900/60'
                      }
                    >
                      <td className="py-3 px-4 align-top max-w-xs">
                        <div
                          className={`font-bold ${
                            isLight ? 'text-slate-900' : 'text-slate-100'
                          }`}
                        >
                          {item.jenisNomorTahun}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 line-clamp-2 ${
                            isLight ? 'text-slate-600' : 'text-slate-400'
                          }`}
                        >
                          {item.judulLengkap}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold block ${
                            isLight ? 'text-emerald-700' : 'text-cyan-400'
                          }`}
                        >
                          {getCategoryLabel(item.category)}
                        </span>
                        {item.bidangHukum && (
                          <span
                            className={`text-[10px] block mt-0.5 ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}
                          >
                            {getShortBidangLabel(item.bidangHukum)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getStatusBadgeClasses(
                            item.status,
                            isLight
                          )}`}
                        >
                          <StatusIcon status={item.status} />
                          <span>{item.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top max-w-sm">
                        <p
                          className={`text-[11px] line-clamp-2 ${
                            isLight ? 'text-slate-600' : 'text-slate-300'
                          }`}
                        >
                          {item.ringkasanMateri}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        {item.tautanResmi ? (
                          <a
                            href={item.tautanResmi}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 font-semibold hover:underline ${
                              isLight ? 'text-emerald-700' : 'text-cyan-400'
                            }`}
                          >
                            <span>Portal JDIH</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-500">Internal</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCheckStatus(item)}
                            disabled={isChecking}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              isLight
                                ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                            title="Cek Pembaruan Status"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              isLight
                                ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                            title="Lihat Detail"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setOpenBridgeMenuId(isMenuOpen ? null : item.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${accentBtn}`}
                            >
                              <span>Gunakan</span>
                              <ChevronDown className="w-3 h-3" />
                            </button>
                            {isMenuOpen && (
                              <div
                                className={`absolute right-0 top-full mt-1 w-64 rounded-xl border shadow-2xl p-1.5 z-30 text-left ${
                                  isLight
                                    ? 'bg-white border-slate-300'
                                    : theme === 'amber-crimson'
                                    ? 'bg-[#17121E] border-[#4A2536]'
                                    : 'bg-slate-900 border-slate-700'
                                }`}
                              >
                                {bridgeTargets.map((target) => {
                                  const Icon = target.icon;
                                  return (
                                    <button
                                      key={target.id}
                                      type="button"
                                      onClick={() => {
                                        setOpenBridgeMenuId(null);
                                        onSendAsReference(target.id, item);
                                      }}
                                      className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                                        isLight
                                          ? 'hover:bg-emerald-50 text-slate-800'
                                          : 'hover:bg-slate-800 text-slate-100'
                                      }`}
                                    >
                                      <Icon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      <span>{target.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[88vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${cardSurface}`}
          >
            <div className="px-5 py-4 border-b border-inherit flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      isLight ? 'text-emerald-700' : 'text-cyan-400'
                    }`}
                  >
                    {getCategoryLabel(detailItem.category)}
                  </span>
                  {detailItem.bidangHukum && (
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                        isLight
                          ? 'bg-slate-100 border-slate-300 text-slate-700'
                          : theme === 'amber-crimson'
                          ? 'bg-[#17121E] border-[#3B2836] text-amber-200'
                          : 'bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      {getShortBidangLabel(detailItem.bidangHukum)}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getStatusBadgeClasses(
                      detailItem.status,
                      isLight
                    )}`}
                  >
                    <StatusIcon status={detailItem.status} />
                    <span>{detailItem.status}</span>
                  </span>
                </div>
                <h3
                  className={`text-base font-bold ${
                    isLight ? 'text-slate-900' : 'text-slate-50'
                  }`}
                >
                  {detailItem.jenisNomorTahun}
                </h3>
                <p
                  className={`text-xs font-medium ${
                    isLight ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  {detailItem.judulLengkap}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {detailItem.catatanStatus && (
                <div className={`p-3 rounded-xl border ${subtleSurface}`}>
                  <strong className="block mb-1">Status Keberlakuan &amp; Riwayat:</strong>
                  <p className={isLight ? 'text-slate-700' : 'text-slate-300'}>
                    {detailItem.catatanStatus}
                  </p>
                </div>
              )}

              <div>
                <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5 opacity-80">
                  Ringkasan Pokok Materi Muatan
                </h4>
                <p
                  className={`leading-relaxed text-justify ${
                    isLight ? 'text-slate-700' : 'text-slate-200'
                  }`}
                >
                  {detailItem.ringkasanMateri}
                </p>
              </div>

              {detailItem.pasalKunci && detailItem.pasalKunci.length > 0 && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5 opacity-80">
                    Pasal-Pasal Kunci &amp; Kaidah Hukum
                  </h4>
                  <ul className="space-y-1.5">
                    {detailItem.pasalKunci.map((p, i) => (
                      <li
                        key={i}
                        className={`p-2.5 rounded-lg border leading-relaxed ${subtleSurface} ${
                          isLight ? 'text-slate-800' : 'text-slate-200'
                        }`}
                      >
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailItem.fullText && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5 opacity-80 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Cuplikan Teks Dokumen Internal</span>
                  </h4>
                  <pre
                    className={`p-3 rounded-xl border text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto font-sans ${subtleSurface} ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    {detailItem.fullText.slice(0, 6000)}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-inherit">
                <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                  Sumber: <strong>{detailItem.sumberPortal}</strong>
                </span>
                {detailItem.tautanResmi && (
                  <a
                    href={detailItem.tautanResmi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 font-bold hover:underline ${
                      isLight ? 'text-emerald-700' : 'text-cyan-400'
                    }`}
                  >
                    <span>Buka Naskah Asli di Portal Resmi</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Footer 1-Klik Batu Uji */}
            <div className={`px-5 py-3.5 border-t border-inherit space-y-2 ${subtleSurface}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                Gunakan langsung sebagai Batu Uji di:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {bridgeTargets.map((target) => {
                  const Icon = target.icon;
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => {
                        const targetItem = detailItem;
                        setDetailItem(null);
                        onSendAsReference(target.id, targetItem);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${accentBtn}`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{target.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
