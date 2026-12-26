import { LegalConsultationChatMessage, LegalConsultationSession } from '../types';

export const CONSULTATION_HISTORY_STORAGE_KEY = 'adhi_lexia_consultation_history';

export type HistoryGroupKey =
  | 'Disematkan'
  | 'Hari Ini'
  | 'Kemarin'
  | '7 Hari Sebelumnya'
  | 'Sebelumnya';

export interface GroupedConsultationSessions {
  label: HistoryGroupKey;
  items: LegalConsultationSession[];
}

/**
 * Meringkas pesan pertama pengguna menjadi judul sesi 4-6 kata secara otomatis.
 */
export function generateConsultationTitle(
  firstUserText: string,
  attachmentNames: string[] = []
): string {
  const cleaned = (firstUserText || '')
    .replace(/[`*_#>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    if (attachmentNames.length > 0) {
      const baseName = attachmentNames[0].replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const words = baseName.split(/\s+/).filter(Boolean).slice(0, 5).join(' ');
      return words ? `Analisis ${words}` : 'Analisis Dokumen Hukum';
    }
    return 'Konsultasi Hukum Baru';
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 6) {
    return words.join(' ');
  }

  const sliceCount = Math.min(6, Math.max(4, words.length >= 6 ? 5 : words.length));
  return `${words.slice(0, sliceCount).join(' ')}...`;
}

/**
 * Membersihkan payload biner besar (seperti previewUrl data:image/...) sebelum disimpan ke localStorage
 * agar tidak melebihi batas kapasitas penyimpanan browser.
 */
export function sanitizeMessagesForStorage(
  messages: LegalConsultationChatMessage[]
): LegalConsultationChatMessage[] {
  return messages.map((msg) => ({
    ...msg,
    isStreaming: false,
    attachments: msg.attachments?.map((att) => ({
      name: att.name,
      size: att.size,
      type: att.type,
      isImage: att.isImage,
      // Jangan simpan data URL biner besar ke localStorage; cukup simpan metadata file
    })),
  }));
}

export function loadConsultationHistory(): LegalConsultationSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CONSULTATION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LegalConsultationSession =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages)
      )
      .map((item) => ({
        ...item,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
        isPinned: Boolean(item.isPinned),
        messages: sanitizeMessagesForStorage(item.messages),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.warn('[CONSULTATION-HISTORY] Gagal membaca riwayat dari localStorage:', err);
    return [];
  }
}

export function saveConsultationHistory(sessions: LegalConsultationSession[]): boolean {
  if (typeof window === 'undefined') return false;

  const sanitized: LegalConsultationSession[] = sessions
    .map((s) => ({
      ...s,
      messages: sanitizeMessagesForStorage(s.messages),
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const attemptSave = (list: LegalConsultationSession[]): boolean => {
    try {
      window.localStorage.setItem(CONSULTATION_HISTORY_STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  };

  if (attemptSave(sanitized)) return true;

  // Fallback jika kuota localStorage hampir penuh: pangkas sesi terlama yang tidak disematkan
  const trimmed = [...sanitized];
  while (trimmed.length > 1) {
    const unpinnedIdx = [...trimmed]
      .reverse()
      .findIndex((s) => !s.isPinned);
    if (unpinnedIdx === -1) {
      trimmed.pop();
    } else {
      const actualIdx = trimmed.length - 1 - unpinnedIdx;
      trimmed.splice(actualIdx, 1);
    }
    if (attemptSave(trimmed)) return true;
  }

  return false;
}

export function clearConsultationHistoryStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONSULTATION_HISTORY_STORAGE_KEY);
  } catch {
    // Abaikan error storage
  }
}

function getLocalDayStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function formatHistoryRelativeTime(ts: number): string {
  const todayStart = getLocalDayStart(Date.now());
  const targetDayStart = getLocalDayStart(ts);
  const diffDays = Math.round((todayStart - targetDayStart) / 86400000);

  if (diffDays === 0) {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  }
  if (diffDays === 1) {
    return 'Kemarin';
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(ts));
}

export function groupConsultationSessions(
  sessions: LegalConsultationSession[],
  searchQuery: string
): GroupedConsultationSessions[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? sessions.filter((session) => {
        if (session.title.toLowerCase().includes(q)) return true;
        return session.messages.some(
          (m) =>
            m.content.toLowerCase().includes(q) ||
            (m.attachments || []).some((att) => att.name.toLowerCase().includes(q))
        );
      })
    : sessions;

  const sorted = [...filtered].sort((a, b) => b.updatedAt - a.updatedAt);

  const pinned: LegalConsultationSession[] = [];
  const today: LegalConsultationSession[] = [];
  const yesterday: LegalConsultationSession[] = [];
  const last7Days: LegalConsultationSession[] = [];
  const earlier: LegalConsultationSession[] = [];

  const todayStart = getLocalDayStart(Date.now());

  for (const session of sorted) {
    if (session.isPinned) {
      pinned.push(session);
      continue;
    }
    const dayStart = getLocalDayStart(session.updatedAt);
    const diffDays = Math.floor((todayStart - dayStart) / 86400000);

    if (diffDays <= 0) {
      today.push(session);
    } else if (diffDays === 1) {
      yesterday.push(session);
    } else if (diffDays <= 7) {
      last7Days.push(session);
    } else {
      earlier.push(session);
    }
  }

  const groups: GroupedConsultationSessions[] = [];
  if (pinned.length > 0) groups.push({ label: 'Disematkan', items: pinned });
  if (today.length > 0) groups.push({ label: 'Hari Ini', items: today });
  if (yesterday.length > 0) groups.push({ label: 'Kemarin', items: yesterday });
  if (last7Days.length > 0) groups.push({ label: '7 Hari Sebelumnya', items: last7Days });
  if (earlier.length > 0) groups.push({ label: 'Sebelumnya', items: earlier });

  return groups;
}
