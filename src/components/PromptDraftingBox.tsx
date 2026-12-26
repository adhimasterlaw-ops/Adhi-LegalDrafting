import React, { useState, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  X,
  Sparkles,
  Database,
  CheckCircle2,
  FileCheck,
  AlertCircle,
  FolderSync,
  Scale,
  ChevronDown,
} from 'lucide-react';
import { SAMPLE_LEGAL_PROMPTS } from '../data/sampleLegalPrompts';
import { ReferenceFileInfo, SamplePrompt, DocumentTypeValue } from '../types';
import { uploadReferenceFileToFirebase } from '../services/firebaseStorageHelper';
import { useAppTheme } from '../context/ThemeContext';

interface PromptDraftingBoxProps {
  command: string;
  setCommand: (val: string) => void;
  documentType: DocumentTypeValue;
  setDocumentType: (type: DocumentTypeValue) => void;
  referenceFile: ReferenceFileInfo | null;
  setReferenceFile: (file: ReferenceFileInfo | null) => void;
  statutoryFile?: ReferenceFileInfo | null;
  statutoryFileUrl?: string | null;
  onGenerateDraft: () => void;
  isLoading: boolean;
  progressStep: string;
}

export const PromptDraftingBox: React.FC<PromptDraftingBoxProps> = ({
  command,
  setCommand,
  documentType,
  setDocumentType,
  referenceFile,
  setReferenceFile,
  statutoryFile,
  statutoryFileUrl,
  onGenerateDraft,
  isLoading,
  progressStep,
}) => {
  const { theme, isLight } = useAppTheme();
  const isLightJudicial = theme === 'light-judicial' || isLight;
  // Dragging states
  const [isDraggingEmpirical, setIsDraggingEmpirical] = useState(false);

  // Upload progress states
  const [empiricalProgress, setEmpiricalProgress] = useState<number | null>(null);

  const [activeTemplateId, setActiveTemplateId] = useState<string>('badung-skrining-gratis');
  const empiricalFileInputRef = useRef<HTMLInputElement>(null);

  // Handler saat user memilih template siap pakai
  const handleSelectTemplate = (template: SamplePrompt) => {
    setActiveTemplateId(template.id);
    setCommand(template.prompt);

    // Otomatis sinkronkan jenis instrumen jika template menyatakannya
    if (template.regulationType === 'PERDA') {
      setDocumentType('Perda');
    } else if (template.regulationType === 'KEPBUP') {
      setDocumentType('SK Bupati');
    } else {
      setDocumentType('Perbup');
    }

    if (template.sampleDatasetText) {
      // Simulasikan file referensi dari data empiris daerah
      const simulatedBlob = new Blob([template.sampleDatasetText], { type: 'text/plain' });
      const simulatedFile = new File([simulatedBlob], `Data_Empiris_${template.jurisdiction.replace(/[^a-zA-Z0-9]/g, '_')}.txt`, {
        type: 'text/plain',
      });

      const reader = new FileReader();
      reader.onload = () => {
        setReferenceFile({
          name: simulatedFile.name,
          size: simulatedFile.size,
          type: 'text/plain',
          base64: reader.result as string,
          rawTextPreview: template.sampleDatasetText,
        });
      };
      reader.readAsDataURL(simulatedFile);
    }
  };

  // Handler upload file referensi empiris (ke storage path referensi-kesehatan/)
  const handleEmpiricalFileProcess = async (file: File) => {
    setEmpiricalProgress(10);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const uploadResult = await uploadReferenceFileToFirebase(
        file,
        (percent) => setEmpiricalProgress(percent),
        'referensi-kesehatan'
      );

      setReferenceFile({
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        base64: base64Data,
        downloadUrl: uploadResult.downloadUrl,
      });

      setEmpiricalProgress(null);
    } catch (err: any) {
      console.error('Gagal mengunggah file empiris:', err);
      setEmpiricalProgress(null);
      alert(`Gagal memproses file empiris: ${err.message || 'Kesalahan pembacaan data'}`);
    }
  };

  const handleClearEmpiricalFile = () => {
    setReferenceFile(null);
    if (empiricalFileInputRef.current) {
      empiricalFileInputRef.current.value = '';
    }
  };

  return (
    <div
      className={`rounded-2xl border p-5 shadow-xl transition-colors duration-200 ${
        isLight
          ? 'bg-white border-slate-300 shadow-slate-200/80 text-slate-800'
          : theme === 'amber-crimson'
          ? 'bg-[#151A27] border-[#3B2836] shadow-black/60 text-rose-100'
          : 'bg-slate-900/90 border-slate-800 shadow-slate-950/40 text-slate-100'
      }`}
    >
      {/* Template Quick Picks */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <label
            className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isLight ? 'text-slate-700' : theme === 'amber-crimson' ? 'text-rose-200' : 'text-slate-300'
            }`}
          >
            <Sparkles
              className={`w-3.5 h-3.5 ${
                isLight ? 'text-emerald-600' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
            Pilih Template Regulasi Kesehatan Daerah (Siap Pakai):
          </label>
          <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Harmonisasi UU 17/2023 & PP 28/2024
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {SAMPLE_LEGAL_PROMPTS.map((t) => (
            <button
              key={t.id}
              onClick={() => handleSelectTemplate(t)}
              className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                activeTemplateId === t.id
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-400 shadow-xs'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/40 border-rose-500/50 text-rose-200 ring-1 ring-rose-500/30'
                    : 'bg-amber-950/40 border-amber-500/50 text-amber-200 ring-1 ring-amber-500/30'
                  : isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-slate-300 text-slate-700'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0D121F]/80 border-[#3B2836] text-slate-300 hover:bg-[#1A2234]'
                  : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="font-bold truncate">{t.title}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                    isLight
                      ? 'bg-slate-100 border-slate-300 text-slate-800'
                      : theme === 'amber-crimson'
                      ? 'bg-rose-950 border-rose-800 text-rose-300'
                      : 'bg-slate-900 border-slate-700 text-amber-300'
                  }`}
                >
                  {t.regulationType}
                </span>
              </div>
              <p className={`text-[11px] line-clamp-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.jurisdiction}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Command & Document Type Responsive Grid Layout */}
      <div className="mb-5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Dropdown: Jenis Instrumen Hukum */}
        <div className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="document-type-selector"
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  isLight ? 'text-slate-800' : theme === 'amber-crimson' ? 'text-rose-100' : 'text-slate-200'
                }`}
              >
                <Scale
                  className={`w-3.5 h-3.5 ${
                    isLight ? 'text-emerald-600' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'
                  }`}
                />
                <span>Jenis Instrumen Hukum:</span>
              </label>
              <span
                className={`text-[10px] font-mono font-medium hidden sm:inline ${
                  isLight ? 'text-emerald-700' : theme === 'amber-crimson' ? 'text-rose-300' : 'text-amber-300/80'
                }`}
              >
                Standar JDIH
              </span>
            </div>

            <div className="relative">
              <select
                id="document-type-selector"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value as DocumentTypeValue)}
                className={`w-full rounded-xl px-3.5 py-3 text-sm font-bold shadow-md transition-colors duration-200 cursor-pointer appearance-none pr-10 border ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 hover:border-emerald-500 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    : theme === 'amber-crimson'
                    ? 'bg-[#0D121F] border-[#3B2836] text-rose-100 hover:border-rose-500/60 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30'
                    : 'bg-[#0F172A] border-slate-700/80 text-slate-100 hover:border-amber-500/60 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30'
                }`}
              >
                <option value="Perbup" className={isLight ? 'bg-white text-slate-900 py-2' : 'bg-[#0F172A] text-slate-100 py-2'}>
                  Peraturan Bupati (Perbup)
                </option>
                <option value="Perda" className={isLight ? 'bg-white text-slate-900 py-2' : 'bg-[#0F172A] text-slate-100 py-2'}>
                  Peraturan Daerah (Perda)
                </option>
                <option value="SK Bupati" className={isLight ? 'bg-white text-slate-900 py-2' : 'bg-[#0F172A] text-slate-100 py-2'}>
                  Surat Keputusan Bupati (SK Bupati)
                </option>
              </select>
              <div
                className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-emerald-700' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Contextual Legal Hierarchy & Scope Note */}
          <div
            className={`mt-2.5 p-3 rounded-xl border text-[11px] leading-relaxed shadow-xs transition-colors duration-200 ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : theme === 'amber-crimson'
                ? 'bg-[#0D121F] border-[#3B2836] text-rose-200'
                : 'bg-slate-950/80 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className={isLight ? 'text-slate-500 font-medium' : 'text-slate-400 font-medium'}>
                Tingkat Yuridis:
              </span>
              <span
                className={`font-bold font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/70 text-rose-300 border-rose-500/40'
                    : 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                }`}
              >
                {documentType === 'Perbup'
                  ? 'Regulasi Eksekutif'
                  : documentType === 'Perda'
                  ? 'Legislasi Bersama DPRD'
                  : 'Penetapan Tata Usaha (KTUN)'}
              </span>
            </div>
            <p className={isLight ? 'text-slate-600 text-[11px]' : 'text-slate-300 text-[11px]'}>
              {documentType === 'Perbup'
                ? 'Peraturan pelaksanaan eksekutif Kepala Daerah berlandaskan atribusi / delegasi UU & Perda (Pasal 8 ayat (1) UU No. 12/2011).'
                : documentType === 'Perda'
                ? 'Peraturan perundang-undangan tertinggi tingkat daerah yang dibentuk bersama DPRD (Pasal 7 ayat (1) huruf e UU No. 12/2011).'
                : 'Keputusan bersifat individual, konkret, dan final untuk penetapan teknis tim, besaran alokasi, atau SK operasional faskes.'}
            </p>
          </div>
        </div>

        {/* Textbox Command */}
        <div className="lg:col-span-8 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="legal-command-input"
              className={`text-xs font-semibold flex items-center gap-1.5 ${
                isLight ? 'text-slate-800' : theme === 'amber-crimson' ? 'text-rose-100' : 'text-slate-200'
              }`}
            >
              <FileText
                className={`w-3.5 h-3.5 ${
                  isLight ? 'text-emerald-600' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-cyan-400'
                }`}
              />
              <span>Instruksi / Perintah Perancangan Regulasi:</span>
            </label>
            <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Ketik subjek hukum, objek kebijakan, &amp; yurisdiksi daerah
            </span>
          </div>
          <textarea
            id="legal-command-input"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Contoh: Buatlah konsep rancangan peraturan Bupati tentang Pemeriksaan Kesehatan Gratis di Kabupaten Badung, mencakup skrining terpadu PTM dan integrasi faskes primer..."
            rows={5}
            className={`w-full flex-1 rounded-xl p-3.5 text-sm transition-colors duration-200 resize-y leading-relaxed font-sans shadow-md border ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 hover:border-emerald-500 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                : theme === 'amber-crimson'
                ? 'bg-[#0D121F] border-[#3B2836] text-rose-100 placeholder-rose-300/40 hover:border-rose-500/50 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30'
                : 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500 hover:border-amber-500/50 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30'
            }`}
          />
        </div>
      </div>

      {/* File Referensi Empiris (PDF / CSV / TXT) */}
      <div className="mb-5">
        <div
          id="empirical-reference-card"
          data-theme-mode={theme}
          className={`rounded-xl p-3.5 flex flex-col justify-between border transition-colors duration-200 ${
            isLightJudicial
              ? 'bg-slate-50 border-slate-300 text-slate-900'
              : theme === 'amber-crimson'
              ? 'bg-[#0D121F] border-[#3B2836] text-rose-100'
              : 'bg-slate-950/70 border-emerald-500/30 text-slate-100'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                className={`text-xs font-bold flex items-center gap-1.5 ${
                  isLightJudicial
                    ? 'text-emerald-800'
                    : theme === 'amber-crimson'
                    ? 'text-rose-200'
                    : 'text-emerald-200'
                }`}
              >
                <Database
                  className={`w-3.5 h-3.5 ${
                    isLightJudicial
                      ? 'text-emerald-700'
                      : theme === 'amber-crimson'
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                />
                File Referensi Empiris (PDF / CSV / TXT):
              </label>
              {referenceFile ? (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                    isLightJudicial
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : theme === 'amber-crimson'
                      ? 'bg-rose-950/70 text-rose-200 border-rose-500/40'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  Data Terhubung
                </span>
              ) : (
                <span className={`text-[10px] ${isLightJudicial ? 'text-slate-600' : 'text-slate-400'}`}>
                  Data Daerah (Opsional)
                </span>
              )}
            </div>
            <p
              className={`text-[11px] mb-2.5 leading-snug ${
                isLightJudicial ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Data prevalensi / APBD / faskes / indikator kesehatan daerah diekstrak otomatis ke Naskah Akademik &amp; Konsiderans.
            </p>
          </div>

          {referenceFile ? (
            <div
              className={`p-2.5 rounded-xl border text-xs transition-colors duration-200 ${
                isLightJudicial
                  ? 'bg-white border-emerald-300 shadow-xs text-slate-900'
                  : theme === 'amber-crimson'
                  ? 'bg-[#151A27] border-rose-500/40'
                  : 'bg-emerald-950/30 border-emerald-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      isLightJudicial
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                        : 'bg-emerald-900/60 border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <p
                      className={`font-semibold truncate ${
                        isLightJudicial
                          ? 'text-slate-900'
                          : theme === 'amber-crimson'
                          ? 'text-rose-100'
                          : 'text-emerald-200'
                      }`}
                    >
                      {referenceFile.name}
                    </p>
                    <div
                      className={`flex items-center gap-1.5 text-[11px] ${
                        isLightJudicial
                          ? 'text-emerald-700'
                          : theme === 'amber-crimson'
                          ? 'text-rose-300/80'
                          : 'text-emerald-400/80'
                      }`}
                    >
                      <span>{(referenceFile.size / 1024).toFixed(1)} KB</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <CheckCircle2
                          className={`w-3 h-3 ${
                            isLightJudicial
                              ? 'text-emerald-600'
                              : theme === 'amber-crimson'
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                          }`}
                        />
                        {referenceFile.downloadUrl ? 'Tautan Siap / Terunggah' : 'Buffer Siap Ekstraksi'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearEmpiricalFile}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isLightJudicial
                      ? 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                      : 'text-slate-400 hover:text-red-400 hover:bg-red-950/40'
                  }`}
                  title="Hapus file referensi empiris"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingEmpirical(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingEmpirical(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingEmpirical(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleEmpiricalFileProcess(file);
              }}
              onClick={() => empiricalFileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-3.5 text-center cursor-pointer transition-colors ${
                isDraggingEmpirical
                  ? isLightJudicial
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-800'
                    : theme === 'amber-crimson'
                    ? 'border-rose-400 bg-rose-950/30 text-rose-200'
                    : 'border-emerald-400 bg-emerald-950/20 text-emerald-200'
                  : isLightJudicial
                  ? 'border-slate-300 hover:border-emerald-500 bg-white hover:bg-slate-100/70 text-slate-600'
                  : theme === 'amber-crimson'
                  ? 'border-[#3B2836] hover:border-rose-500/50 bg-[#121624] text-slate-400'
                  : 'border-slate-700/80 hover:border-emerald-500/50 bg-slate-900/50 text-slate-400'
              }`}
            >
              <input
                type="file"
                ref={empiricalFileInputRef}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleEmpiricalFileProcess(f);
                }}
                accept=".pdf,.csv,.txt,.json,.docx"
                className="hidden"
              />
              <div className="flex flex-col items-center justify-center gap-1">
                <UploadCloud
                  className={`w-5 h-5 ${
                    isLightJudicial
                      ? 'text-emerald-600'
                      : theme === 'amber-crimson'
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                />
                <div className="text-xs">
                  <span
                    className={`font-semibold ${
                      isLightJudicial
                        ? 'text-slate-800'
                        : theme === 'amber-crimson'
                        ? 'text-rose-200'
                        : 'text-emerald-200'
                    }`}
                  >
                    Upload File Referensi Empiris
                  </span>
                </div>
                <p className={`text-[10px] ${isLightJudicial ? 'text-slate-600' : 'text-slate-400'}`}>
                  Mendukung PDF dinkes, CSV puskesmas, atau ringkasan TXT
                </p>
              </div>
            </div>
          )}

          {empiricalProgress !== null && (
            <div className="mt-2">
              <div
                className={`flex justify-between text-[11px] mb-1 ${
                  isLightJudicial
                    ? 'text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'text-rose-300'
                    : 'text-emerald-300'
                }`}
              >
                <span>Mengunggah Data Empiris ke Storage...</span>
                <span>{empiricalProgress}%</span>
              </div>
              <div
                className={`w-full h-1.5 rounded-full overflow-hidden ${
                  isLightJudicial ? 'bg-slate-200' : theme === 'amber-crimson' ? 'bg-[#1B2234]' : 'bg-slate-800'
                }`}
              >
                <div
                  className={`h-full transition-all duration-200 ${
                    theme === 'amber-crimson' ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${empiricalProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Button & Drafting Progress Indicator */}
      <div
        className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t transition-colors duration-200 ${
          isLight ? 'border-slate-200' : theme === 'amber-crimson' ? 'border-[#3B2836]' : 'border-slate-800/80'
        }`}
      >
        <div className={`text-xs flex items-center gap-2 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          {isLoading ? (
            <div
              className={`flex items-center gap-2 font-medium animate-pulse ${
                isLight ? 'text-emerald-700' : theme === 'amber-crimson' ? 'text-rose-300' : 'text-cyan-300'
              }`}
            >
              <FolderSync className="w-4 h-4 animate-spin" />
              <span>{progressStep || 'Memproses Perancangan Hukum...'}</span>
            </div>
          ) : (
            <span className="flex items-center gap-1.5">
              <AlertCircle
                className={`w-3.5 h-3.5 ${
                  isLight ? 'text-emerald-600' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
              <span>
                Dual-Track Input:{' '}
                <strong
                  className={
                    statutoryFileUrl
                      ? isLight
                        ? 'text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'text-rose-300'
                        : 'text-amber-300'
                      : isLight
                      ? 'text-slate-700'
                      : 'text-slate-300'
                  }
                >
                  {statutoryFileUrl ? 'Standar Yuridis Dinamis' : 'Baseline UU 17/2023'}
                </strong>{' '}
                +{' '}
                <strong
                  className={
                    referenceFile
                      ? isLight
                        ? 'text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                      : isLight
                      ? 'text-slate-700'
                      : 'text-slate-300'
                  }
                >
                  {referenceFile ? 'Data Empiris Lokal' : 'Praktik Baku'}
                </strong>
              </span>
            </span>
          )}
        </div>

        <button
          onClick={onGenerateDraft}
          disabled={isLoading || !command.trim()}
          className={`w-full sm:w-auto px-6 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-lg ${
            isLoading || !command.trim()
              ? isLight
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : theme === 'amber-crimson'
              ? 'bg-rose-700 hover:bg-rose-600 text-white shadow-rose-950/60 border border-rose-500/40 hover:scale-[1.02] active:scale-[0.98]'
              : isLight
              ? 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-emerald-700/25 border border-emerald-600 hover:scale-[1.02] active:scale-[0.98]'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/60 border border-emerald-400/40 hover:scale-[1.02] active:scale-[0.98]'
          }`}
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Menyusun Berkas Regulasi...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>Formulasikan Regulasi (3-in-1 Bundle)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

