import {
  GroundedSourceItem,
  LegalOpinionMethod,
  LegalOpinionStageId,
  LegalOpinionStageItem,
  LegalOpinionStreamRequest,
} from '../types';

export interface LegalOpinionMethodOption {
  id: LegalOpinionMethod;
  label: string;
  badgeText: string;
  flowLabel: string;
  tooltip: string;
}

export const LEGAL_OPINION_METHODS: LegalOpinionMethodOption[] = [
  {
    id: 'FIRAC',
    label: 'FIRAC',
    badgeText: 'Default',
    flowLabel: 'Fakta → Isu → Aturan → Analisis → Kesimpulan',
    tooltip:
      'FIRAC (Facts → Issue → Rule → Application → Conclusion): Kasus kompleks dengan banyak dokumen lampiran, kronologi panjang, atau potensi sengketa yang menuntut pemilahan fakta secara ketat.',
  },
  {
    id: 'CIRAC',
    label: 'CIRAC',
    badgeText: 'Pimpinan',
    flowLabel: 'Kesimpulan Awal → Isu → Aturan → Analisis → Kesimpulan Akhir',
    tooltip:
      'CIRAC (Conclusion → Issue → Rule → Application → Conclusion): Pembaca memiliki waktu terbatas dan butuh langsung tahu jawaban akhirnya di paragraf pertama (Executive Summary), baru kemudian membaca dasar hukum dan analisisnya di bawah.',
  },
  {
    id: 'IRAC',
    label: 'IRAC',
    badgeText: 'Normatif',
    flowLabel: 'Isu → Aturan → Analisis → Kesimpulan',
    tooltip:
      'IRAC (Issue → Rule → Application → Conclusion): Permasalahan hukum bersifat konseptual/normatif (fakta sudah jelas dan singkat), misalnya menjawab pertanyaan tafsir satu pasal.',
  },
];

export const LEGAL_OPINION_STAGE_TEMPLATES: Array<{
  id: LegalOpinionStageId;
  order: number;
  title: string;
  shortTitle: string;
}> = [
  {
    id: 'facts',
    order: 1,
    title: 'Membaca & Mengekstrak Fakta Hukum dari Dokumen/Input',
    shortTitle: 'Ekstrak Fakta',
  },
  {
    id: 'issues',
    order: 2,
    title: 'Identifikasi Isu Hukum (Legal Issues) & Inventarisasi Dasar Hukum',
    shortTitle: 'Isu & Dasar Hukum',
  },
  {
    id: 'analysis',
    order: 3,
    title: 'Verifikasi Status Keberlakuan Regulasi via JDIH / BPK Search Grounding...',
    shortTitle: 'Verifikasi JDIH/BPK',
  },
  {
    id: 'conclusion',
    order: 4,
    title: 'Penyusunan Kesimpulan & Rekomendasi Mitigasi Risiko ke Document Editor',
    shortTitle: 'Kesimpulan & Mitigasi',
  },
];

export function createInitialLegalOpinionStages(useWebGrounding = true): LegalOpinionStageItem[] {
  return LEGAL_OPINION_STAGE_TEMPLATES.map((t) => ({
    ...t,
    title:
      t.id === 'analysis' && !useWebGrounding
        ? 'Analisis Dokumen Internal (Mode Tertutup — Tanpa Pencarian Web)'
        : t.title,
    shortTitle: t.id === 'analysis' && !useWebGrounding ? 'Mode Tertutup' : t.shortTitle,
    status: 'pending',
  }));
}

export function extractLegalOpinionTitle(markdown: string): string {
  const m = (markdown || '').match(/^#\s+(.+)$/m);
  if (!m) return 'Pendapat Hukum (Legal Opinion)';
  return m[1].replace(/\*\*/g, '').replace(/\*/g, '').trim();
}

export function countLegalOpinionCitations(markdown: string): number {
  const matches = (markdown || '').match(/\[Sumber:\s*[^\]]+\]/gi);
  return matches ? matches.length : 0;
}

export function countLegalOpinionAnalysisWords(
  markdown: string,
  method?: LegalOpinionMethod
): number {
  const text = (markdown || '').replace(/\r\n/g, '\n');
  // FIRAC & CIRAC memakai Bagian IV. ANALISIS...; IRAC memakai Bagian III. ANALISIS...
  const primaryPattern =
    method === 'IRAC'
      ? /^\s*##\s+III\.\s+ANALISIS[^\n]*$/im
      : /^\s*##\s+IV\.\s+ANALISIS[^\n]*$/im;
  const fallbackPattern = /^\s*##\s+(?:IV|III)\.\s+ANALISIS[^\n]*$/im;

  const startMatch = text.match(primaryPattern) || text.match(fallbackPattern);
  if (!startMatch || startMatch.index === undefined) return 0;

  const isRomanIII = /^\s*##\s+III\./i.test(startMatch[0]);
  const afterStart = text.slice(startMatch.index + startMatch[0].length);
  const endMatch = afterStart.match(
    isRomanIII ? /^\s*##\s+(?:IV|V|VI)\./im : /^\s*##\s+(?:V|VI)\./im
  );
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

export const SAMPLE_LEGAL_OPINION_PROMPTS: Array<{
  title: string;
  summary: string;
  prompt: string;
}> = [
  {
    title: 'Kewenangan Penetapan Tarif Layanan BLUD RSUD',
    summary: 'Uji prosedur, regulasi terbaru & risiko temuan BPK',
    prompt:
      'Kami berencana menetapkan penyesuaian tarif layanan kesehatan pada RSUD berstatus BLUD melalui Keputusan Direktur RSUD tanpa Peraturan Bupati terlebih dahulu. Mohon buatkan Legal Opinion lengkap yang membedah kewenangan, prosedur, potensi risiko hukum & temuan BPK, serta opsi mitigasi yang aman secara hukum.',
  },
  {
    title: 'Sengketa Pembatalan Kerja Sama Pihak Ketiga (KSO)',
    summary: 'Bedah risiko gugatan perdata vs kewenangan PTUN',
    prompt:
      'Instansi daerah ingin memutus sepihak kontrak Kerja Sama Operasi (KSO) alat kesehatan dengan pihak swasta karena dugaan wanprestasi jadwal pengadaan, namun klausul force majeure dan denda keterlambatan tidak rinci di perjanjian. Mohon berikan analisis yuridis kritis, risiko gugatan, dan langkah hukum paling aman sebelum pemutusan kontrak.',
  },
  {
    title: 'Uji Keabsahan Diskresi Pejabat Saat Keadaan Darurat',
    summary: 'Telaah UU 30/2014 tentang Administrasi Pemerintahan',
    prompt:
      'Dalam situasi darurat kekosongan stok obat esensial di rumah sakit daerah, Kepala Dinas menerbitkan surat perintah penunjukan langsung darurat tanpa melalui proses e-katalog lengkap. Mohon susun Legal Opinion mengenai syarat sah diskresi, batas pertanggungjawaban pejabat, dan dokumentasi mitigasi hukum yang wajib dilengkapi.',
  },
];

const MARKER_REGEX = /\[\[(STAGE:(facts|issues|analysis|conclusion)|OPINION_DOC|CHAT_REPLY)\]\]/g;

export interface LegalOpinionStreamCallbacks {
  onStart?: (model: string) => void;
  onStage?: (stageId: LegalOpinionStageId) => void;
  onGrounding?: (payload: {
    sources: GroundedSourceItem[];
    mode: 'google-search' | 'quota-fallback' | 'closed-mode';
    notice?: string;
  }) => void;
  onOpinionChunk?: (fullOpinionMarkdown: string) => void;
  onChatChunk?: (fullChatText: string) => void;
  onDone?: (result: {
    model: string;
    opinionMarkdown: string;
    chatReply: string;
    hasOpinionUpdate: boolean;
    groundedSources: GroundedSourceItem[];
    groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode';
    groundingNotice?: string;
  }) => void;
  onError?: (message: string) => void;
}

/**
 * Mengonsumsi SSE streaming dari POST /v1/legal-opinion-stream dan memetakan
 * marker [[STAGE:*]], [[OPINION_DOC]], dan [[CHAT_REPLY]] secara real-time.
 */
export async function streamLegalOpinionConsultation(
  payload: LegalOpinionStreamRequest,
  callbacks: LegalOpinionStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/v1/legal-opinion-stream', {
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
      // Abaikan bila bukan JSON
    }
    throw new Error(errText);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');

  let sseBuffer = '';
  let rawStream = '';
  let usedModel = 'gemini-helium';
  let lastStageEmitted: LegalOpinionStageId | null = null;
  let lastOpinionEmitted = '';
  let lastChatEmitted = '';
  const groundedSourcesMap = new Map<string, GroundedSourceItem>();
  let groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode' =
    payload.useWebGrounding === false ? 'closed-mode' : 'google-search';
  let groundingNotice: string | undefined;

  const processAccumulated = () => {
    const matches: Array<{ index: number; end: number; tag: string; stageId?: LegalOpinionStageId }> = [];
    MARKER_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = MARKER_REGEX.exec(rawStream)) !== null) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        tag: m[1],
        stageId: m[2] as LegalOpinionStageId | undefined,
      });
    }

    if (matches.length === 0) {
      return;
    }

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextStart = i + 1 < matches.length ? matches[i + 1].index : rawStream.length;
      const segmentText = rawStream.slice(cur.end, nextStart);

      if (cur.stageId) {
        if (lastStageEmitted !== cur.stageId) {
          lastStageEmitted = cur.stageId;
          callbacks.onStage?.(cur.stageId);
        }
      } else if (cur.tag === 'OPINION_DOC') {
        const cleaned = segmentText
          .replace(/^\s*```markdown\s*/i, '')
          .replace(/^\s*```\s*/i, '')
          .replace(/\s*```\s*$/, '')
          .trimStart();
        if (cleaned !== lastOpinionEmitted) {
          lastOpinionEmitted = cleaned;
          callbacks.onOpinionChunk?.(cleaned);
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
          callbacks.onError?.(evt.message || 'Terjadi kesalahan saat memproses konsultasi.');
        } else if (evt.type === 'done') {
          if (evt.model) usedModel = evt.model;
          processAccumulated();
        }
      } catch {
        // Abaikan fragment JSON parsial
      }
    }
  }

  // Fallback jika AI merespons tanpa marker sama sekali
  const hasOpinionUpdate = lastOpinionEmitted.trim().length > 0;
  let finalChat = lastChatEmitted.trim();
  if (!hasOpinionUpdate && !finalChat && rawStream.trim().length > 0) {
    finalChat = rawStream.trim();
    callbacks.onChatChunk?.(finalChat);
  }

  callbacks.onDone?.({
    model: usedModel,
    opinionMarkdown: lastOpinionEmitted.trim(),
    chatReply: finalChat,
    hasOpinionUpdate,
    groundedSources: Array.from(groundedSourcesMap.values()),
    groundingMode,
    groundingNotice,
  });
}
