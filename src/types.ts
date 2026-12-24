/**
 * Shared types for ADHI LEGAL DRAFTING SYSTEM
 */

export type DocumentTab =
  | 'bundle'
  | 'naskah_akademik'
  | 'draft_regulasi'
  | 'penjelasan_akademis'
  | 'manual_integrasi';

export type RegulationType = 'PERBUP' | 'PERDA' | 'PERWALI' | 'KEPBUP';

export type DocumentTypeValue = 'Perbup' | 'Perda' | 'SK Bupati';

export interface ReferenceFileInfo {
  name: string;
  size: number;
  type: string;
  base64?: string;
  downloadUrl?: string;
  rawTextPreview?: string;
}

export interface LegalDraftRequest {
  command: string;
  documentType?: DocumentTypeValue | string;
  statutoryFileUrl?: string | null;
  empiricalFileUrl?: string | null;
  statutoryFileName?: string;
  statutoryBase64?: string;
  statutoryFileType?: string;
  empiricalFileName?: string;
  fileUrl?: string;
  fileBase64?: string;
  fileName?: string;
  fileType?: string;
}

export interface LegalDraftResponse {
  success: boolean;
  model: string;
  command: string;
  documentType?: string;
  hasReferenceFile: boolean;
  referenceFileName?: string | null;
  extractedDataLength?: number;
  markdown: string;
  generatedAt: string;
  error?: string;
  message?: string;
}

export type VisualTheme = 'default-dark' | 'light-judicial' | 'amber-crimson';

export interface ThemeMetadata {
  suggested_theme?: string;
  document_type?: string;
  jurisdiction?: string;
}

export interface ParsedLegalBundle {
  raw: string;
  title: string;
  naskahAkademik: string;
  draftRegulasi: string;
  penjelasanAkademis: string;
  modelUsed?: string;
  themeMetadata?: ThemeMetadata;
}

export interface SamplePrompt {
  id: string;
  title: string;
  jurisdiction: string;
  regulationType: RegulationType;
  prompt: string;
  sampleDatasetDescription: string;
  sampleDatasetText?: string;
}

export type AppNavSection = 'drafting' | 'analyzer';

export type AnalyzerLegalProductType = 'Perda' | 'Perkada' | 'SK';

export type AnalyzerStageId =
  | 'judul'
  | 'menimbang'
  | 'mengingat'
  | 'memperhatikan'
  | 'batang_tubuh'
  | 'lampiran'
  | 'ringkasan_eksekutif';

export type AnalyzerStageStatus = 'pending' | 'analyzing' | 'completed' | 'skipped' | 'error';

export interface AnalyzerStageItem {
  id: AnalyzerStageId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  status: AnalyzerStageStatus;
  markdown?: string;
  modelUsed?: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface AuditIndicatorScore {
  label: string;
  score: number;
}

export interface AuditScorecardData {
  overallScore: number | null;
  statusVerdict: string;
  indicators: AuditIndicatorScore[];
  redFlags: string[];
}

export interface AnalyzerUploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  extractedText?: string;
  charCount?: number;
  isExtracting?: boolean;
  extractError?: string;
}

export interface ExtractDocumentTextResponse {
  success: boolean;
  fileName: string;
  mimeType: string;
  size: number;
  charCount: number;
  text: string;
  message?: string;
}

export interface AnalyzeStageRequest {
  stage: AnalyzerStageId;
  legalProductType: AnalyzerLegalProductType;
  draftFileName: string;
  draftText: string;
  referenceFiles: Array<{ name: string; text: string }>;
  userInstruction: string;
  previousSummaries: string;
}

export interface AnalyzeStageResponse {
  success: boolean;
  stage: AnalyzerStageId;
  legalProductType: AnalyzerLegalProductType;
  model: string;
  markdown: string;
  summary: string;
  completedAt: string;
  message?: string;
}

export interface AnalyzeStreamRequest {
  legalProductType: AnalyzerLegalProductType;
  draftFileName: string;
  draftText: string;
  bodyText?: string;
  lampiranSample?: string;
  hasLampiran?: boolean;
  lampiranCharCount?: number;
  bodyReferencesToLampiran?: string;
  referenceFiles: Array<{ name: string; text: string }>;
  userInstruction: string;
}
