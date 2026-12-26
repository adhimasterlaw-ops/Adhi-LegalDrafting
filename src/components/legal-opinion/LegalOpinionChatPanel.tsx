import React, { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  RotateCcw,
  ShieldCheck,
  FileText,
  Loader2,
  CheckCircle2,
  Circle,
  Scale,
  Sparkles,
  BookOpenCheck,
  AlertCircle,
  Globe,
  ExternalLink,
  AlertTriangle,
  Lock,
  Info,
} from 'lucide-react';
import { TwoTierChatInput } from '../TwoTierChatInput';
import { useAppTheme } from '../../context/ThemeContext';
import {
  LegalOpinionAttachment,
  LegalOpinionChatMessage,
  LegalOpinionMethod,
  LegalOpinionStageItem,
} from '../../types';
import {
  LEGAL_OPINION_METHODS,
  SAMPLE_LEGAL_OPINION_PROMPTS,
} from '../../services/legalOpinionService';

interface LegalOpinionChatPanelProps {
  messages: LegalOpinionChatMessage[];
  inputValue: string;
  onInputChange: (val: string) => void;
  attachments: LegalOpinionAttachment[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: (overrideText?: string) => void;
  onStop: () => void;
  onReset: () => void;
  isStreaming: boolean;
  useWebGrounding: boolean;
  onToggleWebGrounding: () => void;
  selectedMethod: LegalOpinionMethod;
  onSelectMethod: (method: LegalOpinionMethod) => void;
  onViewDocument?: () => void;
  errorMsg?: string | null;
  onDismissError?: () => void;
}


/**
 * Mengubah sitasi `[Sumber: ...]` menjadi format visual yang mudah dipindai pada gelembung chat
 */
function highlightCitationsInText(text: string): string {
  return (text || '').replace(
    /(\[(?:Sumber|Perlu klarifikasi|Memerlukan verifikasi)[^\]]+\])/gi,
    '`$1`'
  );
}

const StageTimeline: React.FC<{
  stages: LegalOpinionStageItem[];
  isLight: boolean;
  theme: string;
}> = ({ stages, isLight, theme }) => {
  return (
    <div
      className={`rounded-xl border p-2.5 space-y-1.5 mb-2.5 transition-colors ${
        isLight
          ? 'bg-slate-50 border-slate-200'
          : theme === 'amber-crimson'
          ? 'bg-[#0F131F] border-[#3B2836]'
          : 'bg-slate-950/70 border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider px-0.5">
        <span
          className={
            isLight
              ? 'text-emerald-800'
              : theme === 'amber-crimson'
              ? 'text-amber-300'
              : 'text-emerald-400'
          }
        >
          Progres Analisis Real-Time
        </span>
        <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
          {stages.filter((s) => s.status === 'completed').length}/{stages.length} Tahap
        </span>
      </div>
      <div className="space-y-1">
        {stages.map((stage) => {
          const isActive = stage.status === 'active';
          const isDone = stage.status === 'completed';
          return (
            <div
              key={stage.id}
              className={`flex items-start gap-2 text-[11px] px-2 py-1 rounded-lg transition-colors ${
                isActive
                  ? isLight
                    ? 'bg-emerald-50 text-emerald-900 font-semibold border border-emerald-200'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/50 text-amber-200 font-semibold border border-rose-500/40'
                    : 'bg-emerald-950/50 text-emerald-200 font-semibold border border-emerald-500/40'
                  : isDone
                  ? isLight
                    ? 'text-slate-700'
                    : 'text-slate-300'
                  : isLight
                  ? 'text-slate-400'
                  : 'text-slate-500'
              }`}
            >
              <span className="mt-0.5 shrink-0">
                {isDone ? (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      isLight ? 'text-emerald-600' : 'text-emerald-400'
                    }`}
                  />
                ) : isActive ? (
                  <Loader2
                    className={`w-3.5 h-3.5 animate-spin ${
                      isLight
                        ? 'text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'text-amber-300'
                        : 'text-cyan-400'
                    }`}
                  />
                ) : (
                  <Circle className="w-3.5 h-3.5 opacity-50" />
                )}
              </span>
              <span className="leading-snug">
                <strong className="mr-1">Tahap {stage.order}:</strong>
                {stage.title}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LegalOpinionChatPanel: React.FC<LegalOpinionChatPanelProps> = ({
  messages,
  inputValue,
  onInputChange,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
  onReset,
  isStreaming,
  useWebGrounding,
  onToggleWebGrounding,
  selectedMethod,
  onSelectMethod,
  onViewDocument,
  errorMsg,
  onDismissError,
}) => {
  const { theme, isLight } = useAppTheme();
  const activeMethodMeta =
    LEGAL_OPINION_METHODS.find((m) => m.id === selectedMethod) || LEGAL_OPINION_METHODS[0];
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const methodButtonRefs = useRef<Record<LegalOpinionMethod, HTMLButtonElement | null>>({
    FIRAC: null,
    CIRAC: null,
    IRAC: null,
  });
  const tooltipPopoverRef = useRef<HTMLDivElement>(null);
  const [hoveredTooltipMethod, setHoveredTooltipMethod] = useState<LegalOpinionMethod | null>(null);
  const [pinnedTooltipMethod, setPinnedTooltipMethod] = useState<LegalOpinionMethod | null>(null);
  const [tooltipCoords, setTooltipCoords] = useState<{
    top: number;
    left: number;
    arrowLeft: number;
    width: number;
  } | null>(null);

  const visibleTooltipMethod = pinnedTooltipMethod ?? hoveredTooltipMethod;
  const visibleTooltipMeta = visibleTooltipMethod
    ? LEGAL_OPINION_METHODS.find((m) => m.id === visibleTooltipMethod) || null
    : null;

  const updateTooltipPosition = useCallback((method: LegalOpinionMethod) => {
    const btn = methodButtonRefs.current[method];
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const preferredWidth = Math.min(312, Math.max(260, viewportW - 24));
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(centerX - preferredWidth / 2, viewportW - preferredWidth - 12)
    );
    const arrowLeft = Math.max(16, Math.min(centerX - clampedLeft, preferredWidth - 16));
    setTooltipCoords({
      top: rect.bottom + 8,
      left: clampedLeft,
      arrowLeft,
      width: preferredWidth,
    });
  }, []);

  useEffect(() => {
    if (!visibleTooltipMethod) {
      setTooltipCoords(null);
      return;
    }
    updateTooltipPosition(visibleTooltipMethod);
    const handleReposition = () => updateTooltipPosition(visibleTooltipMethod);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [visibleTooltipMethod, updateTooltipPosition]);

  useEffect(() => {
    if (!pinnedTooltipMethod) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      const btn = methodButtonRefs.current[pinnedTooltipMethod];
      if (
        (tooltipPopoverRef.current && target && tooltipPopoverRef.current.contains(target)) ||
        (btn && target && btn.contains(target))
      ) {
        return;
      }
      setPinnedTooltipMethod(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedTooltipMethod(null);
        setHoveredTooltipMethod(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pinnedTooltipMethod]);

  // Auto-scroll saat ada pesan / chunk streaming baru
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col overflow-hidden min-h-[640px] lg:h-[calc(100vh-148px)] lg:max-h-[920px] transition-colors duration-200 ${
        isLight
          ? 'bg-white border-slate-300 shadow-slate-200/80'
          : theme === 'amber-crimson'
          ? 'bg-[#121622] border-[#3B2836]'
          : 'bg-slate-900/95 border-slate-800'
      }`}
    >
      {/* Compact Header */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 transition-colors ${
          isLight
            ? 'bg-slate-50 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#17121E] border-[#3B2836]'
            : 'bg-slate-950/70 border-slate-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Scale
              className={`w-4 h-4 shrink-0 ${
                isLight
                  ? 'text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            />
            <h2
              className={`text-sm font-bold truncate ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              Legal Opinion &amp; Konsultasi Yuridis
            </h2>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-950/60 text-amber-300 border-rose-500/40'
                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
              }`}
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              Strict Anti-Hallucination &amp; Citation Grounded
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={isStreaming && messages.length === 0}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
            isLight
              ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              : theme === 'amber-crimson'
              ? 'bg-[#1D1827] hover:bg-rose-950/60 text-slate-200 border-[#4A2536]'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
          }`}
          title="Mulai sesi konsultasi hukum baru"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Percakapan Baru</span>
        </button>
      </div>

      {/* Pemilih Struktur Kajian (FIRAC / CIRAC / IRAC) */}
      <div
        className={`px-4 py-2 border-b shrink-0 transition-colors ${
          isLight
            ? 'bg-slate-50/70 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#14101B] border-[#3B2836]'
            : 'bg-slate-950/40 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className={`text-[11px] font-bold tracking-tight shrink-0 ${
              isLight ? 'text-slate-700' : 'text-slate-300'
            }`}
          >
            Struktur Kajian:
          </span>

          <div
            role="radiogroup"
            aria-label="Struktur Kajian Legal Opinion"
            className={`inline-flex items-center p-0.5 rounded-lg border ${
              isLight
                ? 'bg-slate-100 border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#0F131F] border-[#3B2836]'
                : 'bg-slate-900 border-slate-700'
            }`}
          >
            {LEGAL_OPINION_METHODS.map((option) => {
              const isSelected = selectedMethod === option.id;
              const isTooltipActive = visibleTooltipMethod === option.id;
              return (
                <button
                  key={option.id}
                  ref={(el) => {
                    methodButtonRefs.current[option.id] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-describedby={isTooltipActive ? `lo-method-tooltip-${option.id}` : undefined}
                  disabled={isStreaming}
                  onClick={() => onSelectMethod(option.id)}
                  onMouseEnter={() => {
                    setHoveredTooltipMethod(option.id);
                    updateTooltipPosition(option.id);
                  }}
                  onMouseLeave={() =>
                    setHoveredTooltipMethod((prev) => (prev === option.id ? null : prev))
                  }
                  onFocus={() => {
                    setHoveredTooltipMethod(option.id);
                    updateTooltipPosition(option.id);
                  }}
                  onBlur={() =>
                    setHoveredTooltipMethod((prev) => (prev === option.id ? null : prev))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                    isSelected
                      ? isLight
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-700 text-amber-100 shadow-xs'
                        : 'bg-emerald-600 text-white shadow-xs'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`text-[9px] font-semibold hidden sm:inline ${
                      isSelected
                        ? 'opacity-90'
                        : isLight
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    · {option.badgeText}
                  </span>
                  <span
                    aria-label={`Penjelasan metode ${option.label}`}
                    onMouseEnter={() => {
                      setHoveredTooltipMethod(option.id);
                      updateTooltipPosition(option.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTooltipPosition(option.id);
                      setPinnedTooltipMethod((prev) => (prev === option.id ? null : option.id));
                    }}
                    className={`inline-flex items-center justify-center rounded-full p-0.5 cursor-help transition-opacity ${
                      isSelected
                        ? 'text-white/85 hover:text-white'
                        : isLight
                        ? 'text-slate-400 hover:text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'text-slate-400 hover:text-amber-300'
                        : 'text-slate-400 hover:text-emerald-300'
                    }`}
                  >
                    <Info className="w-3 h-3 shrink-0" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <p
          className={`mt-1 text-[10px] leading-snug ${
            isLight ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          {activeMethodMeta.flowLabel}
        </p>
      </div>

      {/* Custom Literary Method Tooltip Portal (z-index tinggi agar tidak terpotong batas panel) */}
      {typeof document !== 'undefined' &&
        visibleTooltipMeta &&
        tooltipCoords &&
        createPortal(
          <div
            ref={tooltipPopoverRef}
            id={`lo-method-tooltip-${visibleTooltipMeta.id}`}
            role="tooltip"
            style={{
              position: 'fixed',
              top: `${tooltipCoords.top}px`,
              left: `${tooltipCoords.left}px`,
              width: `${tooltipCoords.width}px`,
            }}
            onMouseEnter={() => setHoveredTooltipMethod(visibleTooltipMeta.id)}
            onMouseLeave={() => setHoveredTooltipMethod(null)}
            className={`z-[9999] rounded-lg border p-3 shadow-lg transition-opacity duration-150 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-800 shadow-slate-400/35'
                : theme === 'amber-crimson'
                ? 'bg-[#191321] border-[#5B2E43] text-slate-100 shadow-black/70'
                : 'bg-slate-900 border-slate-700 text-slate-100 shadow-black/70'
            }`}
          >
            {/* Arrow pointer */}
            <div
              aria-hidden="true"
              style={{ left: `${tooltipCoords.arrowLeft - 6}px` }}
              className={`absolute -top-1.5 w-3 h-3 rotate-45 border-l border-t ${
                isLight
                  ? 'bg-white border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'bg-[#191321] border-[#5B2E43]'
                  : 'bg-slate-900 border-slate-700'
              }`}
            />
            <div className="relative flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5">
                <Info
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isLight
                      ? 'text-emerald-700'
                      : theme === 'amber-crimson'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }`}
                />
                <span
                  className={`text-[11px] font-bold tracking-tight ${
                    isLight
                      ? 'text-emerald-900'
                      : theme === 'amber-crimson'
                      ? 'text-amber-200'
                      : 'text-emerald-300'
                  }`}
                >
                  Metode {visibleTooltipMeta.label}
                </span>
              </div>
              <span
                className={`text-[10px] font-semibold ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {visibleTooltipMeta.badgeText}
              </span>
            </div>
            <p
              className={`relative text-[11px] leading-relaxed ${
                isLight ? 'text-slate-700' : 'text-slate-200'
              }`}
            >
              {visibleTooltipMeta.tooltip}
            </p>
          </div>,
          document.body
        )}

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center py-4 space-y-5">
            <div className="text-center space-y-2 max-w-md mx-auto">
              <div
                className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border shadow-sm ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/70 border-rose-500/40 text-amber-300'
                    : 'bg-slate-800/90 border-slate-700 text-emerald-400'
                }`}
              >
                <Sparkles className="w-6 h-6" />
              </div>
              <h3
                className={`text-base font-bold ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                Konsultasi Senior Legal Counsel
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                Uraikan kronologi kasus atau lampirkan berkas (<code>.pdf</code>,{' '}
                <code>.docx</code>, <code>.txt</code>, atau hasil scan <code>.jpg/.png</code>).
                Pendapat Hukum berformat <strong>{selectedMethod}</strong> lengkap dengan sitasi
                akan langsung tersusun di panel kanan.
              </p>
            </div>

            <div className="space-y-2 max-w-lg mx-auto w-full">
              <div
                className={`text-[10px] font-bold uppercase tracking-wider px-1 ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Contoh Skenario Konsultasi Cepat
              </div>
              {SAMPLE_LEGAL_OPINION_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onSend(item.prompt)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                    isLight
                      ? 'bg-slate-50 hover:bg-emerald-50 border-slate-200 hover:border-emerald-300'
                      : theme === 'amber-crimson'
                      ? 'bg-[#171B2A] hover:bg-rose-950/35 border-[#3B2836] hover:border-rose-500/50'
                      : 'bg-slate-950/60 hover:bg-slate-800/80 border-slate-800 hover:border-emerald-500/40'
                  }`}
                >
                  <div
                    className={`text-xs font-bold ${
                      isLight
                        ? 'text-slate-900 group-hover:text-emerald-900'
                        : 'text-slate-100 group-hover:text-white'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {item.summary}
                  </div>
                </button>
              ))}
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
                  className={`text-[10px] font-semibold mb-1 px-1 flex items-center gap-1.5 ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  <span>{isUser ? 'Anda' : 'ADHI Senior Legal Counsel'}</span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                  {!isUser && msg.modelUsed && (
                    <span className="opacity-75">({msg.modelUsed})</span>
                  )}
                </div>

                {isUser ? (
                  <div
                    className={`max-w-[90%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed border shadow-xs ${
                      isLight
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-900/80 text-rose-50 border-rose-700/50'
                        : 'bg-emerald-900/70 text-emerald-50 border-emerald-600/40'
                    }`}
                  >
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {msg.attachments.map((att, idx) => (
                          <div
                            key={`${msg.id}-att-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/20 text-[10px] font-medium"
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
                            <span className="max-w-[140px] truncate">{att.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                ) : (
                  <div
                    className={`w-full rounded-2xl rounded-tl-sm px-3.5 py-3 text-xs border shadow-xs ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-800'
                        : theme === 'amber-crimson'
                        ? 'bg-[#171B2A] border-[#3B2836] text-slate-100'
                        : 'bg-slate-950/75 border-slate-800 text-slate-100'
                    }`}
                  >
                    {msg.stages && msg.stages.length > 0 && (
                      <StageTimeline stages={msg.stages} isLight={isLight} theme={theme} />
                    )}

                    {msg.content ? (
                      <div
                        className={`space-y-2 leading-relaxed [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:space-y-1 [&_strong]:font-bold ${
                          isLight
                            ? '[&_code]:bg-emerald-50 [&_code]:text-emerald-800 [&_code]:border [&_code]:border-emerald-200 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[10px] [&_code]:font-sans'
                            : theme === 'amber-crimson'
                            ? '[&_code]:bg-rose-950/70 [&_code]:text-amber-200 [&_code]:border [&_code]:border-rose-500/40 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[10px] [&_code]:font-sans'
                            : '[&_code]:bg-slate-800 [&_code]:text-cyan-300 [&_code]:border [&_code]:border-slate-700 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[10px] [&_code]:font-sans'
                        }`}
                      >
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {highlightCitationsInText(msg.content)}
                        </ReactMarkdown>
                      </div>
                    ) : msg.isStreaming ? (
                      <div
                        className={`flex items-center gap-2 text-[11px] italic ${
                          isLight ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>
                          Menyusun draf Legal Opinion di panel kanan &amp; menyiapkan ringkasan
                          interaktif...
                        </span>
                      </div>
                    ) : null}

                    {msg.groundedSources && msg.groundedSources.length > 0 && (
                      <div
                        className={`mt-3 pt-2.5 border-t space-y-1.5 ${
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
                          {msg.groundedSources.map((src, sIdx) => (
                            <a
                              key={`${msg.id}-src-${sIdx}`}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-medium transition-colors max-w-full ${
                                isLight
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                                  : theme === 'amber-crimson'
                                  ? 'bg-rose-950/50 hover:bg-rose-900/60 text-amber-200 border-rose-500/35'
                                  : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-slate-700'
                              }`}
                              title={src.uri}
                            >
                              <span className="truncate max-w-[190px]">{src.title}</span>
                              {src.domain && (
                                <span className="opacity-70 text-[9px] shrink-0">
                                  ({src.domain})
                                </span>
                              )}
                              <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {(msg.groundingMode === 'quota-fallback' || msg.groundingMode === 'closed-mode') &&
                      msg.groundingNotice && (
                        <div
                          className={`mt-2.5 px-2.5 py-1.5 rounded-lg border text-[10px] flex items-start gap-1.5 ${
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

                    {msg.hasUpdatedDocument && onViewDocument && (
                      <button
                        type="button"
                        onClick={onViewDocument}
                        className={`mt-2.5 lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          isLight
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : theme === 'amber-crimson'
                            ? 'bg-rose-950/60 text-amber-300 border-rose-500/40'
                            : 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        <BookOpenCheck className="w-3.5 h-3.5" />
                        Buka Dokumen Legal Opinion
                      </button>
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
          className={`mx-3 mb-2 px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
            isLight
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{errorMsg}</span>
          </div>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Two-Tier Gemini-Style Chat Input Bar */}
      <TwoTierChatInput
        inputValue={inputValue}
        onInputChange={onInputChange}
        attachments={attachments}
        onAddFiles={onAddFiles}
        onRemoveAttachment={onRemoveAttachment}
        onSend={() => onSend()}
        onStop={onStop}
        isStreaming={isStreaming}
        useWebGrounding={useWebGrounding}
        onToggleWebGrounding={onToggleWebGrounding}
        placeholder="Ceritakan kronologi kasus, pokok persoalan, atau ajukan pertanyaan hukum..."
        attachmentButtonTitle="Lampirkan dokumen hukum (.pdf, .docx, .txt, .jpg, .png)"
        sendButtonTitle="Kirim konsultasi (Enter)"
        helperTextLeft="Dukungan multi-file: PDF, DOCX, TXT, JPG/PNG scan"
        helperTextRight="Enter kirim · Shift+Enter baris baru"
      />
    </div>
  );
};
