import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus,
  MessagesSquare,
  Sparkles,
  ArrowRight,
  Copy,
  Check,
  Scale,
  ClipboardList,
  Globe,
  Lock,
  ExternalLink,
  AlertTriangle,
  AlertCircle,
  FileText,
  Loader2,
  FileDown,
  ChevronDown,
  History,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  ConsultationBridgePayload,
  GroundedSourceItem,
  LegalConsultationChatMessage,
  LegalConsultationSession,
  LegalOpinionAttachment,
} from '../../types';
import {
  buildConsultationTranscriptMarkdown,
  STARTER_CONSULTATION_PROMPTS,
  streamLegalConsultation,
} from '../../services/legalConsultationRoomService';
import {
  clearConsultationHistoryStorage,
  generateConsultationTitle,
  loadConsultationHistory,
  sanitizeMessagesForStorage,
  saveConsultationHistory,
} from '../../services/consultationHistoryService';
import { exportToDocx, exportLegalOpinionToPdf } from '../../utils/documentExporter';
import { AdhiLexiaLogo } from '../AdhiLexiaLogo';
import { TwoTierChatInput } from '../TwoTierChatInput';
import { ConsultationHistoryDrawer } from './ConsultationHistoryDrawer';

const JUSTITIA_LOGO_URL = '/assets/aistudio/Justice__Small__854bff18.png';

interface LegalConsultationRoomWorkspaceProps {
  onForwardToModule: (payload: ConsultationBridgePayload) => void;
}

function formatClock(): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca berkas "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function highlightCitationsInText(text: string): string {
  return (text || '').replace(
    /(\[(?:Sumber|Perlu klarifikasi|Memerlukan verifikasi)[^\]]+\])/gi,
    '`$1`'
  );
}

export const LegalConsultationRoomWorkspace: React.FC<LegalConsultationRoomWorkspaceProps> = ({
  onForwardToModule,
}) => {
  const { theme, isLight } = useAppTheme();
  const [sessions, setSessions] = useState<LegalConsultationSession[]>(() =>
    loadConsultationHistory()
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [messages, setMessages] = useState<LegalConsultationChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [attachments, setAttachments] = useState<LegalOpinionAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [useWebGrounding, setUseWebGrounding] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState<'docx' | 'pdf' | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const sessionsRef = useRef<LegalConsultationSession[]>(sessions);
  const activeSessionIdRef = useRef<string | null>(activeSessionId);
  const streamingMessagesRef = useRef<{
    sessionId: string;
    messages: LegalConsultationChatMessage[];
  } | null>(null);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const commitSessions = (
    updater: (prev: LegalConsultationSession[]) => LegalConsultationSession[]
  ) => {
    const next = updater(sessionsRef.current).sort((a, b) => b.updatedAt - a.updatedAt);
    sessionsRef.current = next;
    setSessions(next);
    saveConsultationHistory(next);
  };

  const upsertSessionMessages = (
    sessionId: string,
    nextMessages: LegalConsultationChatMessage[],
    firstPromptText?: string,
    attachmentNames?: string[]
  ) => {
    const cleanMessages = sanitizeMessagesForStorage(nextMessages);
    const now = Date.now();
    commitSessions((prev) => {
      const idx = prev.findIndex((s) => s.id === sessionId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          updatedAt: now,
          messages: cleanMessages,
        };
        return updated;
      }
      const newSession: LegalConsultationSession = {
        id: sessionId,
        title: generateConsultationTitle(firstPromptText || '', attachmentNames),
        createdAt: now,
        updatedAt: now,
        isPinned: false,
        messages: cleanMessages,
      };
      return [newSession, ...prev];
    });
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(event.target as Node)
      ) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const placeholders: LegalOpinionAttachment[] = incoming.map((file, idx) => {
      const isImage =
        /^image\/(png|jpe?g|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
      return {
        id: `cr-att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: file.type || (isImage ? 'image/png' : 'application/octet-stream'),
        isImage,
        isExtracting: true,
      };
    });

    setAttachments((prev) => [...prev, ...placeholders].slice(0, 8));

    await Promise.all(
      incoming.map(async (file, idx) => {
        const targetId = placeholders[idx].id;
        const isImage = placeholders[idx].isImage;
        try {
          const dataUrl = await fileToDataUrl(file);
          const cleanBase64 = dataUrl.replace(/^data:[^;]+;base64,/, '');

          if (isImage) {
            setAttachments((prev) =>
              prev.map((item) =>
                item.id === targetId
                  ? {
                      ...item,
                      previewUrl: dataUrl,
                      base64Data: cleanBase64,
                      isExtracting: false,
                    }
                  : item
              )
            );
            return;
          }

          if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) {
            const text = await file.text();
            setAttachments((prev) =>
              prev.map((item) =>
                item.id === targetId
                  ? {
                      ...item,
                      extractedText: text.trim(),
                      base64Data: cleanBase64,
                      isExtracting: false,
                    }
                  : item
              )
            );
            return;
          }

          const resp = await fetch('/v1/extract-document-text', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              fileType: file.type || 'application/octet-stream',
              fileBase64: dataUrl,
            }),
          });
          const data = await resp.json();
          if (!resp.ok || !data?.success) {
            throw new Error(data?.message || 'Gagal membaca dokumen.');
          }
          setAttachments((prev) =>
            prev.map((item) =>
              item.id === targetId
                ? {
                    ...item,
                    extractedText: data.text || '',
                    base64Data: cleanBase64,
                    isExtracting: false,
                  }
                : item
            )
          );
        } catch (err: any) {
          setAttachments((prev) =>
            prev.map((item) =>
              item.id === targetId
                ? {
                    ...item,
                    isExtracting: false,
                    extractError: err?.message || 'Gagal memproses berkas.',
                  }
                : item
            )
          );
        }
      })
    );
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsStreaming(false);

    const activeStream = streamingMessagesRef.current;
    if (activeStream) {
      const finalized = activeStream.messages.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              content:
                m.content ||
                'Konsultasi dihentikan oleh pengguna. Silakan ajukan pertanyaan baru atau lanjutkan diskusi.',
            }
          : m
      );
      streamingMessagesRef.current = null;
      if (activeSessionIdRef.current === activeStream.sessionId) {
        setMessages(finalized);
      }
      upsertSessionMessages(activeStream.sessionId, finalized);
      return;
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              content:
                m.content ||
                'Konsultasi dihentikan oleh pengguna. Silakan ajukan pertanyaan baru atau lanjutkan diskusi.',
            }
          : m
      )
    );
  };

  const handleReset = () => {
    if (abortRef.current) {
      handleStop();
    }
    activeSessionIdRef.current = null;
    setActiveSessionId(null);
    setMessages([]);
    setInputValue('');
    setAttachments([]);
    setIsStreaming(false);
    setErrorMsg(null);
    setIsExportOpen(false);
  };

  const handleSelectSession = (sessionId: string) => {
    if (abortRef.current) {
      handleStop();
    }
    const target = sessionsRef.current.find((s) => s.id === sessionId);
    if (!target) return;

    activeSessionIdRef.current = target.id;
    setActiveSessionId(target.id);
    setMessages(target.messages);
    setInputValue('');
    setAttachments([]);
    setErrorMsg(null);
    setIsExportOpen(false);
  };

  const handleTogglePinSession = (sessionId: string) => {
    commitSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, isPinned: !s.isPinned } : s))
    );
  };

  const handleRenameSession = (sessionId: string, newTitle: string) => {
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    commitSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title: cleaned } : s))
    );
  };

  const handleDeleteSession = (sessionId: string) => {
    commitSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionIdRef.current === sessionId) {
      activeSessionIdRef.current = null;
      setActiveSessionId(null);
      setMessages([]);
      setErrorMsg(null);
    }
  };

  const handleClearAllHistory = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    streamingMessagesRef.current = null;
    sessionsRef.current = [];
    setSessions([]);
    clearConsultationHistoryStorage();
    activeSessionIdRef.current = null;
    setActiveSessionId(null);
    setMessages([]);
    setIsStreaming(false);
    setErrorMsg(null);
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText !== undefined ? overrideText : inputValue).trim();
    const readyAttachments = attachments.filter((a) => !a.isExtracting && !a.extractError);

    if ((!textToSend && readyAttachments.length === 0) || isStreaming) return;

    setErrorMsg(null);
    if (overrideText === undefined) {
      setInputValue('');
    }
    const outgoingAttachments = [...readyAttachments];
    setAttachments([]);

    const targetSessionId =
      activeSessionIdRef.current ||
      `cr-sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (!activeSessionIdRef.current) {
      activeSessionIdRef.current = targetSessionId;
      setActiveSessionId(targetSessionId);
    }

    const userMsgId = `cr-u-${Date.now()}`;
    const aiMsgId = `cr-a-${Date.now() + 1}`;
    const timeStr = formatClock();

    const userMsg: LegalConsultationChatMessage = {
      id: userMsgId,
      role: 'user',
      content: textToSend || 'Mohon analisis dokumen hukum yang saya lampirkan.',
      timestamp: timeStr,
      attachments: outgoingAttachments.map((a) => ({
        name: a.name,
        size: a.size,
        type: a.type,
        isImage: a.isImage,
        previewUrl: a.previewUrl,
      })),
    };

    const aiPlaceholder: LegalConsultationChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      content: '',
      followUpSuggestions: [],
      timestamp: timeStr,
      isStreaming: true,
      groundingMode: useWebGrounding ? 'google-search' : 'closed-mode',
    };

    const historyForRequest = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let liveMessages: LegalConsultationChatMessage[] = [...messages, userMsg, aiPlaceholder];
    const syncVisibleIfActive = (updated: LegalConsultationChatMessage[]) => {
      liveMessages = updated;
      streamingMessagesRef.current = { sessionId: targetSessionId, messages: updated };
      if (activeSessionIdRef.current === targetSessionId) {
        setMessages(updated);
      }
    };

    syncVisibleIfActive(liveMessages);
    upsertSessionMessages(
      targetSessionId,
      liveMessages,
      textToSend,
      outgoingAttachments.map((a) => a.name)
    );
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamLegalConsultation(
        {
          query: userMsg.content,
          messages: historyForRequest,
          attachments: outgoingAttachments.map((a) => ({
            name: a.name,
            type: a.type,
            isImage: a.isImage,
            extractedText: a.extractedText,
            base64Data: a.base64Data,
          })),
          useWebGrounding,
        },
        {
          onStart: (model) => {
            syncVisibleIfActive(
              liveMessages.map((m) => (m.id === aiMsgId ? { ...m, modelUsed: model } : m))
            );
          },
          onGrounding: ({ sources, mode, notice }) => {
            syncVisibleIfActive(
              liveMessages.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      groundedSources: sources,
                      groundingMode: mode,
                      groundingNotice: notice,
                    }
                  : m
              )
            );
          },
          onChunk: ({ visibleContent, followUpSuggestions }) => {
            syncVisibleIfActive(
              liveMessages.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      content: visibleContent,
                      followUpSuggestions,
                    }
                  : m
              )
            );
          },
          onDone: ({
            model,
            visibleContent,
            followUpSuggestions,
            groundedSources,
            groundingMode,
            groundingNotice,
          }) => {
            const finalized = liveMessages.map((m) =>
              m.id === aiMsgId
                ? {
                    ...m,
                    isStreaming: false,
                    modelUsed: model,
                    content: visibleContent || m.content,
                    followUpSuggestions,
                    groundedSources: groundedSources.length
                      ? groundedSources
                      : m.groundedSources,
                    groundingMode,
                    groundingNotice: groundingNotice || m.groundingNotice,
                  }
                : m
            );
            syncVisibleIfActive(finalized);
            upsertSessionMessages(targetSessionId, finalized);
            streamingMessagesRef.current = null;
          },
          onError: (msg) => {
            setErrorMsg(msg);
          },
        },
        controller.signal
      );
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        const msg = err?.message || 'Gagal terhubung ke server Legal Consultation Room.';
        setErrorMsg(msg);
        const errored = liveMessages.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                isStreaming: false,
                content:
                  m.content ||
                  `Maaf, terjadi kendala saat memproses konsultasi (${msg}). Silakan coba kirim ulang.`,
              }
            : m
        );
        syncVisibleIfActive(errored);
        upsertSessionMessages(targetSessionId, errored);
        streamingMessagesRef.current = null;
      }
    } finally {
      abortRef.current = null;
      streamingMessagesRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleCopyAnswer = async (msg: LegalConsultationChatMessage) => {
    if (!msg.content.trim()) return;
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msg.id ? null : prev));
      }, 2200);
    } catch {
      setErrorMsg('Gagal menyalin jawaban ke clipboard.');
    }
  };

  const handleForwardMessage = (
    target: 'legal-opinion' | 'telaahan-staf',
    focalMessage: LegalConsultationChatMessage
  ) => {
    // Kumpulkan konteks diskusi lengkap hingga jawaban yang dipilih agar utuh saat diformalkan
    const idx = messages.findIndex((m) => m.id === focalMessage.id);
    const sliceMessages = idx >= 0 ? messages.slice(0, idx + 1) : messages;
    const transcriptText = buildConsultationTranscriptMarkdown(sliceMessages);
    const stamp = new Date().toISOString().slice(0, 10);

    const promptText =
      target === 'legal-opinion'
        ? 'Mohon formalkan seluruh konteks diskusi dan analisis dari Legal Consultation Room pada lampiran menjadi dokumen resmi Pendapat Hukum (Legal Opinion) yang lengkap, sistematis, dan siap cetak.'
        : 'Mohon formalkan seluruh konteks diskusi dan analisis dari Legal Consultation Room pada lampiran menjadi naskah resmi Telaahan Staf siap cetak sesuai Permendagri No. 1/2023 dan Perbup Badung No. 71/2024.';

    onForwardToModule({
      nonce: Date.now(),
      target,
      referenceFileName: `Diskusi_Legal_Consultation_Room_${stamp}.txt`,
      transcriptText,
      promptText,
    });
  };

  const handleExportSession = async (format: 'docx' | 'pdf') => {
    if (messages.length === 0 || isExporting) return;
    setIsExportOpen(false);
    setIsExporting(format);
    try {
      const md = buildConsultationTranscriptMarkdown(messages);
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === 'docx') {
        await exportToDocx(md, {
          filename: `Risalah_Legal_Consultation_Room_${stamp}.docx`,
          documentCategory: 'legal_opinion',
          logoUrl: JUSTITIA_LOGO_URL,
          headerTitle: 'RISALAH KONSULTASI HUKUM & KEBIJAKAN',
          headerSubtitle: 'ADHI LEXIA • LEGAL CONSULTATION ROOM',
          headerBasis: 'Senior Legal & Policy Advisor • Citation-Grounded Consultation',
          runningHeader: 'ADHI LEXIA • LEGAL CONSULTATION ROOM',
        });
      } else {
        await exportLegalOpinionToPdf(md, {
          filename: `Risalah_Legal_Consultation_Room_${stamp}.pdf`,
          logoUrl: JUSTITIA_LOGO_URL,
          headerTitle: 'RISALAH KONSULTASI HUKUM & KEBIJAKAN',
          headerSubtitle: 'ADHI LEXIA • LEGAL CONSULTATION ROOM',
          headerBasis: 'Senior Legal & Policy Advisor • Citation-Grounded Consultation',
          footerLabel: 'ADHI LEXIA — Legal Consultation Room',
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || `Gagal mengekspor obrolan ke .${format}`);
    } finally {
      setIsExporting(null);
    }
  };

  const hasCompletedMessages = messages.some((m) => m.content.trim().length > 0);

  return (
    <div
      className={`w-full mx-auto transition-[max-width] duration-200 ${
        isHistoryOpen ? 'max-w-6xl' : 'max-w-4xl'
      }`}
    >
      <div
        className={`relative rounded-2xl border shadow-xl flex flex-row overflow-hidden min-h-[660px] lg:h-[calc(100vh-148px)] lg:max-h-[940px] transition-colors duration-200 ${
          isLight
            ? 'bg-white border-slate-300 shadow-slate-200/80'
            : theme === 'amber-crimson'
            ? 'bg-[#121622] border-[#3B2836]'
            : 'bg-slate-900/95 border-slate-800'
        }`}
      >
        <ConsultationHistoryDrawer
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onNewSession={handleReset}
          onTogglePin={handleTogglePinSession}
          onRenameSession={handleRenameSession}
          onDeleteSession={handleDeleteSession}
          onClearAllHistory={handleClearAllHistory}
        />

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Top Consultation Room Header */}
          <div
            className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-3 shrink-0 transition-colors ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : theme === 'amber-crimson'
                ? 'bg-[#17121E] border-[#3B2836]'
                : 'bg-slate-950/75 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/60 border-rose-500/40 text-amber-300'
                    : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                }`}
              >
                <MessagesSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  className={`text-sm font-bold truncate ${
                    isLight ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  Legal Consultation Room
                </h2>
                <p
                  className={`text-[11px] truncate ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Senior Legal &amp; Policy Advisor · Diskusi Hukum Interaktif
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Optional Export Session Dropdown (.docx / .pdf) */}
              <div className="relative" ref={exportDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsExportOpen((prev) => !prev)}
                  disabled={!hasCompletedMessages || isStreaming || isExporting !== null}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isLight
                      ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                      : theme === 'amber-crimson'
                      ? 'bg-[#1D1827] hover:bg-rose-950/60 text-slate-200 border-[#4A2536]'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                  title="Ekspor risalah percakapan ke Word (.docx) atau PDF (.pdf)"
                >
                  {isExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileDown className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Ekspor Obrolan</span>
                  <ChevronDown className="w-3 h-3 opacity-75" />
                </button>

                {isExportOpen && (
                  <div
                    className={`absolute right-0 mt-1.5 w-48 rounded-xl border shadow-xl py-1 z-30 ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-800'
                        : theme === 'amber-crimson'
                        ? 'bg-[#191321] border-[#4A2536] text-slate-100'
                        : 'bg-slate-900 border-slate-700 text-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleExportSession('docx')}
                      className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                        isLight ? 'hover:bg-emerald-50' : 'hover:bg-slate-800'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Ekspor Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportSession('pdf')}
                      className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                        isLight ? 'hover:bg-emerald-50' : 'hover:bg-slate-800'
                      }`}
                    >
                      <FileDown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>Ekspor PDF (.pdf)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* History / Riwayat Drawer Toggle Button */}
              <button
                type="button"
                onClick={() => setIsHistoryOpen((prev) => !prev)}
                aria-expanded={isHistoryOpen}
                aria-label="Buka atau tutup riwayat percakapan"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isHistoryOpen
                    ? isLight
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : theme === 'amber-crimson'
                      ? 'bg-rose-950/60 text-amber-200 border-rose-500/50'
                      : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/50'
                    : isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                    : theme === 'amber-crimson'
                    ? 'bg-[#1D1827] hover:bg-rose-950/60 text-slate-200 border-[#4A2536]'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
                title="Buka / Tutup Panel Riwayat Konsultasi"
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Riwayat</span>
                {sessions.length > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                      isLight
                        ? 'bg-emerald-100 text-emerald-800'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-900/80 text-amber-200'
                        : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {sessions.length}
                  </span>
                )}
              </button>

              {/* + Percakapan Baru Button */}
              <button
                type="button"
                onClick={handleReset}
                disabled={messages.length === 0 && !inputValue && attachments.length === 0}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isLight
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-700 hover:bg-rose-600 text-amber-50 border-rose-600'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                }`}
                title="Mulai sesi obrolan hukum baru"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Percakapan Baru</span>
              </button>
            </div>
          </div>

        {/* Center Chat Stream / Empty Welcome State */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="min-h-full flex flex-col items-center justify-center py-4 space-y-7 max-w-3xl mx-auto">
              {/* Greeting Hero */}
              <div className="text-center space-y-3 max-w-xl mx-auto">
                <div className="flex justify-center">
                  <AdhiLexiaLogo size={54} />
                </div>
                <h3
                  className={`text-lg sm:text-xl font-bold tracking-tight ${
                    isLight ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  Selamat Datang di Legal Consultation Room
                </h3>
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Diskusikan persoalan hukum, regulasi, tata kelola pemerintahan, atau analisis
                  dokumen secara bebas dan mendalam
                </p>
              </div>

              {/* 4 Clickable Starter Prompt Cards */}
              <div className="w-full space-y-2.5">
                <div
                  className={`text-[11px] font-semibold px-0.5 ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Pilih topik pemantik diskusi atau ketik langsung di bawah:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_CONSULTATION_PROMPTS.map((item, idx) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleSend(item.prompt)}
                      className={`text-left p-4 rounded-xl border transition-all duration-150 cursor-pointer group flex flex-col justify-between gap-2.5 ${
                        isLight
                          ? 'bg-slate-50/90 hover:bg-emerald-50/80 border-slate-200 hover:border-emerald-300'
                          : theme === 'amber-crimson'
                          ? 'bg-[#171B2A] hover:bg-rose-950/35 border-[#3B2836] hover:border-rose-500/50'
                          : 'bg-slate-950/60 hover:bg-slate-800/80 border-slate-800 hover:border-emerald-500/45'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div
                          className={`text-[10.5px] font-semibold flex items-center gap-1.5 ${
                            isLight
                              ? 'text-emerald-700'
                              : theme === 'amber-crimson'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                          }`}
                        >
                          <span className="font-mono tabular-nums">0{idx + 1}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                        </div>
                        <div
                          className={`text-xs sm:text-[13px] font-bold leading-snug ${
                            isLight
                              ? 'text-slate-900 group-hover:text-emerald-950'
                              : 'text-slate-100 group-hover:text-white'
                          }`}
                        >
                          {item.title}
                        </div>
                        <p
                          className={`text-[11px] leading-relaxed ${
                            isLight ? 'text-slate-600' : 'text-slate-400'
                          }`}
                        >
                          {item.summary}
                        </p>
                      </div>
                      <div
                        className={`flex items-center gap-1 text-[11px] font-semibold ${
                          isLight
                            ? 'text-emerald-700'
                            : theme === 'amber-crimson'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        <span>Mulai diskusi</span>
                        <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`text-[10.5px] font-semibold mb-1.5 px-1 flex items-center gap-1.5 ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    <span>{isUser ? 'Anda' : 'ADHI Senior Legal & Policy Advisor'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{msg.timestamp}</span>
                    {!isUser && msg.modelUsed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="opacity-80">{msg.modelUsed}</span>
                      </>
                    )}
                  </div>

                  {isUser ? (
                    <div
                      className={`max-w-[88%] sm:max-w-[80%] rounded-2xl rounded-tr-sm px-4 py-3 text-xs sm:text-[13px] leading-relaxed border shadow-xs ${
                        isLight
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : theme === 'amber-crimson'
                          ? 'bg-rose-900/80 text-rose-50 border-rose-700/50'
                          : 'bg-emerald-900/75 text-emerald-50 border-emerald-600/40'
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {msg.attachments.map((att, idx) => (
                            <div
                              key={`${msg.id}-att-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/20 text-[10.5px] font-medium"
                            >
                              {att.isImage && att.previewUrl ? (
                                <img
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="w-5 h-5 rounded object-cover"
                                />
                              ) : (
                                <FileText className="w-3 h-3 shrink-0" />
                              )}
                              <span className="max-w-[160px] truncate">{att.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="w-full min-w-0 space-y-2.5">
                      <div
                        className={`w-full min-w-0 rounded-2xl rounded-tl-sm px-4 sm:px-5 py-4 text-xs sm:text-[13.5px] border shadow-xs overflow-hidden ${
                          isLight
                            ? 'bg-white border-slate-200 text-slate-800'
                            : theme === 'amber-crimson'
                            ? 'bg-[#171B2A] border-[#3B2836] text-slate-100'
                            : 'bg-slate-950/75 border-slate-800 text-slate-100'
                        }`}
                      >
                        {msg.content ? (
                          <div
                            className={`min-w-0 space-y-2.5 leading-relaxed break-words [overflow-wrap:anywhere] [&_h1]:text-base [&_h1]:font-bold [&_h1]:mt-3 [&_h1]:mb-1.5 [&_h2]:text-sm [&_h2]:font-bold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-[13px] [&_h3]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_strong]:font-bold [&_blockquote]:px-3 [&_blockquote]:py-2 [&_blockquote]:rounded-lg [&_blockquote]:my-2 ${
                              isLight
                                ? '[&_h1]:text-slate-900 [&_h2]:text-emerald-900 [&_h3]:text-emerald-800 [&_blockquote]:bg-slate-50 [&_blockquote]:border [&_blockquote]:border-slate-200'
                                : theme === 'amber-crimson'
                                ? '[&_h1]:text-amber-200 [&_h2]:text-amber-300 [&_h3]:text-rose-200 [&_blockquote]:bg-[#111421] [&_blockquote]:border [&_blockquote]:border-[#3B2836]'
                                : '[&_h1]:text-white [&_h2]:text-emerald-300 [&_h3]:text-emerald-200 [&_blockquote]:bg-slate-900/90 [&_blockquote]:border [&_blockquote]:border-slate-700'
                            }`}
                          >
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                table: ({ ...props }) => (
                                  <div
                                    className={`my-3 w-full max-w-full overflow-x-auto rounded-xl border ${
                                      isLight
                                        ? 'border-slate-200 bg-white'
                                        : theme === 'amber-crimson'
                                        ? 'border-[#3B2836] bg-[#121622]'
                                        : 'border-slate-800 bg-slate-900/50'
                                    }`}
                                  >
                                    <table
                                      className="w-full min-w-[460px] border-collapse text-xs text-left"
                                      {...props}
                                    />
                                  </div>
                                ),
                                th: ({ ...props }) => (
                                  <th
                                    className={`px-3 py-2 font-bold align-top break-words whitespace-normal border-b border-r last:border-r-0 ${
                                      isLight
                                        ? 'bg-slate-100 text-slate-900 border-slate-200'
                                        : theme === 'amber-crimson'
                                        ? 'bg-[#201628] text-amber-200 border-[#3B2836]'
                                        : 'bg-slate-900 text-emerald-200 border-slate-700'
                                    }`}
                                    {...props}
                                  />
                                ),
                                td: ({ ...props }) => (
                                  <td
                                    className={`px-3 py-2 align-top leading-relaxed break-words whitespace-normal border-b border-r last:border-r-0 ${
                                      isLight
                                        ? 'border-slate-200 text-slate-800'
                                        : theme === 'amber-crimson'
                                        ? 'border-[#3B2836] text-slate-200'
                                        : 'border-slate-800 text-slate-200'
                                    }`}
                                    {...props}
                                  />
                                ),
                                code: ({ className, children, ...props }) => {
                                  const isBlock = Boolean(className);
                                  if (isBlock) {
                                    return (
                                      <code
                                        className={`block w-full overflow-x-auto rounded-lg p-3 text-[11.5px] font-mono ${
                                          isLight
                                            ? 'bg-slate-100 text-slate-800 border border-slate-200'
                                            : 'bg-slate-900 text-slate-200 border border-slate-700'
                                        } ${className || ''}`}
                                        {...props}
                                      >
                                        {children}
                                      </code>
                                    );
                                  }
                                  return (
                                    <code
                                      className={`inline-block max-w-full whitespace-normal break-words align-baseline px-1.5 py-0.5 rounded text-[11px] font-sans font-semibold border ${
                                        isLight
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : theme === 'amber-crimson'
                                          ? 'bg-rose-950/70 text-amber-200 border-rose-500/40'
                                          : 'bg-slate-800 text-cyan-300 border-slate-700'
                                      }`}
                                      {...props}
                                    >
                                      {children}
                                    </code>
                                  );
                                },
                                a: ({ ...props }) => (
                                  <a
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`underline underline-offset-2 break-words ${
                                      isLight
                                        ? 'text-emerald-700 hover:text-emerald-900'
                                        : theme === 'amber-crimson'
                                        ? 'text-amber-300 hover:text-amber-200'
                                        : 'text-cyan-300 hover:text-cyan-200'
                                    }`}
                                    {...props}
                                  />
                                ),
                              }}
                            >
                              {highlightCitationsInText(msg.content)}
                            </ReactMarkdown>
                          </div>
                        ) : msg.isStreaming ? (
                          <div
                            className={`flex items-center gap-2 text-xs italic ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}
                          >
                            <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-500" />
                            <span>
                              Senior Legal &amp; Policy Advisor sedang menyusun analisis hukum
                              komprehensif...
                            </span>
                          </div>
                        ) : null}

                        {/* Grounded Web Sources */}
                        {msg.groundedSources && msg.groundedSources.length > 0 && (
                          <div
                            className={`mt-3.5 pt-3 border-t space-y-1.5 ${
                              isLight
                                ? 'border-slate-200'
                                : theme === 'amber-crimson'
                                ? 'border-[#3B2836]'
                                : 'border-slate-800'
                            }`}
                          >
                            <div
                              className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
                                isLight
                                  ? 'text-emerald-800'
                                  : theme === 'amber-crimson'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                              }`}
                            >
                              <Globe className="w-3 h-3 shrink-0" />
                              <span>Sumber Regulasi Terverifikasi (JDIH / BPK)</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.groundedSources.map((src: GroundedSourceItem, sIdx) => (
                                <a
                                  key={`${msg.id}-src-${sIdx}`}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-medium transition-colors max-w-full ${
                                    isLight
                                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : theme === 'amber-crimson'
                                      ? 'bg-rose-950/50 hover:bg-rose-900/60 text-amber-200 border-rose-500/35'
                                      : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-slate-700'
                                  }`}
                                  title={src.uri}
                                >
                                  <span className="truncate max-w-[220px]">{src.title}</span>
                                  {src.domain && (
                                    <span className="opacity-70 text-[9.5px] shrink-0">
                                      ({src.domain})
                                    </span>
                                  )}
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Grounding Mode Notice */}
                        {(msg.groundingMode === 'quota-fallback' ||
                          msg.groundingMode === 'closed-mode') &&
                          msg.groundingNotice && (
                            <div
                              className={`mt-3 px-2.5 py-1.5 rounded-lg border text-[10.5px] flex items-start gap-1.5 ${
                                msg.groundingMode === 'closed-mode'
                                  ? isLight
                                    ? 'bg-slate-100 border-slate-300 text-slate-800'
                                    : 'bg-slate-900 border-amber-500/40 text-amber-200'
                                  : isLight
                                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                                  : 'bg-amber-950/40 border-amber-500/35 text-amber-200'
                              }`}
                            >
                              {msg.groundingMode === 'closed-mode' ? (
                                <Lock className="w-3 h-3 mt-0.5 shrink-0 text-amber-500" />
                              ) : (
                                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                              )}
                              <span className="leading-snug">{msg.groundingNotice}</span>
                            </div>
                          )}

                        {/* Cross-Module Action Bar (Copy & Forward to Official Documents) */}
                        {!msg.isStreaming && msg.content.trim().length > 0 && (
                          <div
                            className={`mt-3.5 pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
                              isLight
                                ? 'border-slate-200/90'
                                : theme === 'amber-crimson'
                                ? 'border-[#3B2836]'
                                : 'border-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleCopyAnswer(msg)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                copiedMsgId === msg.id
                                  ? isLight
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                                  : isLight
                                  ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                  : theme === 'amber-crimson'
                                  ? 'bg-[#121622] hover:bg-[#1E2336] text-slate-300 border-[#3B2836]'
                                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedMsgId === msg.id ? 'Tersalin' : 'Salin Jawaban'}</span>
                            </button>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10.5px] font-medium mr-0.5 hidden sm:inline ${
                                  isLight ? 'text-slate-500' : 'text-slate-400'
                                }`}
                              >
                                Lanjutkan ke Dokumen Resmi:
                              </span>
                              <button
                                type="button"
                                onClick={() => handleForwardMessage('legal-opinion', msg)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                  isLight
                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : theme === 'amber-crimson'
                                    ? 'bg-rose-950/50 hover:bg-rose-900/70 text-amber-200 border-rose-500/45'
                                    : 'bg-emerald-950/55 hover:bg-emerald-900/70 text-emerald-300 border-emerald-500/45'
                                }`}
                                title="Formalisasikan konteks diskusi ini menjadi dokumen Legal Opinion resmi"
                              >
                                <Scale className="w-3.5 h-3.5 shrink-0" />
                                <span>Jadikan Legal Opinion</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleForwardMessage('telaahan-staf', msg)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                  isLight
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                    : theme === 'amber-crimson'
                                    ? 'bg-[#201628] hover:bg-rose-950/60 text-rose-200 border-[#5B2E43]'
                                    : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/40'
                                }`}
                                title="Formalisasikan konteks diskusi ini menjadi naskah Telaahan Staf resmi"
                              >
                                <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                                <span>Jadikan Telaahan Staf</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Interactive Follow-Up Suggestion Chips */}
                      {!msg.isStreaming &&
                        msg.followUpSuggestions &&
                        msg.followUpSuggestions.length > 0 && (
                          <div className="pl-1 space-y-1.5">
                            <div
                              className={`text-[10.5px] font-semibold flex items-center gap-1.5 ${
                                isLight
                                  ? 'text-emerald-800'
                                  : theme === 'amber-crimson'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                              }`}
                            >
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>Saran Pertanyaan &amp; Klarifikasi Lanjutan:</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {msg.followUpSuggestions.map((suggestion, sIdx) => (
                                <button
                                  key={`${msg.id}-followup-${sIdx}`}
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={() => handleSend(suggestion)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11.5px] font-medium text-left transition-all duration-150 cursor-pointer disabled:opacity-45 ${
                                    isLight
                                      ? 'bg-emerald-50/75 hover:bg-emerald-100 text-emerald-900 border-emerald-200 hover:border-emerald-400 shadow-2xs'
                                      : theme === 'amber-crimson'
                                      ? 'bg-[#191321] hover:bg-rose-950/70 text-amber-100 border-[#4A2536] hover:border-rose-400/70'
                                      : 'bg-slate-900 hover:bg-emerald-950/65 text-slate-200 hover:text-emerald-200 border-slate-700 hover:border-emerald-500/60'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3 shrink-0 text-emerald-500" />
                                  <span>{suggestion}</span>
                                  <ArrowRight className="w-3 h-3 shrink-0 opacity-70" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Inline Error Banner */}
        {errorMsg && (
          <div
            className={`mx-4 mb-2 px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              isLight
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Two-Tier Gemini-Style Chat Input Box */}
        <TwoTierChatInput
          inputValue={inputValue}
          onInputChange={setInputValue}
          attachments={attachments}
          onAddFiles={handleAddFiles}
          onRemoveAttachment={handleRemoveAttachment}
          onSend={() => handleSend()}
          onStop={handleStop}
          isStreaming={isStreaming}
          useWebGrounding={useWebGrounding}
          onToggleWebGrounding={() => setUseWebGrounding((prev) => !prev)}
          placeholder="Ceritakan kronologi kasus, pokok persoalan, atau ajukan pertanyaan hukum..."
          attachmentButtonTitle="Lampirkan dokumen hukum (.pdf, .docx, .txt, .jpg, .png)"
          sendButtonTitle="Kirim pertanyaan (Enter)"
          helperTextLeft="Dukungan multi-file: PDF, DOCX, TXT, JPG/PNG scan"
          helperTextRight="Enter kirim · Shift+Enter baris baru"
        />
        </div>
      </div>
    </div>
  );
};
