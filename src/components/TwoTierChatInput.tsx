import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Plus,
  Send,
  Square,
  Mic,
  MicOff,
  Globe,
  Lock,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import { LegalOpinionAttachment } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export interface TwoTierChatInputProps {
  inputValue: string;
  onInputChange: (val: string) => void;
  attachments: LegalOpinionAttachment[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  useWebGrounding: boolean;
  onToggleWebGrounding: () => void;
  placeholder?: string;
  attachmentButtonTitle?: string;
  sendButtonTitle?: string;
  helperTextLeft?: string;
  helperTextRight?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export const TwoTierChatInput: React.FC<TwoTierChatInputProps> = ({
  inputValue,
  onInputChange,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
  isStreaming,
  useWebGrounding,
  onToggleWebGrounding,
  placeholder = 'Ceritakan kronologi kasus, pokok persoalan, atau ajukan pertanyaan hukum...',
  attachmentButtonTitle = 'Lampirkan dokumen hukum (.pdf, .docx, .txt, .jpg, .png)',
  sendButtonTitle = 'Kirim pesan (Enter)',
  helperTextLeft = 'Dukungan multi-file: PDF, DOCX, TXT, JPG/PNG scan',
  helperTextRight = 'Enter kirim · Shift+Enter baris baru',
}) => {
  const { theme, isLight } = useAppTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef<string>('');
  const onInputChangeRef = useRef(onInputChange);

  const [isListening, setIsListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  useEffect(() => {
    onInputChangeRef.current = onInputChange;
  }, [onInputChange]);

  // Auto-resize textarea starting from 2 rows and expanding smoothly up to 180px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.max(52, Math.min(el.scrollHeight, 180));
    el.style.height = `${nextHeight}px`;
  }, [inputValue]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when recognition already ended
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // Stop speech dictation if streaming begins or on unmount
  useEffect(() => {
    if (isStreaming && isListening) {
      stopListening();
    }
  }, [isStreaming, isListening, stopListening]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort cleanup error
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const handleToggleSpeech = () => {
    if (isStreaming) return;

    if (isListening) {
      stopListening();
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setSpeechNotice(
        'Dikte suara belum didukung pada browser ini. Gunakan Google Chrome atau Microsoft Edge terbaru.'
      );
      return;
    }

    setSpeechNotice(null);
    baseTextRef.current = inputValue;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'id-ID';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalTranscript += text;
          } else {
            interimTranscript += text;
          }
        }
        const spoken = `${finalTranscript}${interimTranscript}`.trim();
        const base = baseTextRef.current;
        if (!spoken) {
          onInputChangeRef.current(base);
          return;
        }
        const needsSpace = base.length > 0 && !/\s$/.test(base);
        onInputChangeRef.current(`${base}${needsSpace ? ' ' : ''}${spoken}`);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechNotice(
            'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser untuk mendiktekan kronologi.'
          );
        } else if (event.error === 'no-speech') {
          setSpeechNotice('Tidak ada suara terdeteksi. Coba ucapkan lebih jelas.');
        } else if (event.error === 'network') {
          setSpeechNotice('Koneksi jaringan diperlukan oleh layanan dikte suara browser.');
        } else if (event.error !== 'aborted') {
          setSpeechNotice('Dikte suara terhenti. Silakan klik ikon mikrofon untuk mengulang.');
        }
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      textareaRef.current?.focus();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setSpeechNotice('Gagal memulai mikrofon. Periksa izin perangkat audio Anda.');
    }
  };

  const hasExtracting = attachments.some((a) => a.isExtracting);
  const canSend =
    !isStreaming && !hasExtracting && (inputValue.trim().length > 0 || attachments.length > 0);

  const handleSubmit = () => {
    if (!canSend) return;
    if (isListening) {
      stopListening();
    }
    onSend();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className={`p-3 border-t shrink-0 transition-colors ${
        isLight
          ? 'bg-slate-50/90 border-slate-200'
          : theme === 'amber-crimson'
          ? 'bg-[#0F131F] border-[#3B2836]'
          : 'bg-slate-950/75 border-slate-800'
      }`}
    >
      {/* Speech Recognition Inline Notice / Listening Status */}
      {(speechNotice || isListening) && (
        <div
          className={`mb-2 px-3 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
            isListening
              ? isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/50 border-rose-500/40 text-amber-200'
                : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : isLight
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-amber-950/45 border-amber-500/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isListening ? (
              <Mic className="w-3.5 h-3.5 shrink-0 text-rose-500 animate-pulse" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate font-medium">
              {isListening
                ? 'Mendengarkan dikte Bahasa Indonesia (id-ID)... Klik mikrofon untuk selesai.'
                : speechNotice}
            </span>
          </div>
          {isListening ? (
            <button
              type="button"
              onClick={stopListening}
              className="text-[10px] font-bold underline shrink-0 cursor-pointer"
            >
              Selesai
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSpeechNotice(null)}
              className="text-[10px] font-bold underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Unified Two-Tier Modern Gemini-Style Input Container */}
      <div
        className={`rounded-2xl border px-3.5 pt-3 pb-2.5 shadow-sm transition-all flex flex-col gap-2 ${
          isLight
            ? 'bg-white border-slate-300 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20'
            : theme === 'amber-crimson'
            ? 'bg-[#171B2A] border-[#4A2536] focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/25'
            : 'bg-slate-900 border-slate-700 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/25'
        }`}
      >
        {/* File Attachment Preview Chips (inside container, directly above textarea) */}
        {attachments.length > 0 && (
          <div
            className={`flex flex-wrap gap-1.5 pb-2 border-b ${
              isLight
                ? 'border-slate-200/80'
                : theme === 'amber-crimson'
                ? 'border-[#3B2836]'
                : 'border-slate-800'
            }`}
          >
            {attachments.map((att) => (
              <div
                key={att.id}
                className={`inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-xl border text-[11px] max-w-full ${
                  att.extractError
                    ? isLight
                      ? 'bg-red-50 border-red-300 text-red-800'
                      : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-800'
                    : theme === 'amber-crimson'
                    ? 'bg-[#121622] border-[#4A2536] text-slate-200'
                    : 'bg-slate-950/80 border-slate-700 text-slate-200'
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
                  <div
                    className={`text-[9px] tabular-nums ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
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
                  aria-label={`Hapus lampiran ${att.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Row 1: Full-width Auto-Expanding Textarea */}
        <textarea
          ref={textareaRef}
          rows={2}
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Kolom pesan konsultasi hukum"
          className={`w-full bg-transparent resize-none outline-none text-xs sm:text-[13.5px] leading-relaxed min-h-[52px] max-h-[180px] overflow-y-auto ${
            isLight
              ? 'text-slate-900 placeholder:text-slate-400'
              : 'text-slate-100 placeholder:text-slate-500'
          }`}
        />

        {/* Row 2: Bottom Action Toolbar (Left: + & Grounding Toggle | Right: Mic & Send/Stop) */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {/* Left Toolbar Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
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
              title={attachmentButtonTitle}
              aria-label={attachmentButtonTitle}
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={useWebGrounding}
              onClick={onToggleWebGrounding}
              disabled={isStreaming}
              title={
                useWebGrounding
                  ? 'Aktif: AI memverifikasi status peraturan terbaru via pencarian JDIH/BPK.'
                  : 'Tertutup: Tidak ada kueri pencarian web keluar. AI hanya menganalisis dokumen lampiran & prompt Anda secara ketat.'
              }
              className={`h-9 px-3 rounded-full border inline-flex items-center gap-1.5 text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-50 ${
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
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSpeech}
              disabled={isStreaming}
              aria-pressed={isListening}
              aria-label={
                isListening
                  ? 'Hentikan dikte suara'
                  : 'Dikte kronologi dengan suara (Bahasa Indonesia)'
              }
              title={
                isListening
                  ? 'Klik untuk menghentikan dikte suara'
                  : 'Dikte kronologi kasus secara lisan (Bahasa Indonesia id-ID)'
              }
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40 ${
                isListening
                  ? 'bg-rose-600 hover:bg-rose-700 text-white ring-2 ring-rose-500/35 shadow-sm'
                  : isLight
                  ? 'bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-800'
                  : theme === 'amber-crimson'
                  ? 'bg-[#251A2A] hover:bg-rose-900/70 text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="bg-rose-600 hover:bg-rose-700 text-white rounded-full p-2.5 flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-sm"
                title="Hentikan generasi (Stop Generation)"
                aria-label="Hentikan generasi"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full p-2.5 flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-sm"
                title={sendButtonTitle}
                aria-label={sendButtonTitle}
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Subtle Helper Row */}
      <div className="mt-1.5 px-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
        <span className="truncate">{helperTextLeft}</span>
        <span className="hidden sm:inline whitespace-nowrap shrink-0">{helperTextRight}</span>
      </div>
    </div>
  );
};
