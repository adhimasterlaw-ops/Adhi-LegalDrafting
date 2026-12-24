import {
  GroundedSourceItem,
  TelaahanStafStageId,
  TelaahanStafStageItem,
  TelaahanStafStreamRequest,
} from '../types';

export const TELAAHAN_STAF_STAGE_TEMPLATES: Array<{
  id: TelaahanStafStageId;
  order: number;
  title: string;
  shortTitle: string;
}> = [
  {
    id: 'inventory',
    order: 1,
    title: 'Inventarisasi Fakta & Data dari Berkas Lampiran / Input',
    shortTitle: 'Inventarisasi Fakta',
  },
  {
    id: 'legal_check',
    order: 2,
    title: 'Verifikasi Dasar Hukum & Kebijakan Terkait (Anti-Halusinasi)',
    shortTitle: 'Verifikasi Dasar Hukum',
  },
  {
    id: 'risk_analysis',
    order: 3,
    title: 'Analisis Administratif, Yuridis, & Mitigasi Risiko Pimpinan',
    shortTitle: 'Analisis & Risiko',
  },
  {
    id: 'drafting',
    order: 4,
    title: 'Penyusunan Naskah Telaahan Staf Baku (Permendagri 1/2023 & Perbup Badung 71/2024)',
    shortTitle: 'Susun Telaahan Staf',
  },
];

export function createInitialTelaahanStafStages(useWebGrounding = true): TelaahanStafStageItem[] {
  return TELAAHAN_STAF_STAGE_TEMPLATES.map((t) => ({
    ...t,
    title:
      t.id === 'legal_check' && !useWebGrounding
        ? 'Pemeriksaan Dasar Hukum Internal (Mode Tertutup — Tanpa Pencarian Web)'
        : t.title,
    shortTitle: t.id === 'legal_check' && !useWebGrounding ? 'Mode Tertutup' : t.shortTitle,
    status: 'pending',
  }));
}

export function extractTelaahanStafSubject(markdown: string): string {
  const m = (markdown || '').match(/^\s*Hal\s*[:|]\s*(.+)$/im);
  if (m && m[1]) {
    return m[1]
      .replace(/\|/g, '')
      .replace(/\*\*/g, '')
      .replace(/\[|\]/g, '')
      .trim()
      .slice(0, 64);
  }
  return 'Telaahan_Staf';
}

export function countTelaahanStafCitations(markdown: string): number {
  const matches = (markdown || '').match(/\[Sumber:\s*[^\]]+\]/gi);
  return matches ? matches.length : 0;
}

export function countTelaahanStafPlaceholders(markdown: string): number {
  const matches = (markdown || '').match(/\[\.{3}\]/g);
  return matches ? matches.length : 0;
}

export function countTelaahanAnalysisWords(markdown: string): number {
  const text = (markdown || '').replace(/\r\n/g, '\n');
  const startMatch = text.match(/^\s*##\s+IV\.\s+Analisis[^\n]*$/im);
  if (!startMatch || startMatch.index === undefined) return 0;
  const afterStart = text.slice(startMatch.index + startMatch[0].length);
  const endMatch = afterStart.match(/^\s*##\s+(?:V\.|VI\.|LAMPIRAN)\b/im);
  const sectionBody =
    endMatch && endMatch.index !== undefined ? afterStart.slice(0, endMatch.index) : afterStart;
  const cleaned = sectionBody
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^\|[\s\-:|]+\|$/gm, ' ')
    .replace(/[#>*`|]+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export const QUICK_KEPADA_YTH_OPTIONS = [
  'Bupati Badung',
  'Sekretaris Daerah Kabupaten Badung',
  'Asisten Pemerintahan dan Kesra Setda Kab. Badung',
];

export const QUICK_DARI_OPTIONS = [
  'Kepala Bagian Hukum Setda Kabupaten Badung',
  'Pejabat Fungsional Perancang Peraturan Perundang-undangan Ahli Madya',
  'Analis Kebijakan Ahli Madya Bagian Hukum',
];

export const QUICK_SIFAT_OPTIONS = ['Biasa', 'Penting', 'Segera', 'Rahasia'];

export const SAMPLE_TELAAHAN_STAF_PROMPTS: Array<{
  title: string;
  summary: string;
  prompt: string;
}> = [
  {
    title: 'Usulan Penyesuaian Tarif Layanan BLUD RSUD',
    summary: 'Persetujuan prinsip pimpinan, dasar kewenangan & risiko audit BPK',
    prompt:
      'Kami menerima nota dinas usulan penyesuaian tarif layanan kesehatan non-JKN pada RSUD berstatus BLUD yang direncanakan langsung ditetapkan melalui Keputusan Direktur RSUD tanpa revisi Peraturan Bupati terlebih dahulu. Mohon susun Telaahan Staf lengkap bagi pimpinan mengenai kelayakan administratif, kesesuaian regulasi terbaru, potensi risiko temuan BPK, dan saran tindak lanjut operasional.',
  },
  {
    title: 'Permohonan Hibah Barang Milik Daerah (BMD) untuk Fasilitas Kesehatan',
    summary: 'Evaluasi prosedur persetujuan, dokumen prasyarat & kewenangan',
    prompt:
      'Terdapat surat masuk dari lembaga sosial kesehatan yang memohon hibah peralatan medis eks operasional Puskesmas. Data nilai perolehan, tahun pengadaan, dan berita acara penghapusan belum dilampirkan. Mohon buatkan Telaahan Staf resmi sesuai Permendagri 1/2023 dan Perbup Badung 71/2024 agar pimpinan dapat mengambil disposisi yang aman secara hukum dan administrasi.',
  },
  {
    title: 'Evaluasi Perpanjangan Perjanjian Kerja Sama (PKS) Antar Instansi',
    summary: 'Tinjauan klausul, jangka waktu, anggaran & mitigasi risiko',
    prompt:
      'Perjanjian Kerja Sama (PKS) pelayanan rujukan kesehatan darurat dengan rumah sakit mitra akan segera berakhir dalam 30 hari ke depan dan diusulkan untuk diperpanjang secara otomatis tanpa adendum evaluasi kinerja. Susunlah Telaahan Staf bagi Sekretaris Daerah yang membedah risiko administratif, finansial, serta rekomendasi tahapan perpanjangan yang sah.',
  },
];

const MARKER_REGEX = /\[\[(STAGE:(inventory|legal_check|risk_analysis|drafting)|TELAAHAN_DOC|CHAT_REPLY)\]\]/g;

export interface TelaahanStafStreamCallbacks {
  onStart?: (model: string) => void;
  onStage?: (stageId: TelaahanStafStageId) => void;
  onGrounding?: (payload: {
    sources: GroundedSourceItem[];
    mode: 'google-search' | 'quota-fallback' | 'closed-mode';
    notice?: string;
  }) => void;
  onDocumentChunk?: (fullDocMarkdown: string) => void;
  onChatChunk?: (fullChatText: string) => void;
  onDone?: (result: {
    model: string;
    documentMarkdown: string;
    chatReply: string;
    hasDocumentUpdate: boolean;
    groundedSources: GroundedSourceItem[];
    groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode';
    groundingNotice?: string;
  }) => void;
  onError?: (message: string) => void;
}

/**
 * Mengonsumsi SSE streaming dari POST /v1/telaahan-staf-stream dan memetakan
 * marker [[STAGE:*]], [[TELAAHAN_DOC]], dan [[CHAT_REPLY]] secara real-time.
 */
export async function streamTelaahanStafConsultation(
  payload: TelaahanStafStreamRequest,
  callbacks: TelaahanStafStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/v1/telaahan-staf-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    let errText = `Server mengembalikan status ${response.status}.`;
    try {
      const json = await response.json();
      if (json?.message) errText = json.message;
    } catch {
      // Abaikan bila respons bukan JSON
    }
    throw new Error(errText);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');

  let sseBuffer = '';
  let rawStream = '';
  let usedModel = 'gemini-helium';
  let lastStageEmitted: TelaahanStafStageId | null = null;
  let lastDocEmitted = '';
  let lastChatEmitted = '';
  const groundedSourcesMap = new Map<string, GroundedSourceItem>();
  let groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode' =
    payload.useWebGrounding === false ? 'closed-mode' : 'google-search';
  let groundingNotice: string | undefined;

  const processAccumulated = () => {
    const matches: Array<{ index: number; end: number; tag: string; stageId?: TelaahanStafStageId }> = [];
    MARKER_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = MARKER_REGEX.exec(rawStream)) !== null) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        tag: m[1],
        stageId: m[2] as TelaahanStafStageId | undefined,
      });
    }

    if (matches.length === 0) return;

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextStart = i + 1 < matches.length ? matches[i + 1].index : rawStream.length;
      const segmentText = rawStream.slice(cur.end, nextStart);

      if (cur.stageId) {
        if (lastStageEmitted !== cur.stageId) {
          lastStageEmitted = cur.stageId;
          callbacks.onStage?.(cur.stageId);
        }
      } else if (cur.tag === 'TELAAHAN_DOC') {
        const cleaned = segmentText
          .replace(/^\s*```markdown\s*/i, '')
          .replace(/^\s*```\s*/i, '')
          .replace(/\s*```\s*$/, '')
          .trimStart();
        if (cleaned !== lastDocEmitted) {
          lastDocEmitted = cleaned;
          callbacks.onDocumentChunk?.(cleaned);
        }
      } else if (cur.tag === 'CHAT_REPLY') {
        const cleaned = segmentText.trimStart();
        if (cleaned !== lastChatEmitted) {
          lastChatEmitted = cleaned;
          callbacks.onChatChunk?.(cleaned);
        }
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    sseBuffer += decoder.decode(value, { stream: true });

    const lines = sseBuffer.split('\n');
    sseBuffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;

      try {
        const evt = JSON.parse(jsonStr);
        if (evt.type === 'start') {
          if (evt.model) usedModel = evt.model;
          callbacks.onStart?.(usedModel);
        } else if (evt.type === 'grounding') {
          if (
            evt.mode === 'quota-fallback' ||
            evt.mode === 'google-search' ||
            evt.mode === 'closed-mode'
          ) {
            groundingMode = evt.mode;
          }
          if (typeof evt.notice === 'string') {
            groundingNotice = evt.notice;
          }
          if (Array.isArray(evt.sources)) {
            for (const src of evt.sources) {
              if (src && typeof src.uri === 'string' && src.uri.trim()) {
                groundedSourcesMap.set(src.uri, {
                  title: String(src.title || src.domain || src.uri),
                  uri: src.uri,
                  domain: src.domain,
                });
              }
            }
          }
          callbacks.onGrounding?.({
            sources: Array.from(groundedSourcesMap.values()),
            mode: groundingMode,
            notice: groundingNotice,
          });
        } else if (evt.type === 'chunk' && typeof evt.text === 'string') {
          rawStream += evt.text;
          processAccumulated();
        } else if (evt.type === 'error') {
          callbacks.onError?.(evt.message || 'Terjadi kesalahan saat menyusun Telaahan Staf.');
        } else if (evt.type === 'done') {
          if (evt.model) usedModel = evt.model;
          processAccumulated();
        }
      } catch {
        // Abaikan fragmen JSON parsial
      }
    }
  }

  const hasDocumentUpdate = lastDocEmitted.trim().length > 0;
  let finalChat = lastChatEmitted.trim();
  if (!hasDocumentUpdate && !finalChat && rawStream.trim().length > 0) {
    finalChat = rawStream.trim();
    callbacks.onChatChunk?.(finalChat);
  }

  callbacks.onDone?.({
    model: usedModel,
    documentMarkdown: lastDocEmitted.trim(),
    chatReply: finalChat,
    hasDocumentUpdate,
    groundedSources: Array.from(groundedSourcesMap.values()),
    groundingMode,
    groundingNotice,
  });
}
