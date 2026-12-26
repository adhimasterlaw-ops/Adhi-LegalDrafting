export interface DevilAdvocateAuditRequest {
  moduleType: 'legal_opinion' | 'draft_analyzer';
  documentMarkdown: string;
  contextLabel?: string;
}

export interface DevilAdvocateAuditResponse {
  success: boolean;
  critiqueMarkdown: string;
  model: string;
  completedAt: string;
}

/**
 * Memeriksa apakah dokumen hasil analisis masih memiliki teks placeholder
 * yang menandakan proses AI belum selesai 100%.
 */
export function hasIncompleteDocumentPlaceholders(markdown: string): boolean {
  const text = (markdown || '').trim();
  if (!text) return true;
  return /menunggu\s+proses|sedang\s+menunggu\s+penyelesaian|akan\s+dirumuskan\s+otomatis\s+setelah\s+tahap\s+7|menunggu\s+pemrosesan\s+ulang\s+ai/i.test(
    text
  );
}

/**
 * Menjalankan uji ketahanan argumen hukum (Devil's Advocate / Red-Teaming)
 * terhadap naskah hasil analisis Legal Opinion atau Legislative Draft Analyzer.
 */
export async function runDevilAdvocateAudit(
  payload: DevilAdvocateAuditRequest,
  signal?: AbortSignal
): Promise<DevilAdvocateAuditResponse> {
  const response = await fetch('/v1/devil-advocate-audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    // Abaikan jika bukan JSON
  }

  if (!response.ok || !data?.success || !data?.critiqueMarkdown) {
    throw new Error(
      data?.message || `Gagal menjalankan uji kelemahan analisis (HTTP ${response.status}).`
    );
  }

  return data as DevilAdvocateAuditResponse;
}

export interface ApplyDevilAdvocateCorrectionsRequest {
  moduleType: 'legal_opinion' | 'draft_analyzer';
  documentMarkdown: string;
  critiqueMarkdown: string;
  contextLabel?: string;
}

export interface ApplyDevilAdvocateCorrectionsResponse {
  success: boolean;
  revisedMarkdown: string;
  model: string;
  completedAt: string;
}

/**
 * Menerapkan koreksi dan kalimat penguat dari hasil Uji Kelemahan Analisis
 * secara otomatis ke naskah utama dokumen.
 */
export async function applyDevilAdvocateCorrections(
  payload: ApplyDevilAdvocateCorrectionsRequest,
  signal?: AbortSignal
): Promise<ApplyDevilAdvocateCorrectionsResponse> {
  const response = await fetch('/v1/apply-devil-advocate-corrections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    // Abaikan jika bukan JSON
  }

  if (!response.ok || !data?.success || !data?.revisedMarkdown) {
    throw new Error(
      data?.message || `Gagal menerapkan koreksi ke naskah utama (HTTP ${response.status}).`
    );
  }

  return data as ApplyDevilAdvocateCorrectionsResponse;
}

