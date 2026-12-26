import React, { useState, useRef, useEffect } from 'react';
import { MessageSquareText, BookOpenCheck } from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  ConsultationBridgePayload,
  GroundedSourceItem,
  LegalOpinionAttachment,
  LegalOpinionChatMessage,
  LegalOpinionMethod,
  LegalOpinionStageId,
  LegalOpinionStageItem,
  PustakaBridgePayload,
} from '../../types';
import {
  createInitialLegalOpinionStages,
  streamLegalOpinionConsultation,
} from '../../services/legalOpinionService';
import { LegalOpinionChatPanel } from './LegalOpinionChatPanel';
import { LegalOpinionDocumentEditor } from './LegalOpinionDocumentEditor';

function formatClock(): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function advanceStages(
  current: LegalOpinionStageItem[],
  activeStageId: LegalOpinionStageId
): LegalOpinionStageItem[] {
  const targetOrder = current.find((s) => s.id === activeStageId)?.order ?? 1;
  return current.map((s) => {
    if (s.order < targetOrder) return { ...s, status: 'completed' };
    if (s.order === targetOrder) return { ...s, status: 'active' };
    return { ...s, status: 'pending' };
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca berkas "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

interface LegalOpinionWorkspaceProps {
  incomingAttachment?: PustakaBridgePayload | null;
  incomingConsultation?: ConsultationBridgePayload | null;
}

export const LegalOpinionWorkspace: React.FC<LegalOpinionWorkspaceProps> = ({
  incomingAttachment,
  incomingConsultation,
}) => {
  const { theme, isLight } = useAppTheme();
  const [messages, setMessages] = useState<LegalOpinionChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [attachments, setAttachments] = useState<LegalOpinionAttachment[]>([]);
  const [opinionMarkdown, setOpinionMarkdown] = useState('');
  const [originalAiMarkdown, setOriginalAiMarkdown] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'doc'>('chat');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [docGroundedSources, setDocGroundedSources] = useState<GroundedSourceItem[]>([]);
  const [docGroundingMode, setDocGroundingMode] = useState<
    'google-search' | 'quota-fallback' | 'closed-mode' | undefined
  >(undefined);
  const [docGroundingNotice, setDocGroundingNotice] = useState<string | undefined>(undefined);
  const [useWebGrounding, setUseWebGrounding] = useState(true);
  const [selectedMethod, setSelectedMethod] = useState<LegalOpinionMethod>('FIRAC');
  const [docMethod, setDocMethod] = useState<LegalOpinionMethod>('FIRAC');

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!incomingAttachment) return;
    const size = new Blob([incomingAttachment.formattedText]).size;
    const newAtt: LegalOpinionAttachment = {
      id: `pustaka-lo-${incomingAttachment.regulation.id}-${incomingAttachment.nonce}`,
      name: incomingAttachment.formattedFileName,
      size,
      type: 'text/plain',
      isImage: false,
      extractedText: incomingAttachment.formattedText,
      isExtracting: false,
    };
    setAttachments((prev) => {
      const filtered = prev.filter((a) => a.name !== incomingAttachment.formattedFileName);
      return [newAtt, ...filtered].slice(0, 8);
    });
    setMobileTab('chat');
    setErrorMsg(null);
  }, [incomingAttachment]);

  useEffect(() => {
    if (!incomingConsultation || incomingConsultation.target !== 'legal-opinion') return;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    const size = new Blob([incomingConsultation.transcriptText]).size;
    const contextAtt: LegalOpinionAttachment = {
      id: `consult-lo-${incomingConsultation.nonce}`,
      name: incomingConsultation.referenceFileName,
      size,
      type: 'text/plain',
      isImage: false,
      extractedText: incomingConsultation.transcriptText,
      isExtracting: false,
    };
    setMobileTab('chat');
    setErrorMsg(null);
    void handleSend(incomingConsultation.promptText, [contextAtt], true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingConsultation?.nonce]);

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const placeholders: LegalOpinionAttachment[] = incoming.map((file, idx) => {
      const isImage =
        /^image\/(png|jpe?g|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
      return {
        id: `att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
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

          // TXT dibaca langsung di browser agar instan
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

          // PDF / DOCX diekstrak melalui endpoint server yang sudah ada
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
    setMessages((prev) =>
      prev.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              content:
                m.content ||
                'Generasi dihentikan oleh pengguna. Anda dapat melanjutkan atau mengirim pertanyaan baru.',
            }
          : m
      )
    );
  };

  const handleReset = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setMessages([]);
    setInputValue('');
    setAttachments([]);
    setOpinionMarkdown('');
    setOriginalAiMarkdown('');
    setIsDirty(false);
    setIsStreaming(false);
    setErrorMsg(null);
    setDocGroundedSources([]);
    setDocGroundingMode(undefined);
    setDocGroundingNotice(undefined);
    setDocMethod(selectedMethod);
    setMobileTab('chat');
  };

  const handleSend = async (
    overrideText?: string,
    overrideAttachments?: LegalOpinionAttachment[],
    forceRestart = false
  ) => {
    const textToSend = (overrideText !== undefined ? overrideText : inputValue).trim();
    const readyAttachments =
      overrideAttachments !== undefined
        ? overrideAttachments
        : attachments.filter((a) => !a.isExtracting && !a.extractError);

    if ((!textToSend && readyAttachments.length === 0) || (isStreaming && !forceRestart)) return;

    setErrorMsg(null);
    if (overrideText === undefined) {
      setInputValue('');
    }
    const outgoingAttachments = [...readyAttachments];
    if (overrideAttachments === undefined) {
      setAttachments([]);
    }

    const userMsgId = `u-${Date.now()}`;
    const aiMsgId = `a-${Date.now() + 1}`;
    const timeStr = formatClock();

    const requestMethod = selectedMethod;
    const userMsg: LegalOpinionChatMessage = {
      id: userMsgId,
      role: 'user',
      content: textToSend || 'Mohon telaah dokumen terlampir dan susun Legal Opinion lengkap.',
      timestamp: timeStr,
      method: requestMethod,
      attachments: outgoingAttachments.map((a) => ({
        name: a.name,
        size: a.size,
        type: a.type,
        isImage: a.isImage,
        previewUrl: a.previewUrl,
      })),
    };

    const initialStages = advanceStages(
      createInitialLegalOpinionStages(useWebGrounding),
      'facts'
    );
    const aiPlaceholder: LegalOpinionChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      content: '',
      timestamp: timeStr,
      method: requestMethod,
      stages: initialStages,
      isStreaming: true,
      groundingMode: useWebGrounding ? 'google-search' : 'closed-mode',
    };

    const historyForRequest = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, aiPlaceholder]);
    setIsStreaming(true);
    setDocGroundingMode(useWebGrounding ? 'google-search' : 'closed-mode');
    setDocGroundingNotice(
      useWebGrounding
        ? undefined
        : 'Mode Tertutup (File-Only) aktif: Tidak ada kueri pencarian web keluar. Analisis 100% dibatasi pada dokumen lampiran & teks percakapan Anda.'
    );
    if (!useWebGrounding) {
      setDocGroundedSources([]);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamLegalOpinionConsultation(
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
          currentOpinionMarkdown: opinionMarkdown,
          useWebGrounding,
          method: requestMethod,
        },
        {
          onStart: (model) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsgId ? { ...m, modelUsed: model } : m))
            );
          },
          onStage: (stageId) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId && m.stages
                  ? { ...m, stages: advanceStages(m.stages, stageId) }
                  : m
              )
            );
          },
          onGrounding: ({ sources, mode, notice }) => {
            setMessages((prev) =>
              prev.map((m) =>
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
            if (sources.length > 0 || mode === 'quota-fallback') {
              setDocGroundedSources((prev) => {
                const map = new Map<string, GroundedSourceItem>();
                for (const p of prev) map.set(p.uri, p);
                for (const s of sources) map.set(s.uri, s);
                return Array.from(map.values());
              });
              setDocGroundingMode(mode);
              setDocGroundingNotice(notice);
            }
          },
          onOpinionChunk: (fullOpinion) => {
            setDocMethod(requestMethod);
            setOpinionMarkdown(fullOpinion);
            setOriginalAiMarkdown(fullOpinion);
            setIsDirty(false);
          },
          onChatChunk: (fullChat) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsgId ? { ...m, content: fullChat } : m))
            );
          },
          onDone: ({
            model,
            opinionMarkdown: finalDoc,
            chatReply,
            hasOpinionUpdate,
            groundedSources,
            groundingMode,
            groundingNotice,
          }) => {
            if (hasOpinionUpdate && finalDoc) {
              setDocMethod(requestMethod);
              setOpinionMarkdown(finalDoc);
              setOriginalAiMarkdown(finalDoc);
              setIsDirty(false);
              setDocGroundedSources(groundedSources);
              setDocGroundingMode(groundingMode);
              setDocGroundingNotice(groundingNotice);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      content:
                        chatReply ||
                        (hasOpinionUpdate
                          ? `Pendapat Hukum (Legal Opinion) lengkap berformat ${requestMethod} dengan sitasi eksplisit telah selesai disusun di panel kanan. Silakan tinjau, sunting, atau ajukan pertanyaan lanjutan.`
                          : 'Analisis selesai.'),
                      modelUsed: model,
                      hasUpdatedDocument: hasOpinionUpdate,
                      isStreaming: false,
                      groundedSources,
                      groundingMode,
                      groundingNotice,
                      stages: m.stages?.map((s) => ({ ...s, status: 'completed' })),
                    }
                  : m
              )
            );
          },
          onError: (msg) => {
            setErrorMsg(msg);
          },
        },
        controller.signal
      );
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      const errText = err?.message || 'Gagal terhubung ke layanan Legal Opinion.';
      setErrorMsg(errText);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                isStreaming: false,
                content:
                  m.content ||
                  `Terjadi gangguan saat memproses permintaan: ${errText}. Silakan coba kembali.`,
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-3">
      {/* Mobile Split-Workspace Switcher */}
      <div
        className={`flex lg:hidden rounded-xl border p-1 gap-1 ${
          isLight
            ? 'bg-slate-100 border-slate-300'
            : theme === 'amber-crimson'
            ? 'bg-[#121622] border-[#3B2836]'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            mobileTab === 'chat'
              ? isLight
                ? 'bg-emerald-700 text-white'
                : theme === 'amber-crimson'
                ? 'bg-rose-700 text-amber-100'
                : 'bg-emerald-600 text-white'
              : isLight
              ? 'text-slate-600'
              : 'text-slate-400'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          Konsultasi Hukum
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('doc')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            mobileTab === 'doc'
              ? isLight
                ? 'bg-emerald-700 text-white'
                : theme === 'amber-crimson'
                ? 'bg-rose-700 text-amber-100'
                : 'bg-emerald-600 text-white'
              : isLight
              ? 'text-slate-600'
              : 'text-slate-400'
          }`}
        >
          <BookOpenCheck className="w-3.5 h-3.5" />
          Dokumen Legal Opinion
          {opinionMarkdown && (
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
          )}
        </button>
      </div>

      {/* Responsive Split-Workspace */}
      <div
        className={`grid gap-4 items-start ${
          isFullscreen
            ? 'grid-cols-1'
            : 'grid-cols-1 lg:grid-cols-[minmax(360px,42%)_minmax(0,1fr)]'
        }`}
      >
        {/* Panel Kiri: Konsultasi Hukum (Chatbot Style) */}
        <div
          className={`${isFullscreen ? 'hidden' : ''} ${
            mobileTab === 'chat' ? 'block' : 'hidden lg:block'
          }`}
        >
          <LegalOpinionChatPanel
            messages={messages}
            inputValue={inputValue}
            onInputChange={setInputValue}
            attachments={attachments}
            onAddFiles={handleAddFiles}
            onRemoveAttachment={handleRemoveAttachment}
            onSend={handleSend}
            onStop={handleStop}
            onReset={handleReset}
            isStreaming={isStreaming}
            useWebGrounding={useWebGrounding}
            onToggleWebGrounding={() => setUseWebGrounding((prev) => !prev)}
            selectedMethod={selectedMethod}
            onSelectMethod={setSelectedMethod}
            onViewDocument={() => setMobileTab('doc')}
            errorMsg={errorMsg}
            onDismissError={() => setErrorMsg(null)}
          />
        </div>

        {/* Panel Kanan: Rich Document Viewer & Editor + Export */}
        <div className={mobileTab === 'doc' || isFullscreen ? 'block min-w-0' : 'hidden lg:block min-w-0'}>
          <LegalOpinionDocumentEditor
            markdown={opinionMarkdown}
            originalAiMarkdown={originalAiMarkdown}
            onMarkdownChange={(val) => {
              setOpinionMarkdown(val);
              setIsDirty(val !== originalAiMarkdown);
            }}
            onResetToAi={() => {
              setOpinionMarkdown(originalAiMarkdown);
              setIsDirty(false);
            }}
            isDirty={isDirty}
            isStreaming={isStreaming}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
            groundedSources={docGroundedSources}
            groundingMode={docGroundingMode}
            groundingNotice={docGroundingNotice}
            activeMethod={opinionMarkdown.trim() ? docMethod : selectedMethod}
          />
        </div>
      </div>
    </div>
  );
};
