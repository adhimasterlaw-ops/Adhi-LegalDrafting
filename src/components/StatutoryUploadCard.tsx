import React, { useRef, useState } from 'react';
import {
  Scale,
  UploadCloud,
  FileCheck,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';
import { ReferenceFileInfo } from '../types';
import { uploadReferenceFileToFirebase } from '../services/firebaseStorageHelper';
import { useAppTheme } from '../context/ThemeContext';

interface StatutoryUploadCardProps {
  statutoryFile: ReferenceFileInfo | null;
  setStatutoryFile: (file: ReferenceFileInfo | null) => void;
  statutoryFileUrl: string | null;
  setStatutoryFileUrl: (url: string | null) => void;
}

export const StatutoryUploadCard: React.FC<StatutoryUploadCardProps> = ({
  statutoryFile,
  setStatutoryFile,
  statutoryFileUrl,
  setStatutoryFileUrl,
}) => {
  const { theme, isLight } = useAppTheme();
  const isLightJudicial = theme === 'light-judicial' || isLight;
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileProcess = async (file: File) => {
    setUploadProgress(10);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Simpan ke storage path terpisah standar-yuridis di Firebase Storage
      const uploadResult = await uploadReferenceFileToFirebase(
        file,
        (percent) => setUploadProgress(percent),
        'standar-yuridis'
      );

      setStatutoryFileUrl(uploadResult.downloadUrl);

      setStatutoryFile({
        name: file.name,
        size: file.size,
        type: file.type || 'application/pdf',
        base64: base64Data,
        downloadUrl: uploadResult.downloadUrl,
      });

      setUploadProgress(null);
    } catch (err: any) {
      console.error('Gagal mengunggah file standar yuridis:', err);
      setUploadProgress(null);
      alert(`Gagal memproses file standar yuridis: ${err.message || 'Kesalahan pembacaan data'}`);
    }
  };

  const handleClear = () => {
    setStatutoryFile(null);
    setStatutoryFileUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div
      id="statutory-upload-card"
      data-theme-mode={theme}
      className={`rounded-2xl border p-4 shadow-lg transition-colors duration-200 ${
        isLightJudicial
          ? 'bg-white border-slate-300 shadow-slate-200/80 text-slate-900'
          : theme === 'amber-crimson'
          ? 'bg-[#151A27] border-[#3B2836] shadow-black/60 text-rose-100'
          : 'bg-gradient-to-r from-slate-900/95 via-slate-900/90 to-amber-950/20 border-amber-500/35 shadow-black/40 text-slate-100'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors duration-200 ${
              isLightJudicial
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                : 'bg-amber-900/50 border-amber-500/40 text-amber-300'
            }`}
          >
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                  isLightJudicial
                    ? 'text-emerald-800'
                    : theme === 'amber-crimson'
                    ? 'text-rose-200'
                    : 'text-amber-200'
                }`}
              >
                FILE STANDAR YURIDIS BARU (PDF/TXT)
              </h3>
              {statutoryFile ? (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                    isLightJudicial
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : theme === 'amber-crimson'
                      ? 'bg-rose-950 text-rose-200 border-rose-500/40'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Override Aktif
                </span>
              ) : (
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                    isLightJudicial
                      ? 'bg-slate-100 text-slate-600 border-slate-300'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700'
                  }`}
                >
                  Opsional (Override Dinamis)
                </span>
              )}
            </div>
            <p
              className={`text-[11px] mt-0.5 transition-colors duration-200 ${
                isLightJudicial ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              Upload amandemen atau UU Kesehatan terbaru untuk memperbarui basis hukum AI secara real-time.
            </p>
          </div>
        </div>

        {statutoryFile && (
          <div
            className={`text-[11px] font-mono px-2.5 py-1 rounded-md border shrink-0 self-start sm:self-auto ${
              isLightJudicial
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/40 text-rose-300 border-rose-500/30'
                : 'bg-amber-950/40 text-amber-300/80 border-amber-500/30'
            }`}
          >
            Rujukan Primer Terkunci
          </div>
        )}
      </div>

      {statutoryFile ? (
        <div
          className={`p-3 rounded-xl border text-xs transition-colors duration-200 ${
            isLightJudicial
              ? 'bg-slate-50 border-slate-300 text-slate-900'
              : theme === 'amber-crimson'
              ? 'bg-[#0D121F] border-rose-500/40 text-rose-100'
              : 'bg-slate-950/80 border-amber-500/40 text-slate-100'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                  isLightJudicial
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-900/60 border-rose-500/40 text-rose-300'
                    : 'bg-amber-900/60 border-amber-500/40 text-amber-300'
                }`}
              >
                <FileCheck className="w-5 h-5" />
              </div>
              <div className="truncate">
                <p
                  className={`font-semibold text-xs truncate ${
                    isLightJudicial ? 'text-slate-900' : theme === 'amber-crimson' ? 'text-rose-100' : 'text-amber-100'
                  }`}
                >
                  {statutoryFile.name}
                </p>
                <div
                  className={`flex items-center gap-2 text-[11px] mt-0.5 ${
                    isLightJudicial ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  <span>{(statutoryFile.size / 1024).toFixed(1)} KB</span>
                  <span>•</span>
                  <span
                    className={`flex items-center gap-1 font-medium ${
                      isLightJudicial ? 'text-emerald-700' : 'text-emerald-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Basis Yuridis Tersinkronisasi ({statutoryFileUrl ? 'Firebase Storage' : 'Lokal'})
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClear}
                className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors flex items-center gap-1 cursor-pointer ${
                  isLightJudicial
                    ? 'text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border-red-300'
                    : 'text-red-300 hover:text-red-200 bg-red-950/40 hover:bg-red-900/50 border-red-500/30'
                }`}
                title="Hapus dan kembalikan ke baseline UU 17/2023"
              >
                <X className="w-3.5 h-3.5" />
                <span>Hapus Override</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileProcess(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors duration-200 ${
            isDragging
              ? isLightJudicial
                ? 'border-emerald-500 bg-emerald-50/70 text-emerald-800'
                : 'border-amber-400 bg-amber-950/30 text-amber-200'
              : isLightJudicial
              ? 'border-slate-300 hover:border-emerald-600 bg-slate-50/80 hover:bg-slate-100/80 text-slate-600'
              : theme === 'amber-crimson'
              ? 'border-[#3B2836] hover:border-rose-500/50 bg-[#0D121F]/60 hover:bg-[#0D121F] text-slate-400'
              : 'border-slate-700/80 hover:border-amber-500/50 bg-slate-950/60 hover:bg-slate-950/80 text-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileProcess(file);
            }}
          />
          {uploadProgress !== null ? (
            <div
              className={`flex items-center justify-center gap-2 py-1 text-xs ${
                isLightJudicial ? 'text-emerald-700' : theme === 'amber-crimson' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memproses & mengunggah berkas yuridis ({uploadProgress}%)...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors duration-200 ${
                  isLightJudicial
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                    : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
                }`}
              >
                <UploadCloud className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p
                  className={`text-xs font-semibold ${
                    isLightJudicial ? 'text-slate-900' : 'text-slate-200'
                  }`}
                >
                  Klik atau seret berkas UU/Amandemen baru ke sini (PDF atau TXT)
                </p>
                <p
                  className={`text-[11px] ${
                    isLightJudicial ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Otomatis diekstrak dan dijadikan rujukan hukum tertinggi perancangan regulasi daerah
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

