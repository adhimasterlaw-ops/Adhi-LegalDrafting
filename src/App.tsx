/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LegalHeader } from './components/LegalHeader';
import { DashboardSidebar } from './components/DashboardSidebar';
import { LandingPage } from './components/LandingPage';
import { PanduanPenggunaanModal } from './components/PanduanPenggunaanModal';
import { PromptDraftingBox } from './components/PromptDraftingBox';
import { StatutoryUploadCard } from './components/StatutoryUploadCard';
import { DocumentWorkspace } from './components/DocumentWorkspace';
import { CodeManualModal } from './components/CodeManualModal';
import { LegislativeDraftAnalyzer } from './components/analyzer/LegislativeDraftAnalyzer';
import { LegalOpinionWorkspace } from './components/legal-opinion/LegalOpinionWorkspace';
import { TelaahanStafWorkspace } from './components/telaahan-staf/TelaahanStafWorkspace';
import { PustakaRegulasiWorkspace } from './components/pustaka-regulasi/PustakaRegulasiWorkspace';
import { LegalConsultationRoomWorkspace } from './components/consultation-room/LegalConsultationRoomWorkspace';
import {
  ReferenceFileInfo,
  ParsedLegalBundle,
  DocumentTypeValue,
  AppNavSection,
  PustakaBridgePayload,
  PustakaBridgeTarget,
  PustakaRegulationItem,
  ConsultationBridgePayload,
} from './types';
import { requestLegalDraft, parseLegalBundle } from './services/legalDraftService';
import {
  buildRegulationReferenceText,
  sanitizeReferenceFileName,
} from './services/pustakaRegulasiService';
import { SAMPLE_LEGAL_PROMPTS } from './data/sampleLegalPrompts';
import { ShieldCheck, Info, Scale, CheckCircle2, FileText } from 'lucide-react';
import { BENCHMARK_BADUNG_LEGAL_BUNDLE } from './data/benchmarkLegalBundle';
import { useAppTheme } from './context/ThemeContext';

export default function App() {
  const { theme, isLight } = useAppTheme();
  const [viewMode, setViewMode] = useState<'landing' | 'workspace'>('landing');
  const [activeSection, setActiveSection] = useState<AppNavSection>('consultation-room');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [command, setCommand] = useState<string>(SAMPLE_LEGAL_PROMPTS[0].prompt);
  const [documentType, setDocumentType] = useState<DocumentTypeValue>('Perbup');
  const [referenceFile, setReferenceFile] = useState<ReferenceFileInfo | null>(null);
  const [statutoryFile, setStatutoryFile] = useState<ReferenceFileInfo | null>(null);
  const [statutoryFileUrl, setStatutoryFileUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [progressStep, setProgressStep] = useState<string>('');
  const [legalBundle, setLegalBundle] = useState<ParsedLegalBundle>(() =>
    parseLegalBundle(BENCHMARK_BADUNG_LEGAL_BUNDLE, 'ADHI LEXIA Engine (Standar Emas JDIH)')
  );
  const [isCodeManualOpen, setIsCodeManualOpen] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentModel, setCurrentModel] = useState<string>('ADHI LEXIA Engine (Standar Emas JDIH)');
  const [analyzerBridge, setAnalyzerBridge] = useState<PustakaBridgePayload | null>(null);
  const [opinionBridge, setOpinionBridge] = useState<PustakaBridgePayload | null>(null);
  const [telaahanBridge, setTelaahanBridge] = useState<PustakaBridgePayload | null>(null);
  const [consultationBridge, setConsultationBridge] = useState<ConsultationBridgePayload | null>(null);

  const handleEnterWorkspace = (targetSection?: AppNavSection) => {
    setActiveSection(targetSection ?? 'consultation-room');
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendRegulationAsReference = (
    target: PustakaBridgeTarget,
    regulation: PustakaRegulationItem
  ) => {
    const formattedText = buildRegulationReferenceText(regulation);
    const formattedFileName = sanitizeReferenceFileName(regulation.jenisNomorTahun);
    const payload: PustakaBridgePayload = {
      nonce: Date.now(),
      regulation,
      formattedFileName,
      formattedText,
    };

    if (target === 'drafting') {
      const encodedBase64 = `data:text/plain;base64,${btoa(
        unescape(encodeURIComponent(formattedText))
      )}`;
      setStatutoryFile({
        name: formattedFileName,
        size: new Blob([formattedText]).size,
        type: 'text/plain',
        base64: encodedBase64,
        rawTextPreview: formattedText,
      });
      setStatutoryFileUrl(null);
      setActiveSection('drafting');
      setTimeout(() => {
        const el = document.getElementById('statutory-override-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return;
    }

    if (target === 'analyzer') {
      setAnalyzerBridge(payload);
      setActiveSection('analyzer');
      return;
    }

    if (target === 'legal-opinion') {
      setOpinionBridge(payload);
      setActiveSection('legal-opinion');
      return;
    }

    setTelaahanBridge(payload);
    setActiveSection('telaahan-staf');
  };

  const handleForwardFromConsultationRoom = (payload: ConsultationBridgePayload) => {
    setConsultationBridge(payload);
    setActiveSection(payload.target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Inisialisasi awal dengan data empiris Kabupaten Badung agar aplikasi langsung siap dicoba
  useEffect(() => {
    const initialSample = SAMPLE_LEGAL_PROMPTS[0];
    if (initialSample.sampleDatasetText) {
      const simulatedBlob = new Blob([initialSample.sampleDatasetText], { type: 'text/plain' });
      const reader = new FileReader();
      reader.onload = () => {
        setReferenceFile({
          name: 'Profil_Kesehatan_Empiris_Kab_Badung_2024.txt',
          size: simulatedBlob.size,
          type: 'text/plain',
          base64: reader.result as string,
          rawTextPreview: initialSample.sampleDatasetText,
        });
      };
      reader.readAsDataURL(simulatedBlob);
    }
  }, []);

  // Handler eksekusi perancangan hukum
  const handleGenerateDraft = async () => {
    if (!command.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    
    const steps = [
      'Menyiapkan payload perintah & berkas referensi dual-track...',
      statutoryFileUrl
        ? 'Memvalidasi standar amandemen yuridis baru (override aktif)...'
        : 'Menyelaraskan vertikal dengan baseline UU No. 17/2023 & PP No. 28/2024...',
      'Mengekstrak data empiris & tabel statistik kesehatan daerah...',
      'Memformulasikan norma JDIH: Konsiderans, Dasar Hukum, Batang Tubuh...',
      'Menyusun Penjelasan Rigid Pasal Demi Pasal & Naskah Akademik...',
      'Memvalidasi kepatuhan standar JDIH RI & anti-ambiguitas medis...',
      'Merapikan berkas Three-in-One Legal Bundle...',
    ];
    let stepIndex = 0;
    setProgressStep(steps[0]);

    const intervalId = setInterval(() => {
      stepIndex = (stepIndex + 1) % steps.length;
      setProgressStep(steps[stepIndex]);
    }, 2800);

    try {
      const empiricalUrl = referenceFile?.downloadUrl || referenceFile?.base64 || null;

      // Payload resmi yang mengirim kedua track berkas ke backend
      const response = await requestLegalDraft({
        command: command.trim(),
        documentType: documentType,
        statutoryFileUrl: statutoryFileUrl || null,
        empiricalFileUrl: empiricalUrl,
        // Properti tambahan untuk fallback ekstraksi biner & preview nama berkas
        statutoryFileName: statutoryFile?.name,
        statutoryBase64: statutoryFile?.base64,
        statutoryFileType: statutoryFile?.type,
        empiricalFileName: referenceFile?.name,
        fileUrl: referenceFile?.downloadUrl,
        fileBase64: referenceFile?.base64,
        fileName: referenceFile?.name,
        fileType: referenceFile?.type,
      });

      if (!response.success || !response.markdown) {
        throw new Error(response.message || 'Gagal menerima berkas legal drafting.');
      }

      if (response.model) {
        setCurrentModel(response.model);
      }
      const parsed = parseLegalBundle(response.markdown, response.model);
      setLegalBundle(parsed);

      // Scroll halus ke workspace dokumen
      setTimeout(() => {
        const workspaceEl = document.getElementById('legal-workspace-section');
        if (workspaceEl) {
          workspaceEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 150);
    } catch (err: any) {
      console.error('Error saat proses legal drafting:', err);
      setErrorMsg(err.message || 'Terjadi kesalahan jaringan atau server saat memproses perancangan hukum.');
    } finally {
      clearInterval(intervalId);
      setIsLoading(false);
      setProgressStep('');
    }
  };

  return (
    <div
      className={`min-h-screen font-sans transition-colors duration-200 ${
        isLight
          ? 'bg-[#FAFAFA] text-slate-900 selection:bg-emerald-500/20 selection:text-emerald-900'
          : theme === 'amber-crimson'
          ? 'bg-[#0B0F19] text-slate-100 selection:bg-rose-500/30 selection:text-rose-200'
          : 'bg-[#0F172A] text-slate-100 selection:bg-amber-500/30 selection:text-amber-200'
      }`}
    >
      {/* Halaman Beranda Utama (Landing / Welcome Page) */}
      {viewMode === 'landing' && (
        <LandingPage
          onEnterWorkspace={handleEnterWorkspace}
          onOpenGuide={() => setIsGuideOpen(true)}
        />
      )}

      {/* Dashboard Workspace dengan Sidebar Kiri Collapsible + Mobile Drawer */}
      <div className={viewMode === 'workspace' ? 'min-h-screen flex' : 'hidden'}>
        <DashboardSidebar
          activeSection={activeSection}
          onSectionChange={setActiveSection}
          onBackToHome={() => {
            setViewMode('landing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenGuide={() => setIsGuideOpen(true)}
          onOpenCodeManual={() => setIsCodeManualOpen(true)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Slim Top Workspace Header */}
          <LegalHeader
            activeSection={activeSection}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          />

          {/* Main Container */}
          <main
            className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 transition-all duration-200 ${
              activeSection === 'legal-opinion' || activeSection === 'telaahan-staf'
                ? 'max-w-[1600px]'
                : 'max-w-7xl'
            }`}
          >
        <div className={activeSection === 'drafting' ? 'space-y-6' : 'hidden'}>
        {/* Harmonization & Compliance Banner */}
        <div
          className={`rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg border transition-colors duration-200 ${
            isLight
              ? 'bg-white border-slate-300 shadow-slate-200/70'
              : theme === 'amber-crimson'
              ? 'bg-gradient-to-r from-[#1E1019] via-[#151A27] to-[#151A27] border-[#4A2536]'
              : 'bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border-amber-500/30'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-200 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'bg-rose-950/70 border-rose-500/40 text-amber-300'
                  : 'bg-amber-900/60 border-amber-500/40 text-amber-300'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    isLight
                      ? 'text-emerald-800'
                      : theme === 'amber-crimson'
                      ? 'text-amber-300'
                      : 'text-amber-200'
                  }`}
                >
                  STANDAR YURIDIS TERBARU RI (POST-OMNIBUS HEALTH LAW)
                </h2>
                {statutoryFile && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isLight
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                    }`}
                  >
                    Amandemen Baru Aktif
                  </span>
                )}
              </div>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Harmonisasi baku <strong>UU No. 17 Tahun 2023</strong> tentang Kesehatan &amp;{' '}
                <strong>PP No. 28 Tahun 2024</strong> (Peraturan Pelaksana UU Kesehatan) untuk kewenangan daerah.
              </p>
              <p
                className={`text-[11px] font-medium mt-1 ${
                  isLight
                    ? 'text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'text-rose-300'
                    : 'text-amber-400'
                }`}
              >
                Baseline: UU No. 17/2023 &amp; PP No. 28/2024. Upload a new PDF below to override with a newer law dynamically.
              </p>
            </div>
          </div>
          <div
            className={`flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg border shrink-0 transition-colors duration-200 ${
              isLight
                ? 'bg-slate-100 border-slate-300 text-slate-600'
                : theme === 'amber-crimson'
                ? 'bg-[#0D121F] border-[#3B2836] text-slate-400'
                : 'bg-slate-950/70 border-slate-800 text-slate-400'
            }`}
          >
            <span>Model:</span>
            <span
              className={`font-bold ${
                isLight
                  ? 'text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'text-amber-300'
                  : 'text-cyan-400'
              }`}
            >
              {currentModel}
            </span>
          </div>
        </div>

        {/* Card FILE STANDAR YURIDIS BARU (PDF/TXT) - Posisi tepat di bawah banner Standar Yuridis */}
        <section id="statutory-override-section">
          <StatutoryUploadCard
            statutoryFile={statutoryFile}
            setStatutoryFile={setStatutoryFile}
            statutoryFileUrl={statutoryFileUrl}
            setStatutoryFileUrl={setStatutoryFileUrl}
          />
        </section>

        {/* Error Notification if any */}
        {errorMsg && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-3 transition-colors duration-200 ${
              isLight
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-red-950/60 border-red-500/50 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <Info className={`w-4 h-4 shrink-0 ${isLight ? 'text-red-600' : 'text-red-400'}`} />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className={`font-bold underline cursor-pointer ${
                isLight ? 'text-red-700 hover:text-red-950' : 'text-red-300 hover:text-white'
              }`}
            >
              Tutup
            </button>
          </div>
        )}

        {/* Input & Control Panel (Tugas 1 Engine) */}
        <section>
          <PromptDraftingBox
            command={command}
            setCommand={setCommand}
            documentType={documentType}
            setDocumentType={setDocumentType}
            referenceFile={referenceFile}
            setReferenceFile={setReferenceFile}
            statutoryFile={statutoryFile}
            statutoryFileUrl={statutoryFileUrl}
            onGenerateDraft={handleGenerateDraft}
            isLoading={isLoading}
            progressStep={progressStep}
          />
        </section>

        {/* Document Workspace (Output Markdown 3-in-1, PDF & DOCX Exporter) */}
        <section id="legal-workspace-section">
          <DocumentWorkspace
            bundle={legalBundle}
            isLoading={isLoading}
            command={command}
            referenceFile={referenceFile}
            statutoryFile={statutoryFile}
          />
        </section>

        {/* Feature Highlights & Legal Methodology Footer */}
        <section
          className={`grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t text-xs transition-colors duration-200 ${
            isLight ? 'border-slate-300' : theme === 'amber-crimson' ? 'border-[#3B2836]' : 'border-slate-800/80'
          }`}
        >
          <div
            className={`p-4 rounded-xl border space-y-1.5 transition-colors duration-200 ${
              isLight
                ? 'bg-white border-slate-300 shadow-xs'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] border-[#3B2836]'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className={`flex items-center gap-2 font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
              <FileText className={`w-4 h-4 ${isLight ? 'text-emerald-700' : theme === 'amber-crimson' ? 'text-rose-400' : 'text-cyan-400'}`} />
              <span>Paket 1: Naskah Akademik</span>
            </div>
            <p className={`leading-relaxed text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Kajian filosofis, sosiologis berbasis ekstraksi data empiris riil dari file referensi,
              serta evaluasi yuridis vertikal-horizontal UU 17/2023 &amp; PP 28/2024.
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border space-y-1.5 transition-colors duration-200 ${
              isLight
                ? 'bg-white border-slate-300 shadow-xs'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] border-[#3B2836]'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className={`flex items-center gap-2 font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
              <Scale className={`w-4 h-4 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
              <span>Paket 2: Draft Konsep JDIH</span>
            </div>
            <p className={`leading-relaxed text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Format baku Perda/Perbup resmi sesuai UU 12/2011 jo. UU 13/2022: Judul, Menimbang, Mengingat,
              Diktum, Batang Tubuh (Bab, Pasal, Ayat) siap undangkan.
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border space-y-1.5 transition-colors duration-200 ${
              isLight
                ? 'bg-white border-slate-300 shadow-xs'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] border-[#3B2836]'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className={`flex items-center gap-2 font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
              <CheckCircle2 className={`w-4 h-4 ${isLight ? 'text-emerald-700' : 'text-amber-400'}`} />
              <span>Paket 3: Penjelasan Akademis</span>
            </div>
            <p className={`leading-relaxed text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Penjelasan rigid pasal demi pasal secara operasional dan klinis guna mencegah multitafsir
              atau ambiguitas tenaga medis di puskesmas, klinik, dan RSUD.
            </p>
          </div>
        </section>
        </div>

        <div className={activeSection === 'analyzer' ? '' : 'hidden'}>
          <LegislativeDraftAnalyzer incomingReference={analyzerBridge} />
        </div>

        <div className={activeSection === 'legal-opinion' ? '' : 'hidden'}>
          <LegalOpinionWorkspace
            incomingAttachment={opinionBridge}
            incomingConsultation={consultationBridge}
          />
        </div>

        <div className={activeSection === 'telaahan-staf' ? '' : 'hidden'}>
          <TelaahanStafWorkspace
            incomingAttachment={telaahanBridge}
            incomingConsultation={consultationBridge}
          />
        </div>

        <div className={activeSection === 'pustaka-regulasi' ? '' : 'hidden'}>
          <PustakaRegulasiWorkspace onSendAsReference={handleSendRegulationAsReference} />
        </div>

        <div className={activeSection === 'consultation-room' ? '' : 'hidden'}>
          <LegalConsultationRoomWorkspace
            onForwardToModule={handleForwardFromConsultationRoom}
          />
        </div>
          </main>

          {/* Footer */}
          <footer
            className={`border-t py-4 px-4 text-center text-xs transition-colors duration-200 ${
              isLight
                ? 'border-slate-300 bg-slate-100 text-slate-600'
                : theme === 'amber-crimson'
                ? 'border-[#3B2836] bg-[#080C14] text-slate-400'
                : 'border-slate-800/80 bg-slate-950 text-slate-500'
            }`}
          >
            <p>
              ADHI LEXIA &copy; {new Date().getFullYear()} — Adhi Legal Expert &amp; Intelligence
              Assistant • Dirancang untuk Penguatan Regulasi &amp; Hukum Indonesia.
            </p>
          </footer>
        </div>
      </div>

      {/* Modal Panduan Penggunaan ADHI LEXIA */}
      <PanduanPenggunaanModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

      {/* Modal Manual Integrasi API */}
      <CodeManualModal
        isOpen={isCodeManualOpen}
        onClose={() => setIsCodeManualOpen(false)}
      />
    </div>
  );
}
