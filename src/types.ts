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

export type AppNavSection =
  | 'drafting'
  | 'analyzer'
  | 'legal-opinion'
  | 'telaahan-staf'
  | 'pustaka-regulasi';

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

export type LegalOpinionStageId = 'facts' | 'issues' | 'analysis' | 'conclusion';

export type LegalOpinionStageStatus = 'pending' | 'active' | 'completed' | 'error';

export interface LegalOpinionStageItem {
  id: LegalOpinionStageId;
  order: number;
  title: string;
  shortTitle: string;
  status: LegalOpinionStageStatus;
}

export interface LegalOpinionAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  isImage: boolean;
  /** Preview data URL untuk thumbnail gambar (.jpg/.png) */
  previewUrl?: string;
  /** Teks hasil ekstraksi (.pdf/.docx/.txt) */
  extractedText?: string;
  /** Base64 murni (tanpa prefix data:...) untuk lampiran gambar multimodal atau fallback PDF */
  base64Data?: string;
  isExtracting?: boolean;
  extractError?: string;
}

export interface GroundedSourceItem {
  title: string;
  uri: string;
  domain?: string;
}

export interface LegalOpinionChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachments?: Array<{
    name: string;
    size: number;
    type: string;
    isImage: boolean;
    previewUrl?: string;
  }>;
  stages?: LegalOpinionStageItem[];
  hasUpdatedDocument?: boolean;
  isStreaming?: boolean;
  modelUsed?: string;
  groundedSources?: GroundedSourceItem[];
  groundingMode?: 'google-search' | 'quota-fallback' | 'closed-mode';
  groundingNotice?: string;
}

export interface LegalOpinionStreamRequest {
  query: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: Array<{
    name: string;
    type: string;
    isImage: boolean;
    extractedText?: string;
    base64Data?: string;
  }>;
  currentOpinionMarkdown?: string;
  useWebGrounding?: boolean;
}

export interface TelaahanStafConfig {
  kepadaYth: string;
  dari: string;
  sifat: string;
  lampiran: string;
  tanggal?: string;
  nomor?: string;
}

export type TelaahanStafStageId = 'inventory' | 'legal_check' | 'risk_analysis' | 'drafting';

export type TelaahanStafStageStatus = 'pending' | 'active' | 'completed' | 'error';

export interface TelaahanStafStageItem {
  id: TelaahanStafStageId;
  order: number;
  title: string;
  shortTitle: string;
  status: TelaahanStafStageStatus;
}

export interface TelaahanStafChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachments?: Array<{
    name: string;
    size: number;
    type: string;
    isImage: boolean;
    previewUrl?: string;
  }>;
  stages?: TelaahanStafStageItem[];
  hasUpdatedDocument?: boolean;
  isStreaming?: boolean;
  modelUsed?: string;
  groundedSources?: GroundedSourceItem[];
  groundingMode?: 'google-search' | 'quota-fallback' | 'closed-mode';
  groundingNotice?: string;
}

export interface TelaahanStafStreamRequest {
  query: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: Array<{
    name: string;
    type: string;
    isImage: boolean;
    extractedText?: string;
    base64Data?: string;
  }>;
  config: TelaahanStafConfig;
  currentDocumentMarkdown?: string;
  useWebGrounding?: boolean;
}

export type PustakaCategory =
  | 'UUD_UU_PERPPU'
  | 'PP_PERPRES'
  | 'PERMEN_LEMBAGA'
  | 'PERDA_PERKADA'
  | 'PUTUSAN_MA_MK';

export type PustakaStatus = 'Berlaku' | 'Diubah Sebagian' | 'Dicabut';

export interface PustakaRegulationItem {
  id: string;
  category: PustakaCategory;
  bidangHukum?: string;
  jenisNomorTahun: string;
  judulLengkap: string;
  status: PustakaStatus;
  catatanStatus?: string;
  ringkasanMateri: string;
  pasalKunci: string[];
  sumberPortal: string;
  tautanResmi?: string;
  fullText?: string;
  sourceType: 'jdih-search' | 'upload-internal' | 'curated-seed';
  fileName?: string;
  lastVerifiedAt?: string;
  createdAt: string;
  groundingMode?: 'google-search' | 'quota-fallback';
  groundingNotice?: string;
  groundedSources?: GroundedSourceItem[];
}

export type PustakaBridgeTarget = 'drafting' | 'analyzer' | 'legal-opinion' | 'telaahan-staf';

export interface PustakaBridgePayload {
  nonce: number;
  regulation: PustakaRegulationItem;
  formattedFileName: string;
  formattedText: string;
}

