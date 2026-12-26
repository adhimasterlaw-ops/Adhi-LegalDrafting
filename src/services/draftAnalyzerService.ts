/**
 * ============================================================================
 * DRAFT ANALYZER SERVICE (Client-Side API Client)
 * ============================================================================
 * Menghubungkan UI Legislative Draft Analyzer ke endpoint backend:
 * 1. POST /v1/extract-document-text (ekstraksi teks PDF / DOCX / TXT)
 * 2. POST /v1/analyze-draft-stream (streaming real-time 7 tahap via SSE & Gemini)
 * 3. POST /v1/analyze-draft-stage (audit ulang per tahap tunggal)
 */

import {
  AnalyzerLegalProductType,
  AnalyzerStageId,
  AnalyzerStageItem,
  AnalyzeStageRequest,
  AnalyzeStageResponse,
  AnalyzeStreamRequest,
  CitationComparisonRequest,
  CitationComparisonResponse,
  ExtractDocumentTextResponse,
} from '../types';

export const INITIAL_ANALYZER_STAGES: AnalyzerStageItem[] = [
  {
    id: 'judul',
    order: 1,
    title: 'Analisis JUDUL',
    shortTitle: 'Judul',
    description:
      'Kesesuaian jenis regulasi, penamaan objek, huruf kapital, dan kesesuaian dengan materi muatan.',
    status: 'pending',
  },
  {
    id: 'menimbang',
    order: 2,
    title: 'Analisis Konsiderans MENIMBANG',
    shortTitle: 'Menimbang',
    description:
      'Bedah huruf a, b, c, dst. dan klasifikasi landasan Filosofis, Sosiologis, dan Yuridis.',
    status: 'pending',
  },
  {
    id: 'mengingat',
    order: 3,
    title: 'Analisis Dasar Hukum MENGINGAT',
    shortTitle: 'Mengingat',
    description:
      'Audit hierarki (UUD 1945–Perda) dan deteksi regulasi yang telah dicabut/diubah Omnibus Law.',
    status: 'pending',
  },
  {
    id: 'memperhatikan',
    order: 4,
    title: 'Analisis Diktum MEMPERHATIKAN',
    shortTitle: 'Memperhatikan',
    description:
      'Uji keabsahan administratif naskah rujukan (khusus SK; verifikasi ketiadaan pada Perda/Perkada).',
    status: 'pending',
  },
  {
    id: 'batang_tubuh',
    order: 5,
    title: 'Matriks Bedah PASAL / DIKTUM (5 Kolom)',
    shortTitle: 'Pasal / Diktum',
    description:
      'Audit menyeluruh norma & tingkat risiko (Kritis/Sedang/Minor/Sesuai) beserta rekomendasi redaksi baru.',
    status: 'pending',
  },
  {
    id: 'lampiran',
    order: 6,
    title: 'Analisa LAMPIRAN (5 Kolom)',
    shortTitle: 'Lampiran',
    description:
      'Uji kesesuaian judul/nomor lampiran dengan pasal/diktum pengamanat (Lampiran II UU 12/2011), konsistensi nomenklatur/substansi, dan deteksi anomali fatal pada sampel halaman lampiran.',
    status: 'pending',
  },
  {
    id: 'ringkasan_eksekutif',
    order: 7,
    title: 'Skor Kepatuhan, Red Flags & Penutup',
    shortTitle: 'Skor & Penutup',
    description:
      'Penyusunan Ringkasan Eksekutif (4 indikator 0–100%), status kelayakan, dan rekomendasi tindak lanjut.',
    status: 'pending',
  },
];

export const LEGAL_PRODUCT_TYPE_OPTIONS: Array<{
  value: AnalyzerLegalProductType;
  label: string;
  subtitle: string;
  nature: string;
}> = [
  {
    value: 'Perda',
    label: 'Peraturan Daerah (Perda)',
    subtitle: 'Legislasi bersama DPRD & Kepala Daerah',
    nature: 'Regeling (Norma Umum & Dapat Memuat Sanksi Pidana)',
  },
  {
    value: 'Perkada',
    label: 'Peraturan Kepala Daerah / Perkada',
    subtitle: 'Peraturan Gubernur, Peraturan Bupati, atau Peraturan Walikota',
    nature: 'Regeling Eksekutif (Sanksi Administratif Saja)',
  },
  {
    value: 'SK',
    label: 'Keputusan Kepala Daerah / Surat Keputusan (SK)',
    subtitle: 'Keputusan Gubernur / Bupati / Walikota',
    nature: 'Beschikking (Konkret, Individual, & Final)',
  },
];

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca berkas "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export async function extractDocumentText(file: File): Promise<ExtractDocumentTextResponse> {
  const fileBase64 = await fileToBase64(file);

  const response = await fetch('/v1/extract-document-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      fileBase64,
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Gagal mengekstrak teks dari "${file.name}".`);
  }
  return data as ExtractDocumentTextResponse;
}

export async function analyzeDraftStage(
  payload: AnalyzeStageRequest
): Promise<AnalyzeStageResponse> {
  const response = await fetch('/v1/analyze-draft-stage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Gagal menganalisis tahap ${payload.stage}.`);
  }
  return data as AnalyzeStageResponse;
}

export interface AnalyzeStreamHandlers {
  onStart?: (model: string) => void;
  onChunk?: (text: string) => void;
  onDone?: (model: string, completedAt: string) => void;
  onError?: (message: string) => void;
  signal?: AbortSignal;
}

export async function analyzeDraftStream(
  payload: AnalyzeStreamRequest,
  handlers: AnalyzeStreamHandlers
): Promise<void> {
  const response = await fetch('/v1/analyze-draft-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: handlers.signal,
  });

  if (!response.ok || !response.body) {
    let errMsg = `Gagal memulai streaming analisis (HTTP ${response.status}).`;
    try {
      const errData = await response.json();
      if (errData?.message) errMsg = errData.message;
    } catch {
      // Gunakan pesan default bila respons bukan JSON
    }
    throw new Error(errMsg);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let lineBuffer = '';
  let receivedDone = false;

  const handleEventLine = (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith('data:')) return;
    const jsonText = trimmed.slice(5).trim();
    if (!jsonText) return;

    try {
      const evt = JSON.parse(jsonText) as {
        type: 'start' | 'chunk' | 'done' | 'error';
        model?: string;
        text?: string;
        completedAt?: string;
        message?: string;
      };

      if (evt.type === 'start' && evt.model) {
        handlers.onStart?.(evt.model);
      } else if (evt.type === 'chunk' && typeof evt.text === 'string') {
        handlers.onChunk?.(evt.text);
      } else if (evt.type === 'done') {
        receivedDone = true;
        handlers.onDone?.(evt.model || 'gemini-3.5-flash-lite', evt.completedAt || new Date().toISOString());
      } else if (evt.type === 'error') {
        handlers.onError?.(evt.message || 'Terjadi kesalahan saat streaming analisis.');
      }
    } catch {
      // Abaikan fragmen JSON tidak lengkap bila ada
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    lineBuffer += decoder.decode(value, { stream: true });
    const lines = lineBuffer.split('\n');
    lineBuffer = lines.pop() ?? '';
    for (const line of lines) {
      handleEventLine(line);
    }
  }

  // Proses sisa buffer terakhir
  if (lineBuffer.trim()) {
    handleEventLine(lineBuffer);
  }

  if (!receivedDone && !handlers.signal?.aborted) {
    handlers.onDone?.('gemini-3.5-flash-lite', new Date().toISOString());
  }
}

/**
 * Ekstrak judul produk hukum secara otomatis dari isi draf untuk Kop Laporan
 */
export function extractDraftTitle(draftText: string, fallbackFileName: string): string {
  const lines = (draftText || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const tentangIdx = lines.findIndex((l) => /^TENTANG$/i.test(l));
  if (tentangIdx >= 0 && tentangIdx + 1 < lines.length) {
    const titleLines: string[] = [];
    for (let i = tentangIdx + 1; i < Math.min(lines.length, tentangIdx + 4); i++) {
      const line = lines[i];
      if (/^(DENGAN RAHMAT|BUPATI|GUBERNUR|WALIKOTA|MENTERI|Menimbang|Mengingat)/i.test(line)) {
        break;
      }
      titleLines.push(line.replace(/\.+$/, ''));
    }
    const prefix = tentangIdx > 0 ? lines.slice(Math.max(0, tentangIdx - 2), tentangIdx).join(' ') : '';
    const joined = titleLines.join(' ').trim();
    if (joined.length > 4) {
      return prefix ? `${prefix} TENTANG ${joined}` : joined;
    }
  }

  return fallbackFileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toUpperCase();
}

/**
 * Mengambil baris data tabel pipe Markdown (tanpa baris header & separator)
 */
function extractTableDataRows(markdown: string, expectedCols: number): string[] {
  const lines = (markdown || '').split('\n');
  const rows: string[] = [];
  let inTable = false;
  let seenSeparator = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    const isPipeRow = trimmed.startsWith('|') && trimmed.endsWith('|');
    if (isPipeRow) {
      if (!inTable) {
        inTable = true;
        seenSeparator = false;
        continue; // skip header row
      }
      if (/^[\|\s\-:]+$/.test(trimmed)) {
        seenSeparator = true;
        continue; // skip separator row
      }
      if (seenSeparator || expectedCols > 0) {
        rows.push(trimmed);
      }
    } else if (inTable && trimmed.length === 0) {
      inTable = false;
      seenSeparator = false;
    }
  }
  return rows;
}

/**
 * Mengambil blok kutipan Usulan Redaksi beserta seluruh baris lanjutannya (a., b., c., 1., 2., dst.)
 * agar kotak "Usulan Redaksi Final Struktur Pembukaan" tidak pernah terpotong menjadi kosong.
 */
function extractOpeningProposalBlocks(markdown: string): string[] {
  const lines = (markdown || '').split('\n');
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (/^>\s*\*{0,2}Usulan\b/i.test(trimmed)) {
      const blockLines: string[] = [trimmed.startsWith('>') ? trimmed : `> ${trimmed}`];
      let j = i + 1;

      while (j < lines.length) {
        const nextTrimmed = lines[j].trim();
        if (!nextTrimmed) {
          // Stop if the next non-empty line starts a new section, table, marker, or another proposal header
          let k = j + 1;
          while (k < lines.length && !lines[k].trim()) k++;
          const peek = k < lines.length ? lines[k].trim() : '';
          if (
            !peek ||
            peek.startsWith('|') ||
            peek.startsWith('#') ||
            peek.startsWith('[[STAGE') ||
            peek.startsWith('===SECTION') ||
            /^-{3,}$/.test(peek) ||
            /^>\s*\*{0,2}Usulan\b/i.test(peek)
          ) {
            break;
          }
          blockLines.push('>');
          j++;
          continue;
        }
        if (
          nextTrimmed.startsWith('|') ||
          nextTrimmed.startsWith('#') ||
          nextTrimmed.startsWith('[[STAGE') ||
          nextTrimmed.startsWith('===SECTION') ||
          /^-{3,}$/.test(nextTrimmed)
        ) {
          break;
        }
        blockLines.push(nextTrimmed.startsWith('>') ? nextTrimmed : `> ${nextTrimmed}`);
        j++;
      }

      blocks.push(blockLines.join('\n'));
      i = j;
      continue;
    }

    if (trimmed.startsWith('>')) {
      blocks.push(trimmed);
    }
    i++;
  }

  return blocks;
}

export function composeFullAuditReport(params: {
  legalProductType: AnalyzerLegalProductType;
  draftFileName: string;
  draftText?: string;
  referenceFileNames: string[];
  userInstruction: string;
  stages: AnalyzerStageItem[];
  modelUsed?: string;
}): string {
  const {
    legalProductType,
    draftFileName,
    draftText,
    referenceFileNames,
    userInstruction,
    stages,
    modelUsed,
  } = params;

  const typeObj = LEGAL_PRODUCT_TYPE_OPTIONS.find((o) => o.value === legalProductType);
  const dateStr = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const draftTitle = extractDraftTitle(draftText || '', draftFileName);

  const defaultBatuUji =
    'UU No. 12/2011 jo. UU 15/2019 & UU 13/2022; Permendagri No. 80/2015 jo. 120/2018; UU Sektoral Terbaru';
  const refListText =
    referenceFileNames.length > 0
      ? `${defaultBatuUji}; Dokumen Pembanding: ${referenceFileNames.join(', ')}`
      : defaultBatuUji;

  const focusNote = userInstruction.trim()
    ? userInstruction.trim()
    : 'Audit menyeluruh teknik penyusunan, harmonisasi vertikal, kewenangan, dan asas lex certa.';

  // 1. Parse Stage 7 (Ringkasan Eksekutif & Penutup)
  const execStage = stages.find((s) => s.id === 'ringkasan_eksekutif');
  let sectionIMarkdown =
    '> *Sedang menunggu penyelesaian Tahap 1–6 untuk menghitung skor kepatuhan regulasi dan merangkum Temuan Kritis Utama (Red Flags).*';
  let sectionVMarkdown =
    '> *Kesimpulan akhir kelayakan dan langkah tindak lanjut konkret akan dirumuskan otomatis setelah Tahap 7 selesai dijalankan.*';

  if (execStage?.markdown && execStage.markdown.trim().length > 0) {
    const parts = execStage.markdown.split(/===SECTION_(?:IV|V)===/i);
    if (parts[0]?.trim()) {
      sectionIMarkdown = parts[0].trim();
    }
    if (parts[1]?.trim()) {
      sectionVMarkdown = parts[1].trim();
    }
  }

  // 2. Merge Stages 1–4 into ONE crisp 4-column table for Section II
  const openingIds: AnalyzerStageId[] = ['judul', 'menimbang', 'mengingat', 'memperhatikan'];
  const openingRows: string[] = [];
  const openingProposals: string[] = [];

  for (const id of openingIds) {
    const st = stages.find((s) => s.id === id);
    if (!st?.markdown) continue;
    const rows = extractTableDataRows(st.markdown, 4);
    if (rows.length > 0) {
      openingRows.push(...rows);
    } else {
      // Fallback row if AI returned non-table prose
      const compact = st.markdown.replace(/\n+/g, ' ').replace(/\|/g, '/').trim().slice(0, 600);
      openingRows.push(`| **${st.shortTitle.toUpperCase()}** | Merujuk draf | ${compact} | Lihat usulan redaksi |`);
    }
    openingProposals.push(...extractOpeningProposalBlocks(st.markdown));
  }

  const sectionIITable =
    openingRows.length > 0
      ? [
          '| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |',
          '| --- | --- | --- | --- |',
          ...openingRows,
        ].join('\n')
      : '> *Menunggu proses audit Struktur Pembukaan (Judul, Menimbang, Mengingat, & Memperhatikan)...*';

  const sectionIIProposalsBlock =
    openingProposals.length > 0
      ? `\n\n### Usulan Redaksi Final Struktur Pembukaan\n\n${openingProposals.join('\n\n')}`
      : openingRows.length > 0
      ? `\n\n### Usulan Redaksi Final Struktur Pembukaan\n\n> *Gunakan kolom **Saran Perbaikan Redaksi** pada tabel di atas sebagai rumusan final Judul, Konsiderans Menimbang, dan Dasar Hukum Mengingat.*`
      : '';

  // 3. Stage 5: 5-column article/diktum matrix for Section III
  const isSK = legalProductType === 'SK';
  const sectionIIITitle = isSK
    ? '## III. MATRIKS BEDAH & KRITIK DIKTUM DEMI DIKTUM'
    : '## III. MATRIKS BEDAH & KRITIK PASAL DEMI PASAL';
  const bodyStage = stages.find((s) => s.id === 'batang_tubuh');
  const sectionIIIMarkdown = bodyStage?.markdown?.trim()
    ? bodyStage.markdown.trim()
    : isSK
    ? '> *Menunggu proses bedah diktum demi diktum (Tahap 5)...*'
    : '> *Menunggu proses bedah pasal demi pasal (Tahap 5)...*';

  // 4. Stage 6: 5-column Lampiran audit matrix for Section IV
  const lampiranStage = stages.find((s) => s.id === 'lampiran');
  const sectionIVMarkdown = lampiranStage?.markdown?.trim()
    ? lampiranStage.markdown.trim()
    : '> *Menunggu proses analisa dan audit Lampiran (Tahap 6)...*';

  // Assemble official Telaahan Staf Markdown document
  return `# TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING: ${draftTitle}

| Identitas Kajian | Keterangan Resmi |
| --- | --- |
| **Jenis Instrumen Hukum** | ${typeObj ? `${typeObj.label} — ${typeObj.nature}` : legalProductType} |
| **Batu Uji / Peraturan Rujukan Utama** | ${refListText} |
| **Tanggal Analisis & Mesin Penguji** | ${dateStr} • **ADHI Legislative Engine** (${modelUsed || 'gemini-3.5-flash-lite'}) |
| **Berkas Draf & Fokus Kajian** | ${draftFileName} — *${focusNote}* |

---

## I. RINGKASAN EKSEKUTIF & SKOR KEPATUHAN REGULASI

${sectionIMarkdown}

---

## II. ANALISIS STRUKTUR PEMBUKAAN (JUDUL, KONSIDERANS, & DASAR HUKUM)

${sectionIITable}${sectionIIProposalsBlock}

---

${sectionIIITitle}

${sectionIIIMarkdown}

---

## IV. ANALISIS & AUDIT LAMPIRAN

${sectionIVMarkdown}

---

## V. PENUTUP & REKOMENDASI TINDAK LANJUT

${sectionVMarkdown}
`;
}

export function getStageDisplayBadge(
  stageId: AnalyzerStageId,
  type: AnalyzerLegalProductType
): string | null {
  if (stageId === 'memperhatikan') {
    return type === 'SK' ? 'Relevan (Wajib Uji)' : 'Verifikasi Ketiadaan';
  }
  if (stageId === 'lampiran') {
    return 'Lampiran II UU 12/2011';
  }
  return null;
}

/**
 * Parsing ringan skor kepatuhan & status dari Markdown Bagian I untuk rendering kartu skor visual
 */
export function parseAuditScorecard(markdown: string): {
  overallScore: number | null;
  statusVerdict: string;
  indicators: Array<{ label: string; score: number }>;
  redFlags: string[];
} | null {
  if (!markdown || !markdown.includes('I. RINGKASAN EKSEKUTIF')) return null;

  const sectionMatch = markdown.match(
    /##\s*I\.\s*RINGKASAN EKSEKUTIF[\s\S]*?(?=\n---\s*\n|\n##\s*II\.)/i
  );
  if (!sectionMatch) return null;

  const block = sectionMatch[0];
  const indicators: Array<{ label: string; score: number }> = [];
  let overallScore: number | null = null;
  let statusVerdict = '';

  const lines = block.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    if (/^[\|\s\-:]+$/.test(line)) continue;

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length < 3) continue;

    const labelClean = cells[0].replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const scoreMatch = cells[1].match(/(\d{1,3})\s*%/);
    if (!scoreMatch) continue;
    const score = Math.max(0, Math.min(100, parseInt(scoreMatch[1], 10)));

    if (/SKOR\s+KEPATUHAN\s+TOTAL/i.test(labelClean)) {
      overallScore = score;
      const statusText = cells[2]
        .replace(/\*\*/g, '')
        .replace(/Status\s*:\s*/i, '')
        .trim();
      statusVerdict = statusText;
    } else if (/^\d+\./.test(labelClean)) {
      indicators.push({
        label: labelClean.replace(/^\d+\.\s*/, ''),
        score,
      });
    }
  }

  const redFlags: string[] = [];
  const rfMatch = block.match(/Temuan Kritis Utama[\s\S]*$/i);
  if (rfMatch) {
    for (const raw of rfMatch[0].split('\n')) {
      const t = raw.trim();
      if (/^[-*•]\s+/.test(t)) {
        redFlags.push(t.replace(/^[-*•]\s+/, '').trim());
      }
    }
  }

  if (overallScore === null && indicators.length === 0) return null;
  return { overallScore, statusVerdict, indicators, redFlags };
}

/**
 * Ekstraksi cepat kandidat sitasi peraturan di sisi klien untuk pratinjau instan
 * sebelum perbandingan daring ke regulasi sektoral pusat terbaru selesai.
 */
export function extractLocalCitationCandidates(text: string): string[] {
  if (!text) return [];
  const pattern =
    /\b(?:Undang-Undang|UU|Peraturan Pemerintah|PP|Peraturan Presiden|Perpres|Peraturan Menteri(?:\s+[A-Za-z]+){0,3}|Permen(?:kes|dagri|keu|panrb|kumham|pupr|dikbud|lhk|sos|kominfo)?|Keputusan Menteri|Kepmen(?:kes|dagri)?|Peraturan Daerah|Perda|Peraturan Gubernur|Pergub|Peraturan Bupati|Perbup|Peraturan Wali\s?kota|Perwali)\s+(?:Nomor|No\.?)\s*\d+(?:\/[A-Za-z0-9.-]+)?(?:\s+Tahun\s+\d{4}|\/\d{4})/gi;
  const seen = new Set<string>();
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    const cleaned = m[0].replace(/\s+/g, ' ').trim();
    const key = cleaned
      .toLowerCase()
      .replace(/\bnomor\b/g, 'no.')
      .replace(/\s+tahun\s+/g, '/')
      .replace(/[^\w/.]+/g, '');
    if (!seen.has(key)) {
      seen.add(key);
      results.push(cleaned);
    }
    if (results.length >= 30) break;
  }
  return results;
}

/**
 * Memanggil endpoint perbandingan sitasi otomatis dengan peraturan sektoral pusat terbaru.
 */
export async function compareDraftCitations(
  payload: CitationComparisonRequest,
  signal?: AbortSignal
): Promise<CitationComparisonResponse> {
  const response = await fetch('/v1/analyzer/compare-citations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    // Abaikan bila respons bukan JSON
  }

  if (!response.ok || !data?.success) {
    throw new Error(
      data?.message || `Gagal membandingkan sitasi regulasi (HTTP ${response.status}).`
    );
  }

  return data as CitationComparisonResponse;
}

