/**
 * ============================================================================
 * SMART DOCUMENT SPLITTER & STREAM PARSER
 * ============================================================================
 * 1. Memisahkan dokumen produk hukum menjadi Batang Tubuh vs. Lampiran secara cepat
 *    di sisi klien (browser) serta memangkas spasi/header/footer berulang agar
 *    token input ringkas dan pemrosesan streaming jauh lebih responsif.
 * 2. Mengekstrak rujukan pasal/diktum yang memerintahkan Lampiran di batang tubuh
 *    serta mengambil sampel halaman strategis Lampiran (awal, tengah, akhir) untuk
 *    Tahap 6 Analisa LAMPIRAN.
 */

import { AnalyzerStageId } from '../types';

export interface SplitLegalDocumentResult {
  cleanedText: string;
  bodyText: string;
  lampiranText: string;
  hasLampiran: boolean;
  bodyCharCount: number;
  lampiranCharCount: number;
  bodyReferencesToLampiran: string;
  lampiranSample: string;
  isLampiranSampled: boolean;
  estimatedLampiranPages: number;
}

export const ANALYZER_STAGE_ORDER: AnalyzerStageId[] = [
  'judul',
  'menimbang',
  'mengingat',
  'memperhatikan',
  'batang_tubuh',
  'lampiran',
  'ringkasan_eksekutif',
];

/**
 * Membersihkan noise tipografi (spasi berlebih, nomor halaman berulang, baris kosong beruntun)
 * agar token input ke Gemini lebih ringkas tanpa mengurangi substansi hukum.
 */
export function cleanLegalRawText(rawText: string): string {
  if (!rawText) return '';

  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+\n/g, '\n');

  const lines = normalized.split('\n');

  // Hitung frekuensi baris pendek yang berpotensi merupakan header/footer halaman berulang
  const freq = new Map<string, number>();
  for (const line of lines) {
    const t = line.trim();
    if (t.length >= 4 && t.length <= 75) {
      freq.set(t, (freq.get(t) || 0) + 1);
    }
  }

  const cleaned: string[] = [];
  let consecutiveBlanks = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Lewati nomor halaman berdiri sendiri seperti "- 12 -", "12", "Halaman 3 dari 20"
    if (
      /^-\s*\d{1,4}\s*-$/.test(trimmed) ||
      /^halaman\s+\d+\s*(?:dari|\/)\s*\d+$/i.test(trimmed) ||
      /^page\s+\d+\s*(?:of|\/)\s*\d+$/i.test(trimmed)
    ) {
      continue;
    }

    // Pangkas baris header/footer yang identik dan berulang >= 4 kali (kecuali kata kunci struktur)
    if (
      trimmed.length >= 4 &&
      trimmed.length <= 75 &&
      (freq.get(trimmed) || 0) >= 4 &&
      !/^(Pasal|BAB|Bagian|Paragraf|LAMPIRAN|Menimbang|Mengingat|Memperhatikan|KESATU|KEDUA|KETIGA)/i.test(
        trimmed
      )
    ) {
      continue;
    }

    if (!trimmed) {
      consecutiveBlanks++;
      if (consecutiveBlanks <= 1) cleaned.push('');
      continue;
    }

    consecutiveBlanks = 0;
    cleaned.push(trimmed.replace(/[ \t]{2,}/g, ' '));
  }

  return cleaned.join('\n').trim();
}

/**
 * Memisahkan Batang Tubuh vs. Lampiran dan menyusun konteks sampel strategis Lampiran.
 */
export function splitLegalDocument(rawText: string): SplitLegalDocumentResult {
  const cleanedText = cleanLegalRawText(rawText);

  // Cari akhir batang tubuh (blok penetapan / pengundangan) untuk mencegah salah tangkap
  const closingIdx = cleanedText.search(
    /\n[ \t]*(?:Ditetapkan di|Diundangkan di|LEMBARAN DAERAH|BERITA DAERAH)\b/i
  );
  const searchAfterIdx = closingIdx >= 0 ? closingIdx : 0;

  // Cari awal judul LAMPIRAN huruf kapital berdiri sendiri setelah blok penetapan/pengundangan
  const afterClosing = cleanedText.slice(searchAfterIdx);
  const lampiranMatchAfter = afterClosing.match(/(?:^|\n)[ \t]*LAMPIRAN\b[^\n]*/);
  let lampiranStartIdx = -1;

  if (lampiranMatchAfter && lampiranMatchAfter.index !== undefined) {
    lampiranStartIdx = searchAfterIdx + lampiranMatchAfter.index;
  } else {
    // Fallback: hanya cocokkan huruf kapital penuh LAMPIRAN I/II/KEPUTUSAN/PERATURAN/: (bukan kutipan "Lampiran II UU...")
    const fallbackMatches = Array.from(
      cleanedText.matchAll(
        /(?:^|\n)[ \t]*LAMPIRAN(?:\s+(?:[IVXLCDM]+|\d+|KEPUTUSAN|PERATURAN|:))\b(?![^\n]*(?:Undang-Undang|UU\s+No))[^\n]*/g
      )
    );
    if (fallbackMatches.length > 0) {
      const lastMatch = fallbackMatches[fallbackMatches.length - 1];
      if (lastMatch.index !== undefined) {
        lampiranStartIdx = lastMatch.index;
      }
    }
  }

  const bodyText =
    lampiranStartIdx >= 0 ? cleanedText.slice(0, lampiranStartIdx).trim() : cleanedText;
  const lampiranText =
    lampiranStartIdx >= 0 ? cleanedText.slice(lampiranStartIdx).trim() : '';
  const hasLampiran = lampiranText.length > 0;

  // Kumpulkan rujukan pasal/diktum yang memerintahkan "Lampiran" di dalam batang tubuh
  const refSnippets: string[] = [];
  const bodyLines = bodyText.split('\n');
  for (let idx = 0; idx < bodyLines.length; idx++) {
    if (/\blampiran\b/i.test(bodyLines[idx])) {
      const start = Math.max(0, idx - 1);
      const end = Math.min(bodyLines.length, idx + 2);
      const snippet = bodyLines.slice(start, end).join(' ').trim();
      if (snippet && !refSnippets.includes(snippet)) {
        refSnippets.push(snippet);
      }
      if (refSnippets.length >= 12) break;
    }
  }

  const bodyReferencesToLampiran =
    refSnippets.length > 0
      ? refSnippets.map((s, i) => `${i + 1}. ${s}`).join('\n')
      : '(Tidak ditemukan kalimat perintah atau rujukan eksplisit kepada "Lampiran" di dalam batang tubuh/diktum.)';

  // Estimasi kasar halaman lampiran (~2.200 karakter per halaman)
  const estimatedLampiranPages = hasLampiran
    ? Math.max(1, Math.round(lampiranText.length / 2200))
    : 0;

  const MAX_SAMPLE = 32000;
  let lampiranSample =
    '[TIDAK TERDETEKSI BAGIAN/HALAMAN LAMPIRAN DI DALAM TEKS DRAF YANG DIUNGGAH]';
  let isLampiranSampled = false;

  if (hasLampiran) {
    if (lampiranText.length <= MAX_SAMPLE) {
      lampiranSample = lampiranText;
    } else {
      isLampiranSampled = true;
      const head = lampiranText.slice(0, 14000);
      const midStart = Math.max(14000, Math.floor(lampiranText.length / 2) - 4500);
      const mid = lampiranText.slice(midStart, midStart + 9000);
      const tail = lampiranText.slice(lampiranText.length - 9000);
      lampiranSample = `[DOKUMEN LAMPIRAN PANJANG: Total ${lampiranText.length.toLocaleString(
        'id-ID'
      )} karakter (~${estimatedLampiranPages} hal.). Diambil sampel strategis awal, tengah, dan akhir.]

--- SAMPEL AWAL LAMPIRAN (Judul, Nomor, Pengantar, & Bagian Pertama) ---
${head}

--- SAMPEL TENGAH LAMPIRAN ---
${mid}

--- SAMPEL AKHIR LAMPIRAN (Bagian Akhir & Blok Tanda Tangan/Pengesahan) ---
${tail}`;
    }
  }

  return {
    cleanedText,
    bodyText,
    lampiranText,
    hasLampiran,
    bodyCharCount: bodyText.length,
    lampiranCharCount: lampiranText.length,
    bodyReferencesToLampiran,
    lampiranSample,
    isLampiranSampled,
    estimatedLampiranPages,
  };
}

export interface ParsedStreamBufferResult {
  sections: Partial<Record<AnalyzerStageId, string>>;
  activeStage: AnalyzerStageId | null;
  completedStages: AnalyzerStageId[];
}

const HEADING_FALLBACK_PATTERNS: Array<{ id: AnalyzerStageId; regex: RegExp }> = [
  { id: 'judul', regex: /(?:^|\n)\s*(?:\[\[STAGE:judul\]\]|(?:#{2,4}\s*)?(?:1\.\s*)?ANALISIS\s+JUDUL\b|\|\s*\*\*1\.\s*JUDUL\*\*)/i },
  { id: 'menimbang', regex: /(?:^|\n)\s*(?:\[\[STAGE:menimbang\]\]|(?:#{2,4}\s*)?(?:2\.\s*)?(?:ANALISIS\s+)?(?:KONSIDERANS\s+)?MENIMBANG\b|\|\s*\*\*2\.\s*MENIMBANG)/i },
  { id: 'mengingat', regex: /(?:^|\n)\s*(?:\[\[STAGE:mengingat\]\]|(?:#{2,4}\s*)?(?:3\.\s*)?(?:ANALISIS\s+)?(?:DASAR\s+HUKUM\s+)?MENGINGAT\b|\|\s*\*\*3\.\s*MENGINGAT)/i },
  { id: 'memperhatikan', regex: /(?:^|\n)\s*(?:\[\[STAGE:memperhatikan\]\]|(?:#{2,4}\s*)?(?:4\.\s*)?(?:ANALISIS\s+)?(?:DIKTUM\s+)?MEMPERHATIKAN\b|\|\s*\*\*4\.\s*MEMPERHATIKAN)/i },
  { id: 'batang_tubuh', regex: /(?:^|\n)\s*(?:\[\[STAGE:batang_tubuh\]\]|#{2,3}\s*(?:III\.\s*)?MATRIKS\s+BEDAH|(?:#{2,4}\s*)?5\.\s*(?:MATRIKS\s+)?(?:PASAL|DIKTUM))/i },
  { id: 'lampiran', regex: /(?:^|\n)\s*(?:\[\[STAGE:lampiran\]\]|#{2,3}\s*(?:IV\.\s*)?(?:ANALISIS|ANALISA)\s*(?:&\s*AUDIT\s+)?LAMPIRAN|(?:#{2,4}\s*)?6\.\s*(?:ANALISA|ANALISIS)\s+LAMPIRAN)/i },
  { id: 'ringkasan_eksekutif', regex: /(?:^|\n)\s*(?:\[\[STAGE:ringkasan_eksekutif\]\]|#{2,3}\s*(?:I\.\s*)?RINGKASAN\s+EKSEKUTIF|#{2,3}\s*(?:V\.\s*)?PENUTUP)/i },
];

/**
 * Parser streaming real-time: memecah buffer Markdown dari stream menjadi 7 segmen tahap
 * (termasuk Tahap 6 Analisa LAMPIRAN setelah Tahap 5 Matriks Bedah Pasal) sekaligus
 * mengembalikan tahap aktif & tahap selesai untuk Progress Tracker.
 */
export function parseStreamedAuditBuffer(buffer: string): ParsedStreamBufferResult {
  const sections: Partial<Record<AnalyzerStageId, string>> = {};
  if (!buffer || !buffer.trim()) {
    return { sections, activeStage: null, completedStages: [] };
  }

  // 1. Prioritaskan penanda eksplisit [[STAGE:<id>]] untuk akurasi 100%
  const markerRegex = /\[\[STAGE:(judul|menimbang|mengingat|memperhatikan|batang_tubuh|lampiran|ringkasan_eksekutif)\]\]/gi;
  const markers: Array<{ id: AnalyzerStageId; start: number; contentStart: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = markerRegex.exec(buffer)) !== null) {
    markers.push({
      id: match[1].toLowerCase() as AnalyzerStageId,
      start: match.index,
      contentStart: match.index + match[0].length,
    });
  }

  // 2. Fallback berbasis heading bila model tidak menuliskan penanda [[STAGE:...]]
  if (markers.length === 0) {
    for (const entry of HEADING_FALLBACK_PATTERNS) {
      const m = buffer.match(entry.regex);
      if (m && m.index !== undefined) {
        markers.push({
          id: entry.id,
          start: m.index,
          contentStart: m.index + (entry.id === 'batang_tubuh' || entry.id === 'lampiran' || entry.id === 'ringkasan_eksekutif' ? m[0].length : 0),
        });
      }
    }
    markers.sort((a, b) => a.start - b.start);
  }

  if (markers.length === 0) {
    // Belum ada heading terdeteksi: arahkan teks awal ke tahap 1 (judul)
    return {
      sections: { judul: buffer.trim() },
      activeStage: 'judul',
      completedStages: [],
    };
  }

  for (let i = 0; i < markers.length; i++) {
    const curr = markers[i];
    const nextStart = i + 1 < markers.length ? markers[i + 1].start : buffer.length;
    const rawSlice = buffer.slice(curr.contentStart, nextStart);
    const cleanedSlice = rawSlice
      .replace(/\[\[STAGE:[^\]]*$/i, '') // potong fragmen marker parsial di ujung chunk
      .replace(/```(?:markdown)?/gi, '')
      .trim();

    if (cleanedSlice) {
      sections[curr.id] = cleanedSlice;
    }
  }

  const lastMarker = markers[markers.length - 1];
  const lastOrderIdx = ANALYZER_STAGE_ORDER.indexOf(lastMarker.id);

  // Semua tahap sebelum tahap terakhir dianggap selesai saat stream berpindah maju
  const completedStages: AnalyzerStageId[] = [];
  for (let i = 0; i < markers.length - 1; i++) {
    if (!completedStages.includes(markers[i].id)) {
      completedStages.push(markers[i].id);
    }
  }
  if (lastOrderIdx > 0) {
    for (let j = 0; j < lastOrderIdx; j++) {
      const prevId = ANALYZER_STAGE_ORDER[j];
      if (!completedStages.includes(prevId) && sections[prevId]) {
        completedStages.push(prevId);
      }
    }
  }

  return {
    sections,
    activeStage: lastMarker.id,
    completedStages,
  };
}
