import {
  GroundedSourceItem,
  LegalConsultationChatMessage,
  LegalConsultationStreamRequest,
} from '../types';

export interface ConsultationStarterPrompt {
  title: string;
  category: string;
  summary: string;
  prompt: string;
}

export const STARTER_CONSULTATION_PROMPTS: ConsultationStarterPrompt[] = [
  {
    title: 'Kewenangan Penyesuaian Tarif BLUD RSUD',
    category: 'Keuangan & BLUD',
    summary: 'Batas kewenangan Direktur RSUD vs Peraturan Kepala Daerah serta risiko temuan BPK.',
    prompt:
      'RSUD berstatus BLUD berencana menyesuaikan tarif layanan pemeriksaan spesialis dengan Keputusan Direktur RSUD tanpa menunggu perubahan Peraturan Bupati. Bagaimana batas kewenangan hukumnya, risiko temuan BPK, dan langkah mitigasi yang aman?',
  },
  {
    title: 'Keabsahan Diskresi Pengadaan Darurat',
    category: 'Administrasi Pemerintahan',
    summary: 'Syarat sah diskresi pejabat menurut UU No. 30/2014 saat krisis obat atau bencana.',
    prompt:
      'Dalam kondisi kekosongan mendadak obat esensial di fasilitas kesehatan daerah, Kepala Dinas menerbitkan perintah pengadaan darurat di luar prosedur normal. Apa syarat sah diskresi menurut UU Administrasi Pemerintahan dan dokumen apa yang wajib disiapkan agar tidak menjadi temuan hukum?',
  },
  {
    title: 'Pemutusan Sepihak Kontrak KSO Swasta',
    category: 'Hukum Kontrak & Sengketa',
    summary: 'Risiko gugatan wanprestasi perdata vs sengketa TUN saat memutus kerja sama operasi.',
    prompt:
      'Mitra swasta dalam perjanjian Kerja Sama Operasi (KSO) alat laboratorium mengalami keterlambatan berulang, sementara klausul denda dan force majeure dalam kontrak kurang rinci. Bagaimana prosedur somasi, pemutusan kontrak, dan mitigasi risiko gugatan perdatanya?',
  },
  {
    title: 'Harmonisasi Raperda dengan UU Sektoral Terbaru',
    category: 'Perancangan Regulasi',
    summary: 'Penyesuaian norma kewenangan daerah pasca UU Kesehatan No. 17/2023 & PP 28/2024.',
    prompt:
      'Bagaimana langkah sistematis melakukan sinkronisasi antara Raperda penyelenggaraan layanan publik daerah yang disusun tahun sebelumnya dengan perubahan pembagian kewenangan dalam UU dan PP terbaru agar tidak berpotensi dibatalkan saat fasilitasi?',
  },
];

const DELIMITER_FULL = '---SARAN_LANJUTAN---';

/**
 * Memisahkan isi jawaban utama dari blok tersembunyi `---SARAN_LANJUTAN---`
 * dan mengekstrak daftar 3-4 saran tindak lanjut interaktif.
 */
export function parseConsultationReplyAndFollowUps(
  rawText: string,
  isFinal: boolean
): {
  visibleContent: string;
  followUpSuggestions: string[];
} {
  const normalized = (rawText || '').replace(/\r\n/g, '\n');
  const delimiterMatch = normalized.match(/\n?\s*---\s*SARAN_LANJUTAN\s*---\s*/i);

  if (!delimiterMatch || delimiterMatch.index === undefined) {
    // Selama streaming, sembunyikan prefiks delimiter parsial di ujung teks agar tidak berkedip
    let safeVisible = normalized;
    if (!isFinal) {
      const partialIdx = normalized.search(/\n?\s*-{1,3}\s*[A-Z_]{0,16}-*\s*$/);
      if (partialIdx !== -1 && normalized.slice(partialIdx).includes('-')) {
        safeVisible = normalized.slice(0, partialIdx);
      }
    }
    return {
      visibleContent: safeVisible.trimEnd(),
      followUpSuggestions: [],
    };
  }

  const visibleContent = normalized.slice(0, delimiterMatch.index).trimEnd();
  const afterDelimiter = normalized.slice(delimiterMatch.index + delimiterMatch[0].length);

  const lines = afterDelimiter.split('\n');
  const parseableLines = isFinal ? lines : lines.slice(0, -1);

  const suggestions: string[] = [];
  for (const line of parseableLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const itemMatch = trimmed.match(/^(?:[-*•]+|\d+[.)])\s+(.+)$/);
    if (!itemMatch) continue;
    let cleaned = itemMatch[1].trim();
    // Hapus kurung siku pembungkus bila model masih menyertakannya
    if (cleaned.startsWith('[') && cleaned.endsWith(']') && cleaned.length > 2) {
      cleaned = cleaned.slice(1, -1).trim();
    }
    if (cleaned.length >= 4 && !suggestions.includes(cleaned)) {
      suggestions.push(cleaned);
    }
    if (suggestions.length >= 4) break;
  }

  return {
    visibleContent,
    followUpSuggestions: suggestions,
  };
}

export function buildConsultationTranscriptMarkdown(
  messages: LegalConsultationChatMessage[]
): string {
  const todayStr = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const lines: string[] = [
    '# RISALAH & TRANSKRIP LEGAL CONSULTATION ROOM',
    '',
    '| Atribut Dokumen | Keterangan |',
    '| :--- | :--- |',
    '| **Platform** | ADHI LEXIA — Adhi Legal Expert & Intelligence Assistant |',
    `| **Tanggal Ekspor** | ${todayStr} |`,
    `| **Jumlah Pertukaran Pesan** | ${messages.length} pesan |`,
    '',
    '---',
    '',
  ];

  messages.forEach((msg, index) => {
    const speaker =
      msg.role === 'user'
        ? `PENGGUNA (${msg.timestamp})`
        : `SENIOR LEGAL & POLICY ADVISOR (${msg.timestamp})`;
    lines.push(`## ${index + 1}. ${speaker}`);
    lines.push('');

    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(
        `**Lampiran Dokumen:** ${msg.attachments.map((a) => a.name).join(', ')}`
      );
      lines.push('');
    }

    lines.push(msg.content.trim());
    lines.push('');

    if (msg.groundedSources && msg.groundedSources.length > 0) {
      lines.push('**Sumber Referensi Web Terverifikasi:**');
      msg.groundedSources.forEach((src) => {
        lines.push(`- [${src.title}](${src.uri})`);
      });
      lines.push('');
    }

    if (msg.followUpSuggestions && msg.followUpSuggestions.length > 0) {
      lines.push('**Saran Tindak Lanjut yang Ditawarkan:**');
      msg.followUpSuggestions.forEach((sug) => {
        lines.push(`- ${sug}`);
      });
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  });

  return lines.join('\n').trim();
}

export interface LegalConsultationStreamCallbacks {
  onStart?: (model: string) => void;
  onGrounding?: (payload: {
    sources: GroundedSourceItem[];
    mode: 'google-search' | 'quota-fallback' | 'closed-mode';
    notice?: string;
  }) => void;
  onChunk?: (parsed: { visibleContent: string; followUpSuggestions: string[] }) => void;
  onDone?: (result: {
    model: string;
    visibleContent: string;
    followUpSuggestions: string[];
    groundedSources: GroundedSourceItem[];
    groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode';
    groundingNotice?: string;
  }) => void;
  onError?: (message: string) => void;
}

export async function streamLegalConsultation(
  payload: LegalConsultationStreamRequest,
  callbacks: LegalConsultationStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/v1/legal-consultation-stream', {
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
  const groundedSourcesMap = new Map<string, GroundedSourceItem>();
  let groundingMode: 'google-search' | 'quota-fallback' | 'closed-mode' =
    payload.useWebGrounding === false ? 'closed-mode' : 'google-search';
  let groundingNotice: string | undefined;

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
          callbacks.onChunk?.(parseConsultationReplyAndFollowUps(rawStream, false));
        } else if (evt.type === 'error') {
          callbacks.onError?.(evt.message || 'Terjadi kesalahan saat memproses konsultasi.');
        } else if (evt.type === 'done') {
          if (evt.model) usedModel = evt.model;
        }
      } catch {
        // Abaikan fragment JSON parsial
      }
    }
  }

  const finalParsed = parseConsultationReplyAndFollowUps(rawStream, true);
  // Pastikan callback menerima teks akhir yang sudah bersih jika ada delimiter di akhir
  if (rawStream.includes(DELIMITER_FULL) || finalParsed.followUpSuggestions.length > 0) {
    callbacks.onChunk?.(finalParsed);
  }

  callbacks.onDone?.({
    model: usedModel,
    visibleContent: finalParsed.visibleContent,
    followUpSuggestions: finalParsed.followUpSuggestions,
    groundedSources: Array.from(groundedSourcesMap.values()),
    groundingMode,
    groundingNotice,
  });
}
