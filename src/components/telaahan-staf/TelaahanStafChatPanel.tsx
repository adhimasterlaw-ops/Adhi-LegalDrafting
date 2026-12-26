import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  RotateCcw,
  FileText,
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
import { TwoTierChatInput } from '../TwoTierChatInput';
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
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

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
        attachmentButtonTitle="Lampirkan bahan analisis (.pdf, .docx, .txt, .jpg, .png)"
        sendButtonTitle="Kirim arahan (Enter)"
        helperTextLeft="Lampiran: surat masuk, nota dinas, proposal, draf (.pdf/.docx/.txt/.jpg/.png)"
        helperTextRight="Enter kirim · Shift+Enter baris baru"
      />
    </div>
  );
};
