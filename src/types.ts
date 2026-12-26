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
  | 'pustaka-regulasi'
  | 'consultation-room';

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

export type CitationComparisonStatus =
  | 'Berlaku'
  | 'Diubah Sebagian'
  | 'Dicabut'
  | 'Perlu Verifikasi';

export type CitationHierarchyTier =
  | 'UUD 1945'
  | 'TAP MPR'
  | 'UU / Perppu'
  | 'PP'
  | 'Perpres'
  | 'Permen / Lembaga'
  | 'Perda / Perkada / Daerah';

export type VerticalSyncAlignment =
  | 'Selaras'
  | 'Perlu Pemutakhiran'
  | 'Konflik Norma';

export type VerticalSyncOverallStatus =
  | 'SINKRON PENUH'
  | 'PERLU HARMONISASI'
  | 'RISIKO KONFLIK VERTIKAL';

export interface MissingMandatoryRegulation {
  regulasi: string;
  tingkatHierarki: CitationHierarchyTier;
  alasanWajib: string;
  tautanResmi?: string;
}

export interface CitationComparisonRow {
  sitasiDalamDraf: string;
  lokasiDalamDraf: string;
  tingkatHierarki?: CitationHierarchyTier;
  kesesuaianVertikal?: VerticalSyncAlignment;
  statusKeberlakuan: CitationComparisonStatus;
  regulasiPusatTerbaru: string;
  ringkasanPerubahan: string;
  rekomendasiPenyesuaian: string;
  tautanResmi?: string;
}

export interface CitationComparisonRequest {
  draftFileName: string;
  legalProductType: AnalyzerLegalProductType;
  draftText: string;
  reportMarkdown?: string;
}

export interface CitationComparisonResponse {
  success: boolean;
  ringkasanUmum: string;
  totalSitasi: number;
  perluPembaruan: number;
  skorSinkronisasiVertikal?: number;
  statusSinkronisasiVertikal?: VerticalSyncOverallStatus;
  regulasiWajibHilang?: MissingMandatoryRegulation[];
  rows: CitationComparisonRow[];
  groundedSources: GroundedSourceItem[];
  groundingMode: 'google-search' | 'quota-fallback';
  groundingNotice?: string;
  model: string;
  checkedAt: string;
}

export type LegalOpinionMethod = 'FIRAC' | 'CIRAC' | 'IRAC';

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
  method?: LegalOpinionMethod;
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
  method?: LegalOpinionMethod;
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

export interface LegalConsultationChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  followUpSuggestions?: string[];
  timestamp: string;
  attachments?: Array<{
    name: string;
    size: number;
    type: string;
    isImage: boolean;
    previewUrl?: string;
  }>;
  isStreaming?: boolean;
  modelUsed?: string;
  groundedSources?: GroundedSourceItem[];
  groundingMode?: 'google-search' | 'quota-fallback' | 'closed-mode';
  groundingNotice?: string;
}

export interface LegalConsultationStreamRequest {
  query: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: Array<{
    name: string;
    type: string;
    isImage: boolean;
    extractedText?: string;
    base64Data?: string;
  }>;
  useWebGrounding?: boolean;
}

export interface ConsultationBridgePayload {
  nonce: number;
  target: 'legal-opinion' | 'telaahan-staf';
  referenceFileName: string;
  transcriptText: string;
  promptText: string;
}

export interface LegalConsultationSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  isPinned?: boolean;
  messages: LegalConsultationChatMessage[];
}

export type ExecutiveBriefModuleType =
  | 'draft_analyzer'
  | 'legal_opinion'
  | 'telaahan_staf';

export type ExecutiveBriefDecisionStatus =
  | 'DITUNDA UNTUK PENYEMPURNAAN'
  | 'SETUJUI DENGAN CATATAN REVISI'
  | 'LAYAK DITETAPKAN'
  | 'PERLU KAJIAN LANJUTAN';

export type ExecutiveBriefRiskLevel = 'KRITIS' | 'SEDANG' | 'MINOR' | 'AMAN';

export interface ExecutiveBriefRiskItem {
  level: ExecutiveBriefRiskLevel;
  title: string;
  impact: string;
}

export interface ExecutiveBriefDecisionOption {
  opsi: string;
  implikasi: string;
  direkomendasikan: boolean;
}

export interface ExecutiveBriefActionItem {
  step: string;
  owner: string;
  timeline: string;
}

export interface ExecutiveBriefCitationSummary {
  totalSitasi: number;
  perluPembaruan: number;
  dicabut: number;
  diubah: number;
  ringkasanUmum?: string;
}

export interface ExecutiveBriefData {
  perihal: string;
  tujuan: string;
  klasifikasi: string;
  rekomendasiKeputusan: ExecutiveBriefDecisionStatus;
  alasanKeputusanSingkat: string;
  ringkasanEksekutif: string;
  skorKepatuhan?: number | null;
  temuanUtama: string[];
  risikoDanDampak: ExecutiveBriefRiskItem[];
  opsiKeputusanPimpinan: ExecutiveBriefDecisionOption[];
  rencanaTindakLanjut: ExecutiveBriefActionItem[];
  catatanSitasiTerbaru: string;
  tanggalDokumen: string;
  sumberModul: ExecutiveBriefModuleType;
  sourceMode: 'ai-synthesized' | 'local-extracted';
  sourceNotice?: string;
  model?: string;
}

export interface ExecutiveBriefRequest {
  moduleType: ExecutiveBriefModuleType;
  documentMarkdown: string;
  contextLabel?: string;
  recipientTitle?: string;
  scorecardScore?: number | null;
  citationSummary?: ExecutiveBriefCitationSummary | null;
}

