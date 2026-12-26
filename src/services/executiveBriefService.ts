import type {
  ExecutiveBriefCitationSummary,
  ExecutiveBriefData,
  ExecutiveBriefDecisionStatus,
  ExecutiveBriefModuleType,
  ExecutiveBriefRequest,
  ExecutiveBriefRiskItem,
} from '../types';

function cleanPlainText(raw: string): string {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_>#~]/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampText(text: string, maxLen: number): string {
  const cleaned = cleanPlainText(text);
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trimEnd()}…` : cleaned;
}

/**
 * Ekstraktor lokal deterministik sebagai cadangan instan bila endpoint AI
 * sedang padat sehingga ekspor Ringkasan Eksekutif 1 Halaman tetap dapat dipakai.
 */
export function buildLocalExecutiveBrief(params: {
  moduleType: ExecutiveBriefModuleType;
  documentMarkdown: string;
  contextLabel?: string;
  recipientTitle?: string;
  scorecardScore?: number | null;
  citationSummary?: ExecutiveBriefCitationSummary | null;
  notice?: string;
}): ExecutiveBriefData {
  const {
    moduleType,
    documentMarkdown,
    contextLabel,
    recipientTitle,
    scorecardScore,
    citationSummary,
    notice,
  } = params;

  const lines = documentMarkdown.split('\n');
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Perihal dari heading pertama
  const h1 = lines.find((l) => /^#\s+/.test(l.trim()));
  const perihal = clampText(
    h1 ? h1.replace(/^#+\s*/, '') : contextLabel || 'Ringkasan Analisis Yuridis',
    115
  );

  // Hitung keparahan kata kunci untuk menjaga konsistensi anti-kontradiksi
  const hasCriticalFlag =
    /\bKRITIS\b|TIDAK LAYAK|cacat formil|retroaktif|berlaku surut|dicabut/i.test(
      documentMarkdown
    ) ||
    (typeof scorecardScore === 'number' && scorecardScore < 60) ||
    Boolean(citationSummary && citationSummary.dicabut > 0);
  const hasMediumFlag =
    /\bSEDANG\b|revisi|penyesuaian|diubah sebagian/i.test(documentMarkdown) ||
    (typeof scorecardScore === 'number' && scorecardScore < 85);

  const rekomendasiKeputusan: ExecutiveBriefDecisionStatus = hasCriticalFlag
    ? 'DITUNDA UNTUK PENYEMPURNAAN'
    : hasMediumFlag
    ? 'SETUJUI DENGAN CATATAN REVISI'
    : 'LAYAK DITETAPKAN';

  // Ambil paragraf substansial pertama untuk intisari
  const paragraphs = lines
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 70 &&
        !l.startsWith('#') &&
        !l.startsWith('|') &&
        !l.startsWith('---') &&
        !/^[-*•]\s/.test(l) &&
        !/^>/.test(l)
    );
  const ringkasanEksekutif = clampText(
    paragraphs[0] ||
      'Dokumen hukum telah ditelaah terhadap kesesuaian asas pembentukan peraturan, hierarki norma sektoral, serta risiko hukum dan keuangan daerah.',
    380
  );

  // Ambil 3-4 bullet/poin penting sebagai temuan utama
  const bullets = lines
    .map((l) => l.trim())
    .filter((l) => /^([-*•]|\d+\.)\s+/.test(l))
    .map((l) => clampText(l.replace(/^([-*•]|\d+\.)\s+/, ''), 135))
    .filter((l) => l.length >= 25);

  const temuanUtama =
    bullets.length > 0
      ? bullets.slice(0, 4)
      : [
          'Ditemukan aspek substansi dan redaksional yang memerlukan penyelarasan terhadap ketentuan peraturan perundang-undangan lebih tinggi.',
          'Konsistensi norma antara batang tubuh, dasar hukum, dan lampiran perlu dipastikan sebelum penetapan resmi.',
          'Rekomendasi tindak lanjut wajib dilaksanakan secara prospektif dan akuntabel.',
        ];

  const risikoDanDampak: ExecutiveBriefRiskItem[] = [
    {
      level: hasCriticalFlag ? 'KRITIS' : hasMediumFlag ? 'SEDANG' : 'AMAN',
      title: 'Risiko Hukum & Pengujian Norma',
      impact: hasCriticalFlag
        ? 'Berpotensi menimbulkan pembatalan norma (MA), sengketa TUN (PTUN), atau cacat prosedural penetapan.'
        : 'Risiko pengujian norma relatif terkendali dengan catatan penyesuaian redaksi dan konsiderans.',
    },
    {
      level: /anggaran|bpk|tarif|pendapatan|ganda|double/i.test(documentMarkdown)
        ? hasCriticalFlag
          ? 'KRITIS'
          : 'SEDANG'
        : 'MINOR',
      title: 'Risiko Keuangan & Temuan Audit',
      impact: 'Perlu memastikan kejelasan sumber pembiayaan, pencegahan pendanaan ganda, dan kepatuhan tahun anggaran.',
    },
    {
      level: hasMediumFlag || hasCriticalFlag ? 'SEDANG' : 'AMAN',
      title: 'Dampak Layanan & Administrasi',
      impact: 'Keterbatasan teknis/SDM internal harus dimitigasi melalui rencana aksi perbaikan yang terukur dan tepat waktu.',
    },
  ];

  const catatanSitasiTerbaru = citationSummary
    ? `Pemeriksaan ${citationSummary.totalSitasi} sitasi regulasi pusat: ${citationSummary.dicabut} dicabut, ${citationSummary.diubah} diubah sebagian.`
    : 'Dasar hukum mengacu pada sitasi di dalam dokumen utama; mohon verifikasi pemutakhiran di peraturan.bpk.go.id / JDIH.';

  return {
    perihal,
    tujuan: recipientTitle?.trim() || 'Yth. Kepala Daerah / Pimpinan Instansi',
    klasifikasi: 'Nota Dinas Strategis — Bahan Keputusan Pimpinan',
    rekomendasiKeputusan,
    alasanKeputusanSingkat: hasCriticalFlag
      ? 'Terdapat temuan kritis/ketidaksesuaian regulasi yang berisiko hukum dan audit bila disahkan langsung.'
      : hasMediumFlag
      ? 'Substansi pokok dapat dilanjutkan setelah perbaikan catatan redaksional dan penyelarasan norma.'
      : 'Seluruh aspek formil dan materiil utama telah memenuhi standar kepatuhan hukum.',
    ringkasanEksekutif,
    skorKepatuhan: typeof scorecardScore === 'number' ? scorecardScore : null,
    temuanUtama,
    risikoDanDampak,
    opsiKeputusanPimpinan: [
      {
        opsi: hasCriticalFlag
          ? 'Tunda penetapan & lakukan penyempurnaan menyeluruh'
          : 'Proses penetapan dengan penyesuaian teknis terukur',
        implikasi: hasCriticalFlag
          ? 'Menekan risiko pembatalan norma, gugatan, serta temuan audit keuangan/administrasi.'
          : 'Menjaga kecepatan layanan publik sekaligus memastikan ketertiban hukum.',
        direkomendasikan: true,
      },
      {
        opsi: hasCriticalFlag
          ? 'Pengesahan langsung tanpa revisi (Tidak Direkomendasikan)'
          : 'Penundaan sementara untuk pendalaman lintas OPD',
        implikasi: hasCriticalFlag
          ? 'Membuka risiko hukum tinggi, ketidakpastian implementasi, dan potensi temuan BPK/APIP.'
          : 'Memperlambat implementasi kebijakan namun menambah ruang uji publik.',
        direkomendasikan: false,
      },
    ],
    rencanaTindakLanjut: [
      {
        step: 'Lakukan penyelarasan redaksi, dasar hukum, dan perbaikan pasal prioritas sesuai hasil telaahan.',
        owner: 'Biro/Bagian Hukum & OPD Pemrakarsa',
        timeline: '7 hari kerja',
      },
      {
        step: 'Verifikasi kesesuaian pembiayaan, tahun anggaran, dan status keberlakuan regulasi sektoral pusat.',
        owner: 'BPKAD / Inspektorat / Tim Teknis',
        timeline: '5 hari kerja',
      },
      {
        step: 'Ajukan kembali naskah hasil perbaikan untuk paraf koordinasi dan penetapan pimpinan.',
        owner: 'Sekretaris Daerah / Pimpinan',
        timeline: '14 hari kerja',
      },
    ],
    catatanSitasiTerbaru,
    tanggalDokumen: todayStr,
    sumberModul: moduleType,
    sourceMode: 'local-extracted',
    sourceNotice:
      notice ||
      'Ringkasan disusun dari ekstraksi langsung naskah (fallback lokal). Periksa dan sesuaikan teks sebelum didistribusikan kepada pimpinan.',
  };
}

/**
 * Memanggil endpoint AI untuk menyusun Ringkasan Eksekutif 1 Halaman yang tajam
 * khusus bagi pimpinan instansi dan kepala daerah, dengan fallback lokal otomatis.
 */
export async function generateExecutiveBrief(
  payload: ExecutiveBriefRequest,
  signal?: AbortSignal
): Promise<ExecutiveBriefData> {
  try {
    const resp = await fetch('/v1/executive-brief/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });

    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data?.success || !data?.brief) {
      throw new Error(data?.message || `HTTP ${resp.status}`);
    }

    return data.brief as ExecutiveBriefData;
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err;
    return buildLocalExecutiveBrief({
      moduleType: payload.moduleType,
      documentMarkdown: payload.documentMarkdown,
      contextLabel: payload.contextLabel,
      recipientTitle: payload.recipientTitle,
      scorecardScore: payload.scorecardScore,
      citationSummary: payload.citationSummary,
      notice:
        'Layanan AI sedang sibuk; ringkasan satu halaman disusun secara instan dari struktur naskah utama. Anda tetap dapat menyunting teks sebelum ekspor.',
    });
  }
}
