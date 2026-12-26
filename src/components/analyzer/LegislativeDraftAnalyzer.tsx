import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  FileSearch,
  UploadCloud,
  FileText,
  Trash2,
  Loader2,
  Play,
  Square,
  AlertCircle,
  BookOpen,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  Info,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  AnalyzerLegalProductType,
  AnalyzerStageId,
  AnalyzerStageItem,
  AnalyzerUploadedFile,
  ExecutiveBriefCitationSummary,
  PustakaBridgePayload,
} from '../../types';
import {
  INITIAL_ANALYZER_STAGES,
  LEGAL_PRODUCT_TYPE_OPTIONS,
  extractDocumentText,
  analyzeDraftStage,
  analyzeDraftStream,
  composeFullAuditReport,
} from '../../services/draftAnalyzerService';
import {
  splitLegalDocument,
  parseStreamedAuditBuffer,
  ANALYZER_STAGE_ORDER,
} from '../../utils/documentSplitter';
import {
  SAMPLE_ANALYZER_DRAFT_PERBUP,
  SAMPLE_ANALYZER_DRAFT_SK,
} from '../../data/sampleAnalyzerDraft';
import { AnalyzerProgressTracker } from './AnalyzerProgressTracker';
import { AnalyzerDocumentEditor } from './AnalyzerDocumentEditor';
import { CitationComparisonPanel } from './CitationComparisonPanel';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt'];

function isValidFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function makeFreshStages(): AnalyzerStageItem[] {
  return INITIAL_ANALYZER_STAGES.map((stage) => ({
    ...stage,
    status: 'pending',
    markdown: undefined,
    modelUsed: undefined,
    completedAt: undefined,
    errorMessage: undefined,
  }));
}

interface LegislativeDraftAnalyzerProps {
  incomingReference?: PustakaBridgePayload | null;
}

export const LegislativeDraftAnalyzer: React.FC<LegislativeDraftAnalyzerProps> = ({
  incomingReference,
}) => {
  const { theme, isLight } = useAppTheme();

  const [legalProductType, setLegalProductType] =
    useState<AnalyzerLegalProductType>('Perkada');
  const [draftFile, setDraftFile] = useState<AnalyzerUploadedFile | null>(null);
  const [referenceFiles, setReferenceFiles] = useState<AnalyzerUploadedFile[]>([]);
  const [userInstruction, setUserInstruction] = useState<string>('');

  const [stages, setStages] = useState<AnalyzerStageItem[]>(makeFreshStages);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const [originalAiMarkdown, setOriginalAiMarkdown] = useState<string>('');
  const [editableMarkdown, setEditableMarkdown] = useState<string>('');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [lastModelUsed, setLastModelUsed] = useState<string>('');

  const [isDragMain, setIsDragMain] = useState<boolean>(false);
  const [isDragRef, setIsDragRef] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<{
    stageId: AnalyzerStageId;
    nonce: number;
  } | null>(null);
  const [citationAutoNonce, setCitationAutoNonce] = useState<number>(0);
  const [citationSummary, setCitationSummary] =
    useState<ExecutiveBriefCitationSummary | null>(null);

  const mainInputRef = useRef<HTMLInputElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamBufferRef = useRef<string>('');
  const summariesRef = useRef<string[]>([]);

  const splitDraft = useMemo(
    () => (draftFile?.extractedText ? splitLegalDocument(draftFile.extractedText) : null),
    [draftFile?.extractedText]
  );

  useEffect(() => {
    if (!incomingReference) return;
    const refId = `pustaka-${incomingReference.regulation.id}-${incomingReference.nonce}`;
    const size = new Blob([incomingReference.formattedText]).size;
    setReferenceFiles((prev) => {
      const filtered = prev.filter((item) => item.name !== incomingReference.formattedFileName);
      return [
        {
          id: refId,
          name: incomingReference.formattedFileName,
          size,
          type: 'text/plain',
          extractedText: incomingReference.formattedText,
          charCount: incomingReference.formattedText.length,
          isExtracting: false,
        },
        ...filtered,
      ];
    });
    setInfoNotice(
      `Batu Uji "${incomingReference.regulation.jenisNomorTahun}" dari Pustaka Regulasi otomatis dilampirkan sebagai Bahan Rujukan.`
    );
    setErrorMsg(null);
  }, [incomingReference]);

  const isAnyExtracting =
    Boolean(draftFile?.isExtracting) ||
    referenceFiles.some((f) => Boolean(f.isExtracting));

  const canStartAnalysis =
    Boolean(draftFile?.extractedText && draftFile.extractedText.trim().length > 0) &&
    !isAnyExtracting &&
    !isAnalyzing;

  // Handle single main draft upload
  const processMainDraftFile = async (file: File) => {
    setErrorMsg(null);
    setInfoNotice(null);

    if (!isValidFile(file)) {
      setErrorMsg(
        `Format berkas "${file.name}" tidak didukung. Unggah berkas PDF, DOCX, atau TXT.`
      );
      return;
    }

    const tempId = `draft-${Date.now()}`;
    setDraftFile({
      id: tempId,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      isExtracting: true,
    });

    try {
      const result = await extractDocumentText(file);
      setDraftFile({
        id: tempId,
        name: result.fileName || file.name,
        size: result.size || file.size,
        type: result.mimeType || file.type,
        extractedText: result.text,
        charCount: result.charCount,
        isExtracting: false,
      });
      setInfoNotice(
        `Draf utama "${file.name}" berhasil diekstrak (${result.charCount.toLocaleString('id-ID')} karakter). Siap dianalisis.`
      );
    } catch (err: any) {
      setDraftFile({
        id: tempId,
        name: file.name,
        size: file.size,
        type: file.type,
        isExtracting: false,
        extractError: err?.message || 'Gagal mengekstrak teks dokumen.',
      });
      setErrorMsg(err?.message || `Gagal mengekstrak teks dari "${file.name}".`);
    }
  };

  // Handle multi-file reference upload
  const processReferenceFiles = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const list = Array.from(files);
    for (const file of list) {
      if (!isValidFile(file)) {
        setErrorMsg(
          `Bahan rujukan "${file.name}" dilewati: hanya mendukung format PDF, DOCX, atau TXT.`
        );
        continue;
      }

      const id = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setReferenceFiles((prev) => [
        ...prev,
        {
          id,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          isExtracting: true,
        },
      ]);

      try {
        const result = await extractDocumentText(file);
        setReferenceFiles((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  extractedText: result.text,
                  charCount: result.charCount,
                  isExtracting: false,
                }
              : item
          )
        );
      } catch (err: any) {
        setReferenceFiles((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  isExtracting: false,
                  extractError: err?.message || 'Gagal mengekstrak berkas.',
                }
              : item
          )
        );
      }
    }
  };

  const loadSampleDraft = (sampleType: 'perbup' | 'sk') => {
    setErrorMsg(null);
    if (sampleType === 'perbup') {
      setLegalProductType('Perkada');
      setDraftFile({
        id: 'sample-perbup',
        name: 'Contoh_Draf_Perbup_Stunting_Badung_2026.txt',
        size: new Blob([SAMPLE_ANALYZER_DRAFT_PERBUP]).size,
        type: 'text/plain',
        extractedText: SAMPLE_ANALYZER_DRAFT_PERBUP,
        charCount: SAMPLE_ANALYZER_DRAFT_PERBUP.length,
        isExtracting: false,
      });
      setUserInstruction(
        'Fokuskan kritik pada kewenangan daerah, validitas dasar hukum UU Kesehatan terbaru, keberadaan klausul Persetujuan Bersama pada Perbup, dan larangan sanksi pidana dalam Perkada.'
      );
      setInfoNotice('Contoh draf Perkada (Perbup) dimuat beserta instruksi uji fokus.');
    } else {
      setLegalProductType('SK');
      setDraftFile({
        id: 'sample-sk',
        name: 'Contoh_Draf_SK_Bupati_Tim_Stunting_2026.txt',
        size: new Blob([SAMPLE_ANALYZER_DRAFT_SK]).size,
        type: 'text/plain',
        extractedText: SAMPLE_ANALYZER_DRAFT_SK,
        charCount: SAMPLE_ANALYZER_DRAFT_SK.length,
        isExtracting: false,
      });
      setUserInstruction(
        'Uji kesesuaian sifat beschikking SK Bupati, penempatan UU dalam Mengingat vs Memperhatikan, dan deteksi apakah terdapat norma umum atau sanksi denda di dalam diktum.'
      );
      setInfoNotice('Contoh draf SK Bupati dimuat beserta instruksi uji fokus.');
    }
  };

  const runSingleStage = async (
    stageId: AnalyzerStageId,
    currentStagesSnapshot: AnalyzerStageItem[],
    activeDraft: AnalyzerUploadedFile,
    activeRefs: Array<{ name: string; text: string }>,
    prevSummariesText: string
  ): Promise<AnalyzerStageItem[]> => {
    const runningSnapshot = currentStagesSnapshot.map((s) =>
      s.id === stageId ? { ...s, status: 'analyzing' as const, errorMessage: undefined } : s
    );
    setStages(runningSnapshot);

    try {
      const resp = await analyzeDraftStage({
        stage: stageId,
        legalProductType,
        draftFileName: activeDraft.name,
        draftText: activeDraft.extractedText || '',
        referenceFiles: activeRefs,
        userInstruction: userInstruction.trim(),
        previousSummaries: prevSummariesText,
      });

      if (resp.model) {
        setLastModelUsed(resp.model);
      }

      if (resp.summary) {
        summariesRef.current = [
          ...summariesRef.current,
          `[Tahap ${stageId.toUpperCase()}]: ${resp.summary}`,
        ];
      }

      const updatedSnapshot = runningSnapshot.map((s) =>
        s.id === stageId
          ? {
              ...s,
              status: 'completed' as const,
              markdown: resp.markdown,
              modelUsed: resp.model,
              completedAt: resp.completedAt,
            }
          : s
      );
      setStages(updatedSnapshot);

      const composed = composeFullAuditReport({
        legalProductType,
        draftFileName: activeDraft.name,
        draftText: activeDraft.extractedText || '',
        referenceFileNames: activeRefs.map((r) => r.name),
        userInstruction,
        stages: updatedSnapshot,
        modelUsed: resp.model || lastModelUsed,
      });
      setOriginalAiMarkdown(composed);
      setEditableMarkdown(composed);
      setIsDirty(false);

      return updatedSnapshot;
    } catch (err: any) {
      const failedSnapshot = runningSnapshot.map((s) =>
        s.id === stageId
          ? {
              ...s,
              status: 'error' as const,
              errorMessage: err?.message || 'Gagal memproses tahap ini.',
            }
          : s
      );
      setStages(failedSnapshot);
      setErrorMsg(
        `Tahap "${stageId}" mengalami kendala: ${err?.message || 'Terjadi kesalahan server.'}`
      );
      return failedSnapshot;
    }
  };

  const handleStartAnalysis = async () => {
    if (!draftFile?.extractedText) {
      setErrorMsg('Unggah Draf Utama terlebih dahulu sebelum memulai analisis.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    cancelRef.current = false;
    streamBufferRef.current = '';
    summariesRef.current = [];
    setErrorMsg(null);
    setInfoNotice(null);
    setIsAnalyzing(true);
    setIsDirty(false);
    setOriginalAiMarkdown('');
    setEditableMarkdown('');

    const fresh = makeFreshStages().map((s, idx) =>
      idx === 0 ? { ...s, status: 'analyzing' as const } : s
    );
    setStages(fresh);

    const parsedDoc = splitDraft || splitLegalDocument(draftFile.extractedText);
    const activeRefs = referenceFiles
      .filter((f) => f.extractedText && !f.extractError)
      .map((f) => ({ name: f.name, text: f.extractedText || '' }));
    const refNames = activeRefs.map((r) => r.name);
    let currentModel = lastModelUsed || 'gemini-3.5-flash-lite';

    const syncFromStreamBuffer = (isFinal = false) => {
      const parsed = parseStreamedAuditBuffer(streamBufferRef.current);
      const updatedStages = makeFreshStages().map((stage) => {
        const md = parsed.sections[stage.id];
        if (isFinal) {
          return {
            ...stage,
            status: md ? ('completed' as const) : ('skipped' as const),
            markdown: md,
            modelUsed: currentModel,
            completedAt: new Date().toISOString(),
          };
        }
        if (parsed.completedStages.includes(stage.id)) {
          return {
            ...stage,
            status: 'completed' as const,
            markdown: md,
            modelUsed: currentModel,
          };
        }
        if (parsed.activeStage === stage.id) {
          return {
            ...stage,
            status: 'analyzing' as const,
            markdown: md,
            modelUsed: currentModel,
          };
        }
        const stageIdx = ANALYZER_STAGE_ORDER.indexOf(stage.id);
        const activeIdx = parsed.activeStage
          ? ANALYZER_STAGE_ORDER.indexOf(parsed.activeStage)
          : -1;
        if (activeIdx >= 0 && stageIdx < activeIdx) {
          return {
            ...stage,
            status: md ? ('completed' as const) : ('skipped' as const),
            markdown: md,
            modelUsed: currentModel,
          };
        }
        return { ...stage, status: 'pending' as const, markdown: md };
      });

      setStages(updatedStages);

      const composed = composeFullAuditReport({
        legalProductType,
        draftFileName: draftFile.name,
        draftText: draftFile.extractedText || '',
        referenceFileNames: refNames,
        userInstruction,
        stages: updatedStages,
        modelUsed: currentModel,
      });
      setOriginalAiMarkdown(composed);
      setEditableMarkdown(composed);
      setIsDirty(false);

      if (isFinal) {
        summariesRef.current = ANALYZER_STAGE_ORDER.map((id) =>
          parsed.sections[id] ? `[Tahap ${id.toUpperCase()}]: ${parsed.sections[id]!.slice(0, 2200)}` : ''
        ).filter(Boolean);
      }
    };

    try {
      await analyzeDraftStream(
        {
          legalProductType,
          draftFileName: draftFile.name,
          draftText: draftFile.extractedText,
          bodyText: parsedDoc.bodyText,
          lampiranSample: parsedDoc.lampiranSample,
          hasLampiran: parsedDoc.hasLampiran,
          lampiranCharCount: parsedDoc.lampiranCharCount,
          bodyReferencesToLampiran: parsedDoc.bodyReferencesToLampiran,
          referenceFiles: activeRefs,
          userInstruction: userInstruction.trim(),
        },
        {
          signal: controller.signal,
          onStart: (model) => {
            currentModel = model;
            setLastModelUsed(model);
          },
          onChunk: (chunkText) => {
            if (cancelRef.current) return;
            streamBufferRef.current += chunkText;
            syncFromStreamBuffer(false);
          },
          onDone: (model) => {
            currentModel = model;
            setLastModelUsed(model);
            syncFromStreamBuffer(true);
            setCitationAutoNonce((n) => n + 1);
            setInfoNotice(
              parsedDoc.hasLampiran
                ? `Analisis streaming 7 tahap selesai (termasuk Tahap 6 Analisa Lampiran ~${parsedDoc.estimatedLampiranPages} hal.).`
                : 'Analisis streaming 7 tahap selesai (termasuk verifikasi ketiadaan Lampiran pada Tahap 6).'
            );
          },
          onError: (msg) => {
            setErrorMsg(`Streaming analisis mengalami kendala: ${msg}`);
            setStages((prev) =>
              prev.map((s) =>
                s.status === 'analyzing'
                  ? { ...s, status: 'error' as const, errorMessage: msg }
                  : s
              )
            );
          },
        }
      );
    } catch (err: any) {
      if (err?.name === 'AbortError' || cancelRef.current) {
        setInfoNotice('Analisis streaming dihentikan. Hasil yang sudah tertulis tetap tersimpan.');
        setStages((prev) =>
          prev.map((s) =>
            s.status === 'analyzing'
              ? { ...s, status: s.markdown ? ('completed' as const) : ('pending' as const) }
              : s
          )
        );
      } else {
        setErrorMsg(err?.message || 'Gagal menjalankan streaming analisis yuridis.');
        setStages((prev) =>
          prev.map((s) =>
            s.status === 'analyzing'
              ? { ...s, status: 'error' as const, errorMessage: err?.message }
              : s
          )
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  const handleStopAnalysis = () => {
    cancelRef.current = true;
    abortControllerRef.current?.abort();
  };

  const handleRetryStage = async (stageId: AnalyzerStageId) => {
    if (!draftFile?.extractedText || isAnalyzing) return;
    setErrorMsg(null);
    setIsAnalyzing(true);

    const activeRefs = referenceFiles
      .filter((f) => f.extractedText && !f.extractError)
      .map((f) => ({ name: f.name, text: f.extractedText || '' }));

    await runSingleStage(
      stageId,
      stages,
      draftFile,
      activeRefs,
      summariesRef.current.join('\n')
    );

    setIsAnalyzing(false);
  };

  const handleMarkdownChange = (nextVal: string) => {
    setEditableMarkdown(nextVal);
    setIsDirty(nextVal !== originalAiMarkdown);
  };

  const handleResetToAi = () => {
    setEditableMarkdown(originalAiMarkdown);
    setIsDirty(false);
  };

  const handleInsertCitationMatrix = (sectionMarkdown: string) => {
    const markerHeading = '## PERBANDINGAN SITASI REGULASI SEKTORAL PUSAT TERBARU';
    const current = editableMarkdown.trim();
    if (!current) {
      handleMarkdownChange(sectionMarkdown);
      return;
    }

    const existingIdx = current.indexOf(markerHeading);
    if (existingIdx !== -1) {
      const before = current.slice(0, existingIdx).trimEnd();
      handleMarkdownChange(`${before}\n\n---\n\n${sectionMarkdown}`);
      return;
    }

    handleMarkdownChange(`${current}\n\n---\n\n${sectionMarkdown}`);
  };

  const cardSurface = isLight
    ? 'bg-white border-slate-300 shadow-slate-200/70'
    : theme === 'amber-crimson'
    ? 'bg-[#121622] border-[#3B2836]'
    : 'bg-slate-900/90 border-slate-800';

  const inputSurface = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600'
    : theme === 'amber-crimson'
    ? 'bg-[#0B0F19] border-[#3B2836] text-slate-100 placeholder:text-slate-500 focus:border-rose-500'
    : 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500';

  return (
    <div className="space-y-5">
      {/* Feature Header Banner */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors duration-200 ${
          isLight
            ? 'bg-white border-slate-300 shadow-slate-200/70'
            : theme === 'amber-crimson'
            ? 'bg-gradient-to-r from-[#21101B] via-[#141826] to-[#121622] border-[#4A2536]'
            : 'bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border-emerald-500/30'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-200 ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/70 border-rose-500/40 text-amber-300'
                : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
            }`}
          >
            <FileSearch className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className={`text-sm sm:text-base font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                Legislative Draft Analyzer
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  isLight
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950 text-amber-300 border-rose-500/40'
                    : 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                }`}
              >
                Legal Critics &amp; Audit Senior
              </span>
            </div>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              Audit &amp; kritik yuridis mendalam terhadap draf <strong>Perda</strong>, <strong>Perkada</strong>, dan <strong>SK Kepala Daerah</strong> berdasarkan{' '}
              <strong>UU No. 12/2011 jo. UU 15/2019 &amp; UU 13/2022</strong>,{' '}
              <strong>Permendagri No. 80/2015 jo. 120/2018</strong>, serta undang-undang sektoral terbaru (Omnibus Law).
            </p>
          </div>
        </div>

        {/* Quick Sample Loaders */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => loadSampleDraft('perbup')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
              isLight
                ? 'bg-slate-50 hover:bg-emerald-50 border-slate-300 text-slate-700 hover:text-emerald-800'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0F19] hover:bg-rose-950/60 border-[#3B2836] text-rose-100'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Muat Contoh Perbup
          </button>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => loadSampleDraft('sk')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
              isLight
                ? 'bg-slate-50 hover:bg-emerald-50 border-slate-300 text-slate-700 hover:text-emerald-800'
                : theme === 'amber-crimson'
                ? 'bg-[#0B0F19] hover:bg-rose-950/60 border-[#3B2836] text-rose-100'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Muat Contoh SK
          </button>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {errorMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            isLight
              ? 'bg-red-50 border-red-300 text-red-900'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-bold underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {infoNotice && !errorMsg && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            isLight
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : theme === 'amber-crimson'
              ? 'bg-[#191421] border-[#4A2536] text-amber-200'
              : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{infoNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setInfoNotice(null)}
            className="font-bold underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Responsive Workspace Grid */}
      <div className={`grid grid-cols-1 gap-5 ${isFullscreen ? '' : 'lg:grid-cols-12 items-start'}`}>
        {/* LEFT PANEL: Input Controls, Dual Dropzone & Progress Tracker */}
        {!isFullscreen && (
          <div className="lg:col-span-5 space-y-5">
            <div className={`rounded-2xl border p-4 sm:p-5 shadow-lg space-y-5 transition-colors duration-200 ${cardSurface}`}>
              {/* 1. Selector Jenis Produk Hukum */}
              <div className="space-y-2.5">
                <label
                  className={`block text-xs font-bold uppercase tracking-wider ${
                    isLight ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  1. Jenis Produk Hukum yang Dianalisis
                </label>
                <div className="space-y-2">
                  {LEGAL_PRODUCT_TYPE_OPTIONS.map((opt) => {
                    const selected = legalProductType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => setLegalProductType(opt.value)}
                        className={`w-full text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer disabled:opacity-60 ${
                          selected
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-600/30'
                              : theme === 'amber-crimson'
                              ? 'bg-rose-950/45 border-rose-500 ring-1 ring-rose-500/30'
                              : 'bg-emerald-950/45 border-emerald-500 ring-1 ring-emerald-500/30'
                            : isLight
                            ? 'bg-slate-50 border-slate-200 hover:border-slate-400'
                            : theme === 'amber-crimson'
                            ? 'bg-[#0B0F19] border-[#2E202B] hover:border-[#4A2536]'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div
                              className={`text-xs font-bold ${
                                selected
                                  ? isLight
                                    ? 'text-emerald-900'
                                    : 'text-white'
                                  : isLight
                                  ? 'text-slate-800'
                                  : 'text-slate-200'
                              }`}
                            >
                              {opt.label}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                isLight ? 'text-slate-600' : 'text-slate-400'
                              }`}
                            >
                              {opt.subtitle}
                            </div>
                            <div
                              className={`text-[10px] mt-1 font-medium ${
                                selected
                                  ? isLight
                                    ? 'text-emerald-700'
                                    : theme === 'amber-crimson'
                                    ? 'text-amber-300'
                                    : 'text-emerald-300'
                                  : isLight
                                  ? 'text-slate-500'
                                  : 'text-slate-500'
                              }`}
                            >
                              {opt.nature}
                            </div>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                              selected
                                ? isLight
                                  ? 'border-emerald-700'
                                  : theme === 'amber-crimson'
                                  ? 'border-rose-500'
                                  : 'border-emerald-400'
                                : isLight
                                ? 'border-slate-300'
                                : 'border-slate-600'
                            }`}
                          >
                            {selected && (
                              <div
                                className={`w-2 h-2 rounded-full ${
                                  isLight
                                    ? 'bg-emerald-700'
                                    : theme === 'amber-crimson'
                                    ? 'bg-rose-500'
                                    : 'bg-emerald-400'
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Dropzone 1 (Wajib - Draf Utama) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    className={`text-xs font-bold uppercase tracking-wider ${
                      isLight ? 'text-slate-900' : 'text-slate-100'
                    }`}
                  >
                    2. Draf Utama (Wajib)
                  </label>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      isLight
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-rose-950/70 text-rose-300 border-rose-500/40'
                    }`}
                  >
                    PDF / DOCX / TXT
                  </span>
                </div>

                <input
                  ref={mainInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) processMainDraftFile(file);
                    e.target.value = '';
                  }}
                />

                {!draftFile ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragMain(true);
                    }}
                    onDragLeave={() => setIsDragMain(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragMain(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) processMainDraftFile(file);
                    }}
                    onClick={() => mainInputRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all duration-200 ${
                      isDragMain
                        ? isLight
                          ? 'border-emerald-600 bg-emerald-50'
                          : theme === 'amber-crimson'
                          ? 'border-rose-500 bg-rose-950/30'
                          : 'border-emerald-400 bg-emerald-950/30'
                        : isLight
                        ? 'border-slate-300 bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50/40'
                        : theme === 'amber-crimson'
                        ? 'border-[#3B2836] bg-[#0B0F19] hover:border-rose-500/60'
                        : 'border-slate-700 bg-slate-950/70 hover:border-emerald-500/60'
                    }`}
                  >
                    <UploadCloud
                      className={`w-7 h-7 mx-auto mb-2 ${
                        isLight
                          ? 'text-emerald-700'
                          : theme === 'amber-crimson'
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    />
                    <p
                      className={`text-xs font-semibold ${
                        isLight ? 'text-slate-800' : 'text-slate-200'
                      }`}
                    >
                      Seret &amp; lepas draf peraturan/SK di sini
                    </p>
                    <p
                      className={`text-[11px] mt-1 ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      atau klik untuk memilih berkas (.pdf, .docx, .txt)
                    </p>
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-3.5 transition-colors ${
                      draftFile.extractError
                        ? isLight
                          ? 'bg-red-50 border-red-300'
                          : 'bg-rose-950/40 border-rose-500/40'
                        : isLight
                        ? 'bg-emerald-50/60 border-emerald-300'
                        : theme === 'amber-crimson'
                        ? 'bg-rose-950/25 border-rose-500/40'
                        : 'bg-emerald-950/30 border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {draftFile.isExtracting ? (
                          <Loader2 className="w-4 h-4 mt-0.5 animate-spin shrink-0 text-amber-400" />
                        ) : draftFile.extractError ? (
                          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" />
                        ) : (
                          <FileText
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isLight ? 'text-emerald-700' : 'text-emerald-400'
                            }`}
                          />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold truncate ${
                              isLight ? 'text-slate-900' : 'text-slate-100'
                            }`}
                          >
                            {draftFile.name}
                          </p>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              isLight ? 'text-slate-600' : 'text-slate-400'
                            }`}
                          >
                            {formatFileSize(draftFile.size)}
                            {draftFile.isExtracting && ' • Mengekstrak teks dokumen...'}
                            {draftFile.charCount !== undefined && !draftFile.isExtracting && (
                              <>
                                {' '}
                                •{' '}
                                <span className="font-semibold">
                                  {draftFile.charCount.toLocaleString('id-ID')} karakter
                                </span>
                              </>
                            )}
                          </p>
                          {splitDraft && !draftFile.isExtracting && !draftFile.extractError && (
                            <p
                              className={`text-[10px] mt-1 font-medium ${
                                isLight
                                  ? 'text-emerald-800'
                                  : theme === 'amber-crimson'
                                  ? 'text-amber-300/90'
                                  : 'text-emerald-300/90'
                              }`}
                            >
                              Parser aktif • Batang Tubuh: {splitDraft.bodyCharCount.toLocaleString('id-ID')} kar.
                              {splitDraft.hasLampiran
                                ? ` • Lampiran: ~${splitDraft.estimatedLampiranPages} hal.${splitDraft.isLampiranSampled ? ' (sampel otomatis)' : ''}`
                                : ' • Tanpa Lampiran'}
                            </p>
                          )}
                          {draftFile.extractError && (
                            <p className="text-[11px] text-rose-500 mt-1 font-medium">
                              {draftFile.extractError}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => setDraftFile(null)}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors disabled:opacity-40 ${
                          isLight
                            ? 'text-slate-500 hover:bg-white hover:text-red-600'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-rose-400'
                        }`}
                        title="Hapus draf utama"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Dropzone 2 (Opsional - Bahan Rujukan Pembanding Multi-File) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      isLight ? 'text-slate-900' : 'text-slate-100'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 opacity-80" />
                    <span>3. Bahan Rujukan Pembanding (Opsional)</span>
                  </label>
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                      isLight
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    Multi-File
                  </span>
                </div>

                <input
                  ref={refInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) processReferenceFiles(e.target.files);
                    e.target.value = '';
                  }}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragRef(true);
                  }}
                  onDragLeave={() => setIsDragRef(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragRef(false);
                    if (e.dataTransfer.files?.length) {
                      processReferenceFiles(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => refInputRef.current?.click()}
                  className={`rounded-xl border border-dashed p-3.5 text-center cursor-pointer transition-all duration-200 ${
                    isDragRef
                      ? isLight
                        ? 'border-emerald-600 bg-emerald-50'
                        : 'border-amber-400 bg-amber-950/20'
                      : isLight
                      ? 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
                      : theme === 'amber-crimson'
                      ? 'border-[#3B2836] bg-[#0B0F19] hover:border-[#5D364B]'
                      : 'border-slate-700 bg-slate-950/50 hover:border-slate-600'
                  }`}
                >
                  <p
                    className={`text-[11px] font-semibold ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    + Tambah UU, PP, Permendagri, atau Pedoman Teknis sebagai batu uji
                  </p>
                  <p
                    className={`text-[10px] mt-0.5 ${
                      isLight ? 'text-slate-500' : 'text-slate-500'
                    }`}
                  >
                    Mendukung unggah banyak berkas sekaligus (PDF / DOCX / TXT)
                  </p>
                </div>

                {referenceFiles.length > 0 && (
                  <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {referenceFiles.map((ref) => (
                      <li
                        key={ref.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[11px] ${
                          ref.extractError
                            ? isLight
                              ? 'bg-red-50 border-red-200 text-red-800'
                              : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                            : isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-800'
                            : 'bg-slate-950/70 border-slate-800 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {ref.isExtracting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-amber-400" />
                          ) : ref.extractError ? (
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                          ) : (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isLight ? 'text-emerald-700' : 'text-emerald-400'
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{ref.name}</div>
                            <div
                              className={`text-[10px] ${
                                isLight ? 'text-slate-500' : 'text-slate-400'
                              }`}
                            >
                              {ref.isExtracting
                                ? 'Mengekstrak teks...'
                                : ref.extractError
                                ? ref.extractError
                                : `${formatFileSize(ref.size)} • ${(ref.charCount || 0).toLocaleString('id-ID')} kar.`}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() =>
                            setReferenceFiles((prev) => prev.filter((i) => i.id !== ref.id))
                          }
                          className={`p-1 rounded cursor-pointer disabled:opacity-40 ${
                            isLight
                              ? 'text-slate-400 hover:text-red-600'
                              : 'text-slate-500 hover:text-rose-400'
                          }`}
                          title="Hapus bahan rujukan"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 4. Chatbox Instruksi Khusus */}
              <div className="space-y-2">
                <label
                  htmlFor="analyzer-user-instruction"
                  className={`block text-xs font-bold uppercase tracking-wider ${
                    isLight ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  4. Arahan Fokus Analisis (Opsional)
                </label>
                <textarea
                  id="analyzer-user-instruction"
                  rows={3}
                  disabled={isAnalyzing}
                  value={userInstruction}
                  onChange={(e) => setUserInstruction(e.target.value)}
                  placeholder="Contoh: Fokuskan kritik pada kewenangan daerah dan kesesuaian dengan UU Kesehatan terbaru..."
                  className={`w-full rounded-xl border p-3 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-colors duration-200 disabled:opacity-60 ${inputSurface}`}
                />
              </div>

              {/* 5. Action Buttons */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!canStartAnalysis}
                  onClick={handleStartAnalysis}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-lg transition-all duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isLight
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-emerald-900/15'
                      : theme === 'amber-crimson'
                      ? 'bg-gradient-to-r from-rose-700 to-rose-600 hover:from-rose-600 hover:to-rose-500 text-white shadow-rose-950/50'
                      : 'bg-gradient-to-r from-emerald-700 to-emerald-600 hover:from-emerald-600 hover:to-emerald-500 text-white shadow-emerald-950/50'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menganalisis Secara Berurutan...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Mulai Analisis Yuridis Komprehensif</span>
                    </>
                  )}
                </button>

                {isAnalyzing && (
                  <button
                    type="button"
                    onClick={handleStopAnalysis}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      isLight
                        ? 'bg-red-50 hover:bg-red-100 border-red-300 text-red-700'
                        : 'bg-rose-950/70 hover:bg-rose-900 border-rose-500/40 text-rose-200'
                    }`}
                    title="Hentikan setelah tahap berjalan selesai"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </button>
                )}
              </div>
            </div>

            {/* Real-Time Sequential Progress Tracker */}
            <AnalyzerProgressTracker
              stages={stages}
              legalProductType={legalProductType}
              isRunning={isAnalyzing}
              onRetryStage={handleRetryStage}
              onSelectStage={(stageId) =>
                setJumpRequest({ stageId, nonce: Date.now() })
              }
              activeJumpStageId={jumpRequest?.stageId || null}
            />
          </div>
        )}

        {/* RIGHT PANEL: Rich Document Viewer & Editor */}
        <div className={isFullscreen ? 'min-w-0' : 'lg:col-span-7 min-w-0'}>
          <AnalyzerDocumentEditor
            markdown={editableMarkdown}
            originalAiMarkdown={originalAiMarkdown}
            onMarkdownChange={handleMarkdownChange}
            onResetToAi={handleResetToAi}
            isDirty={isDirty}
            isAnalyzing={isAnalyzing}
            legalProductType={legalProductType}
            draftFileName={draftFile?.name || 'Draf_Regulasi'}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
            jumpRequest={jumpRequest}
            citationSummary={citationSummary}
          />
        </div>
      </div>

      {/* Automatic Citation Comparison Panel below Legislative Draft Analyzer */}
      <CitationComparisonPanel
        draftText={draftFile?.extractedText || ''}
        draftFileName={draftFile?.name || 'Draf_Regulasi'}
        legalProductType={legalProductType}
        reportMarkdown={editableMarkdown}
        isAnalyzing={isAnalyzing}
        autoTriggerNonce={citationAutoNonce}
        onInsertToReport={handleInsertCitationMatrix}
        onSummaryChange={setCitationSummary}
      />
    </div>
  );
};
