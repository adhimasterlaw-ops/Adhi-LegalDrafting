import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus,
  Send,
  Square,
  RotateCcw,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  CheckCircle2,
  Circle,
  ClipboardList,
  BookOpenCheck,
  AlertCircle,
  Globe,
  ExternalLink,
  AlertTriangle,
  Lock,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Landmark,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  LegalOpinionAttachment,
  TelaahanStafChatMessage,
  TelaahanStafConfig,
  TelaahanStafStageItem,
} from '../../types';
import {
  QUICK_DARI_OPTIONS,
  QUICK_KEPADA_YTH_OPTIONS,
  QUICK_SIFAT_OPTIONS,
  SAMPLE_TELAAHAN_STAF_PROMPTS,
} from '../../services/telaahanStafService';

interface TelaahanStafChatPanelProps {
  messages: TelaahanStafChatMessage[];
  inputValue: string;
  onInputChange: (val: string) => void;
  config: TelaahanStafConfig;
  onConfigChange: (next: TelaahanStafConfig) => void;
  attachments: LegalOpinionAttachment[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: (overrideText?: string) => void;
  onStop: () => void;
  onReset: () => void;
  isStreaming: boolean;
  useWebGrounding: boolean;
  onToggleWebGrounding: () => void;
  onViewDocument?: () => void;
  errorMsg?: string | null;
  onDismissError?: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function highlightCitationsInText(text: string): string {
  return (text || '')
    .replace(
      /(\[(?:Sumber|Perlu klarifikasi|Memerlukan verifikasi)[^\]]+\])/gi,
      '`$1`'
    )
    .replace(/(\[\.{3}\])/g, '`[...]`');
}

const StageTimeline: React.FC<{
  stages: TelaahanStafStageItem[];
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
          Progres Penyusunan Real-Time
        </span>
        <span className={`tabular-nums ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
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

export const TelaahanStafChatPanel: React.FC<TelaahanStafChatPanelProps> = ({
  messages,
  inputValue,
  onInputChange,
  config,
  onConfigChange,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
  onReset,
  isStreaming,
  useWebGrounding,
  onToggleWebGrounding,
  onViewDocument,
  errorMsg,
  onDismissError,
}) => {
  const { theme, isLight } = useAppTheme();
  const [configOpen, setConfigOpen] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 156)}px`;
  }, [inputValue]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && (inputValue.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const hasExtracting = attachments.some((a) => a.isExtracting);
  const canSend =
    !isStreaming && !hasExtracting && (inputValue.trim().length > 0 || attachments.length > 0);

  const inputClass = `w-full px-2.5 py-1.5 rounded-lg border text-[11px] outline-none transition-colors ${
    isLight
      ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600'
      : theme === 'amber-crimson'
      ? 'bg-[#0F131F] border-[#3B2836] text-slate-100 placeholder:text-slate-500 focus:border-rose-500'
      : 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500'
  }`;

  const configSummaryParts = [
    config.kepadaYth ? `Yth. ${config.kepadaYth}` : null,
    config.dari ? `Dari ${config.dari}` : null,
    config.sifat ? config.sifat : null,
  ].filter(Boolean);

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col overflow-hidden min-h-[660px] lg:h-[calc(100vh-148px)] lg:max-h-[940px] transition-colors duration-200 ${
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
          <div className="flex items-center gap-2">
            <ClipboardList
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
              Telaahan Staf (Tata Naskah Dinas)
            </h2>
          </div>
          <div
            className={`mt-1 flex items-center gap-1.5 text-[11px] font-medium truncate ${
              isLight
                ? 'text-emerald-800'
                : theme === 'amber-crimson'
                ? 'text-amber-300/90'
                : 'text-emerald-300/90'
            }`}
          >
            <Landmark className="w-3 h-3 shrink-0" />
            <span className="truncate">
              Permendagri No. 1/2023 &amp; Perbup Badung No. 71/2024
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={isStreaming && messages.length === 0}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
            isLight
              ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              : theme === 'amber-crimson'
              ? 'bg-[#1D1827] hover:bg-rose-950/60 text-slate-200 border-[#4A2536]'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
          }`}
          title="Buat naskah Telaahan Staf baru (Reset)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Buat Telaahan Baru</span>
        </button>
      </div>

      {/* Collapsible Quick Kop Configuration Bar */}
      <div
        className={`border-b shrink-0 transition-colors ${
          isLight
            ? 'bg-slate-50/70 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#14111C] border-[#3B2836]'
            : 'bg-slate-950/50 border-slate-800'
        }`}
      >
        <button
          type="button"
          onClick={() => setConfigOpen((v) => !v)}
          className={`w-full px-4 py-2 flex items-center justify-between gap-2 text-[11px] cursor-pointer transition-colors ${
            isLight
              ? 'text-slate-700 hover:bg-slate-100/80'
              : 'text-slate-300 hover:bg-slate-900/40'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold min-w-0">
            <SlidersHorizontal
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight
                  ? 'text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            />
            <span className="shrink-0">Konfigurasi Kop Surat</span>
            {!configOpen && configSummaryParts.length > 0 && (
              <span
                className={`font-normal truncate ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                — {configSummaryParts.join(' · ')}
              </span>
            )}
          </span>
          {configOpen ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-70" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
          )}
        </button>

        {configOpen && (
          <div className="px-4 pb-3 pt-1 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  className={`block text-[10px] font-semibold ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Kepada Yth.
                </label>
                <input
                  type="text"
                  list="ts-kepada-options"
                  value={config.kepadaYth}
                  onChange={(e) => onConfigChange({ ...config, kepadaYth: e.target.value })}
                  placeholder="Mis. Bupati Badung / Sekda"
                  className={inputClass}
                />
                <datalist id="ts-kepada-options">
                  {QUICK_KEPADA_YTH_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label
                  className={`block text-[10px] font-semibold ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Dari
                </label>
                <input
                  type="text"
                  list="ts-dari-options"
                  value={config.dari}
                  onChange={(e) => onConfigChange({ ...config, dari: e.target.value })}
                  placeholder="Mis. Kepala Bagian Hukum"
                  className={inputClass}
                />
                <datalist id="ts-dari-options">
                  {QUICK_DARI_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2">
              <div className="space-y-1">
                <label
                  className={`block text-[10px] font-semibold ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Sifat
                </label>
                <select
                  value={config.sifat}
                  onChange={(e) => onConfigChange({ ...config, sifat: e.target.value })}
                  className={`${inputClass} cursor-pointer`}
                >
                  {QUICK_SIFAT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  className={`block text-[10px] font-semibold ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Lampiran (opsional)
                </label>
                <input
                  type="text"
                  value={config.lampiran}
                  onChange={(e) => onConfigChange({ ...config, lampiran: e.target.value })}
                  placeholder="Mis. 1 (satu) berkas atau -"
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center py-2 space-y-5">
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
                <ClipboardList className="w-6 h-6" />
              </div>
              <h3
                className={`text-base font-bold ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                Penyusun Telaahan Staf Resmi
              </h3>
              <p
                className={`text-xs leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                Sampaikan pokok persoalan, arahan pimpinan, atau lampirkan surat masuk / nota
                dinas / proposal (<code>.pdf</code>, <code>.docx</code>, <code>.txt</code>, atau
                scan <code>.jpg/.png</code>). Naskah <strong>TELAAHAN STAF</strong> baku (6 poin
                utama + blok tanda tangan) akan langsung ter-render di panel kanan.
              </p>
            </div>

            <div className="space-y-2 max-w-lg mx-auto w-full">
              <div
                className={`text-[10px] font-bold uppercase tracking-wider px-1 ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Contoh Kasus Telaahan Staf
              </div>
              {SAMPLE_TELAAHAN_STAF_PROMPTS.map((item) => (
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
                  <span>{isUser ? 'Anda' : 'Analis Kebijakan Ahli Madya'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{msg.timestamp}</span>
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
                          Menyusun naskah Telaahan Staf di panel kanan &amp; menyiapkan ringkasan
                          bagi pimpinan...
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

                    {(msg.groundingMode === 'quota-fallback' ||
                      msg.groundingMode === 'closed-mode') &&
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
                        Buka Naskah Telaahan Staf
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

      {/* Bottom Input Bar (Google Chatbot Style) */}
      <div
        className={`p-3 border-t shrink-0 transition-colors ${
          isLight
            ? 'bg-slate-50/90 border-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#0F131F] border-[#3B2836]'
            : 'bg-slate-950/75 border-slate-800'
        }`}
      >
        {/* Removable Attachment Chips */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-xl border text-[11px] max-w-full ${
                  att.extractError
                    ? isLight
                      ? 'bg-red-50 border-red-300 text-red-800'
                      : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                    : isLight
                    ? 'bg-white border-slate-300 text-slate-800 shadow-xs'
                    : theme === 'amber-crimson'
                    ? 'bg-[#191E2F] border-[#4A2536] text-slate-200'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                {att.isExtracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-emerald-500" />
                ) : att.isImage && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-5 h-5 rounded object-cover shrink-0 border border-black/10"
                  />
                ) : att.isImage ? (
                  <ImageIcon className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                )}
                <div className="min-w-0 leading-tight">
                  <div className="font-semibold truncate max-w-[145px]">{att.name}</div>
                  <div className={`text-[9px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {att.isExtracting
                      ? 'Membaca teks...'
                      : att.extractError
                      ? 'Gagal baca'
                      : `${formatFileSize(att.size)}${att.isImage ? ' · Scan' : ''}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className={`p-0.5 rounded-full transition-colors cursor-pointer ${
                    isLight
                      ? 'hover:bg-slate-200 text-slate-500'
                      : 'hover:bg-slate-700 text-slate-400'
                  }`}
                  title="Hapus lampiran"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Pill Container */}
        <div
          className={`flex items-end gap-2 rounded-3xl border px-2.5 py-2 shadow-sm transition-all ${
            isLight
              ? 'bg-white border-slate-300 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15'
              : theme === 'amber-crimson'
              ? 'bg-[#171B2A] border-[#4A2536] focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20'
              : 'bg-slate-900 border-slate-700 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.jpg,.jpeg,.png"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isStreaming}
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
              isLight
                ? 'bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800'
                : theme === 'amber-crimson'
                ? 'bg-[#251A2A] hover:bg-rose-900/70 text-amber-200'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title="Lampirkan bahan analisis (.pdf, .docx, .txt, .jpg, .png)"
          >
            <Plus className="w-5 h-5" />
          </button>

          {/* Toggle Pill: Verifikasi Web (JDIH Search) vs Mode Tertutup (File-Only) */}
          <button
            type="button"
            role="switch"
            aria-checked={useWebGrounding}
            onClick={onToggleWebGrounding}
            disabled={isStreaming}
            title={
              useWebGrounding
                ? 'Aktif: AI memverifikasi status peraturan terbaru via pencarian JDIH/BPK.'
                : 'Tertutup: Tidak ada kueri pencarian web keluar. AI hanya menganalisis dokumen lampiran & input Anda.'
            }
            className={`h-9 px-2.5 rounded-full border inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-50 ${
              useWebGrounding
                ? isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border-emerald-500/45'
                : isLight
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-amber-950/50 hover:bg-amber-900/50 text-amber-300 border-amber-500/45'
            }`}
          >
            {useWebGrounding ? (
              <Globe className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {useWebGrounding ? 'Verifikasi Web (JDIH)' : 'Mode Tertutup (File-Only)'}
            </span>
            <span className="sm:hidden">{useWebGrounding ? 'JDIH' : 'Tertutup'}</span>
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Uraikan pokok persoalan, arahan pimpinan, atau permintaan revisi poin..."
            className={`flex-1 bg-transparent resize-none outline-none text-xs sm:text-[13px] leading-relaxed py-1.5 max-h-[156px] ${
              isLight
                ? 'text-slate-900 placeholder:text-slate-400'
                : 'text-slate-100 placeholder:text-slate-500'
            }`}
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-sm ${
                isLight
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
              title="Hentikan generasi (Stop Generation)"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSend()}
              disabled={!canSend}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-sm ${
                isLight
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-700 hover:bg-rose-600 text-amber-100'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
              title="Kirim arahan (Enter)"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="mt-1.5 px-2 flex items-center justify-between text-[10px] text-slate-500">
          <span>Lampiran: surat masuk, nota dinas, proposal, draf (.pdf/.docx/.txt/.jpg/.png)</span>
          <span className="hidden sm:inline">Enter kirim · Shift+Enter baris baru</span>
        </div>
      </div>
    </div>
  );
};
