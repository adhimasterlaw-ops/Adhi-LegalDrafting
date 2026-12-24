import {
  PustakaCategory,
  PustakaRegulationItem,
  PustakaStatus,
  GroundedSourceItem,
} from '../types';
import { DEFAULT_PUSTAKA_REGULASI } from '../data/defaultPustakaRegulasi';
import { BIDANG_HUKUM_OPTIONS } from '../data/bidangHukumOptions';

export const PUSTAKA_STORAGE_KEY = 'adhi_pustaka_regulasi_v2';
const LEGACY_PUSTAKA_STORAGE_KEY = 'adhi_pustaka_regulasi_v1';

export { BIDANG_HUKUM_OPTIONS };

export const PUSTAKA_CATEGORY_OPTIONS: Array<{
  id: 'ALL' | PustakaCategory;
  label: string;
  shortLabel: string;
}> = [
  { id: 'ALL', label: 'Semua', shortLabel: 'Semua' },
  { id: 'UUD_UU_PERPPU', label: 'UUD / UU / Perppu', shortLabel: 'UUD/UU' },
  { id: 'PP_PERPRES', label: 'PP / Perpres', shortLabel: 'PP/Perpres' },
  { id: 'PERMEN_LEMBAGA', label: 'Permen / Lembaga', shortLabel: 'Permen' },
  { id: 'PERDA_PERKADA', label: 'Perda / Perkada', shortLabel: 'Perda/Perkada' },
  { id: 'PUTUSAN_MA_MK', label: 'Putusan MA / MK', shortLabel: 'Putusan MA/MK' },
];

export function getCategoryLabel(category: PustakaCategory): string {
  return (
    PUSTAKA_CATEGORY_OPTIONS.find((c) => c.id === category)?.label || 'Regulasi'
  );
}

export function loadPustakaCatalog(): PustakaRegulationItem[] {
  if (typeof window === 'undefined') return DEFAULT_PUSTAKA_REGULASI;
  try {
    const raw = window.localStorage.getItem(PUSTAKA_STORAGE_KEY);
    if (!raw) {
      let userCustomItems: PustakaRegulationItem[] = [];
      try {
        const legacyRaw = window.localStorage.getItem(LEGACY_PUSTAKA_STORAGE_KEY);
        if (legacyRaw) {
          const legacyParsed = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed)) {
            userCustomItems = legacyParsed.filter(
              (item: PustakaRegulationItem) =>
                item && item.sourceType && item.sourceType !== 'curated-seed'
            );
          }
        }
      } catch {
        // Ignore legacy parse errors
      }
      const initialCatalog = [...userCustomItems, ...DEFAULT_PUSTAKA_REGULASI];
      window.localStorage.setItem(
        PUSTAKA_STORAGE_KEY,
        JSON.stringify(initialCatalog)
      );
      return initialCatalog;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(
        PUSTAKA_STORAGE_KEY,
        JSON.stringify(DEFAULT_PUSTAKA_REGULASI)
      );
      return DEFAULT_PUSTAKA_REGULASI;
    }
    const seedById = new Map(DEFAULT_PUSTAKA_REGULASI.map((s) => [s.id, s]));
    return parsed.map((item: PustakaRegulationItem) => {
      if (!item.bidangHukum && seedById.has(item.id)) {
        return { ...item, bidangHukum: seedById.get(item.id)?.bidangHukum };
      }
      return item;
    });
  } catch {
    return DEFAULT_PUSTAKA_REGULASI;
  }
}

export function savePustakaCatalog(items: PustakaRegulationItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUSTAKA_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Gagal menyimpan katalog Pustaka Regulasi ke localStorage:', err);
  }
}

export function resetPustakaCatalogToDefault(): PustakaRegulationItem[] {
  savePustakaCatalog(DEFAULT_PUSTAKA_REGULASI);
  return DEFAULT_PUSTAKA_REGULASI;
}

export function buildRegulationReferenceText(item: PustakaRegulationItem): string {
  const lines: string[] = [
    `=== DOKUMEN BATU UJI & REFERENSI YURIDIS TERVERIFIKASI (PUSTAKA REGULASI ADHI) ===`,
    `Jenis & Nomor/Tahun : ${item.jenisNomorTahun}`,
    `Kategori            : ${getCategoryLabel(item.category)}`,
    ...(item.bidangHukum ? [`Bidang Hukum        : ${item.bidangHukum}`] : []),
    `Judul Lengkap       : ${item.judulLengkap}`,
    `Status Keberlakuan  : ${item.status}${item.catatanStatus ? ` (${item.catatanStatus})` : ''}`,
    `Sumber Portal       : ${item.sumberPortal}`,
  ];

  if (item.tautanResmi) {
    lines.push(`Tautan Resmi        : ${item.tautanResmi}`);
  }
  if (item.lastVerifiedAt) {
    lines.push(
      `Terakhir Diverifikasi: ${new Date(item.lastVerifiedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`
    );
  }

  lines.push('', '--- RINGKASAN POKOK MATERI MUATAN / AMAR PUTUSAN ---', item.ringkasanMateri);

  if (item.pasalKunci && item.pasalKunci.length > 0) {
    lines.push('', '--- PASAL-PASAL KUNCI / KAIDAH HUKUM UTAMA ---');
    item.pasalKunci.forEach((p, idx) => {
      lines.push(`${idx + 1}. ${p}`);
    });
  }

  if (item.fullText && item.fullText.trim().length > 0) {
    lines.push(
      '',
      '--- NASKAH LENGKAP / EKSTRAKSI DOKUMEN INTERNAL ---',
      item.fullText.trim().slice(0, 35000)
    );
  }

  return lines.join('\n');
}

export function sanitizeReferenceFileName(jenisNomorTahun: string): string {
  const slug = jenisNomorTahun
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 56);
  return `BatuUji_${slug || 'Regulasi'}.txt`;
}

export interface SearchRegulationResult {
  success: boolean;
  regulation: PustakaRegulationItem;
  groundingMode: 'google-search' | 'quota-fallback';
  groundingNotice?: string;
  groundedSources: GroundedSourceItem[];
}

export async function searchAndFetchOfficialRegulation(
  query: string
): Promise<SearchRegulationResult> {
  const resp = await fetch('/v1/pustaka-regulasi/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });

  const data = await resp.json();
  if (!resp.ok || !data?.success || !data?.regulation) {
    throw new Error(
      data?.message || 'Gagal menelusuri regulasi dari portal resmi JDIH.'
    );
  }
  return data as SearchRegulationResult;
}

export interface CheckRegulationStatusResult {
  success: boolean;
  status: PustakaStatus;
  catatanStatus: string;
  pasalKunci?: string[];
  sumberPortal?: string;
  tautanResmi?: string;
  checkedAt: string;
  groundingMode: 'google-search' | 'quota-fallback';
  groundingNotice?: string;
  groundedSources: GroundedSourceItem[];
}

export async function checkRegulationUpdateStatus(
  item: PustakaRegulationItem
): Promise<CheckRegulationStatusResult> {
  const resp = await fetch('/v1/pustaka-regulasi/check-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: item.id,
      jenisNomorTahun: item.jenisNomorTahun,
      judulLengkap: item.judulLengkap,
      currentStatus: item.status,
      sumberPortal: item.sumberPortal,
    }),
  });

  const data = await resp.json();
  if (!resp.ok || !data?.success) {
    throw new Error(
      data?.message || 'Gagal memeriksa status pembaruan peraturan.'
    );
  }
  return data as CheckRegulationStatusResult;
}

export async function extractInternalRegulationFile(
  file: File
): Promise<PustakaRegulationItem> {
  const fileBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca berkas "${file.name}".`));
    reader.readAsDataURL(file);
  });

  const resp = await fetch('/v1/pustaka-regulasi/extract-internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      fileBase64,
    }),
  });

  const data = await resp.json();
  if (!resp.ok || !data?.success || !data?.regulation) {
    throw new Error(
      data?.message || `Gagal mengekstrak regulasi internal dari "${file.name}".`
    );
  }
  return data.regulation as PustakaRegulationItem;
}

/**
 * Kunci normalisasi (jenis + nomor + tahun) untuk mencegah duplikat di localStorage
 */
export function buildRegulationDedupeKey(jenisNomorTahun: string): string {
  const lower = jenisNomorTahun.toLowerCase();
  const numMatch = lower.match(/(?:no\.?|nomor)\s*([0-9]+(?:\/[a-z0-9-]+)*)/i);
  const yearMatch = lower.match(/(?:tahun|th\.?)\s*(19[0-9]{2}|20[0-9]{2})/i);
  if (numMatch && yearMatch) {
    const prefix = lower.split(/(?:no\.?|nomor)/i)[0].replace(/[^a-z]/g, '').slice(0, 12);
    return `${prefix}:${numMatch[1]}:${yearMatch[1]}`;
  }
  return lower.replace(/[^a-z0-9]/g, '').slice(0, 48);
}

export interface DiscoverDomainResult {
  success: boolean;
  bidangHukum: string;
  regulations: PustakaRegulationItem[];
  groundingMode: 'google-search' | 'quota-fallback';
  groundingNotice?: string;
}

export async function discoverRegulationsByDomain(
  bidangHukum: string,
  existingList: string[]
): Promise<DiscoverDomainResult> {
  const resp = await fetch('/v1/pustaka-regulasi/discover-domain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bidangHukum, existingList }),
  });

  const data = await resp.json();
  if (!resp.ok || !data?.success || !Array.isArray(data?.regulations)) {
    throw new Error(
      data?.message || `Gagal menelusuri regulasi di bidang "${bidangHukum}".`
    );
  }
  return data as DiscoverDomainResult;
}

