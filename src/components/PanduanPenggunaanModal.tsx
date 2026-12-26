import React from 'react';
import {
  X,
  BookOpen,
  CheckCircle2,
  FileDown,
  Palette,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import { NAVIGATION_MODULES } from '../data/navigationModules';
import { AdhiLexiaLogo } from './AdhiLexiaLogo';

interface PanduanPenggunaanModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PanduanPenggunaanModal: React.FC<PanduanPenggunaanModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { theme, isLight } = useAppTheme();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panduan-modal-title"
    >
      <div
        className={`w-full max-w-4xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors duration-200 ${
          isLight
            ? 'bg-white border-slate-300 text-slate-900'
            : theme === 'amber-crimson'
            ? 'bg-[#121622] border-[#3B2836] text-slate-100'
            : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        {/* Header Modal */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isLight
              ? 'bg-slate-50 border-slate-200'
              : theme === 'amber-crimson'
              ? 'bg-[#17121E] border-[#3B2836]'
              : 'bg-slate-950/80 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <AdhiLexiaLogo size={38} className="shrink-0" />
            <div className="min-w-0">
              <h2
                id="panduan-modal-title"
                className="text-sm sm:text-base font-bold tracking-wide truncate"
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                Panduan Penggunaan ADHI LEXIA
              </h2>
              <p
                className={`text-xs truncate ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                Adhi Legal Expert &amp; Intelligence Assistant — Alur Kerja &amp; Standar Operasional
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight
                ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            aria-label="Tutup panduan penggunaan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-6 text-xs leading-relaxed">
          {/* Quick Start Workflow */}
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : theme === 'amber-crimson'
                ? 'bg-[#0F131F] border-[#3B2836]'
                : 'bg-slate-950/60 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
              <BookOpen
                className={`w-4 h-4 ${
                  isLight
                    ? 'text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              />
              <span>Alur Kerja Terpadu (4 Langkah Cepat)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {[
                {
                  step: '01. Pilih Modul',
                  desc: 'Buka modul dari Beranda atau Sidebar Kiri sesuai kebutuhan naskah hukum Anda.',
                },
                {
                  step: '02. Input & Referensi',
                  desc: 'Unggah berkas PDF/DOCX/TXT/Scan atau tarik regulasi langsung dari Pustaka Regulasi.',
                },
                {
                  step: '03. Verifikasi & Audit',
                  desc: 'Pantau proses real-time, atur metode (FIRAC/CIRAC/IRAC) & sakelar Web JDIH/Mode Tertutup.',
                },
                {
                  step: '04. Sunting & Ekspor',
                  desc: 'Edit naskah pada Rich Document Viewer lalu unduh siap cetak ke Word (.docx) atau PDF (.pdf).',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className={`p-3 rounded-lg border ${
                    isLight
                      ? 'bg-white border-slate-200'
                      : theme === 'amber-crimson'
                      ? 'bg-[#171B2A] border-[#3B2836]'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div
                    className={`font-bold mb-1 ${
                      isLight
                        ? 'text-emerald-800'
                        : theme === 'amber-crimson'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {item.step}
                  </div>
                  <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 6 Modules Overview */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider">
              6 Modul Utama dalam Ekosistem ADHI LEXIA
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {NAVIGATION_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.id}
                    className={`p-3.5 rounded-xl border space-y-1.5 ${
                      isLight
                        ? 'bg-white border-slate-200'
                        : theme === 'amber-crimson'
                        ? 'bg-[#151A27] border-[#3B2836]'
                        : 'bg-slate-950/50 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isLight
                            ? 'text-emerald-700'
                            : theme === 'amber-crimson'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      />
                      <span>{mod.tooltipTitle}</span>
                    </div>
                    <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                      {mod.tooltipDescription}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Feature Controls & Tips */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div
              className={`p-3.5 rounded-xl border space-y-1.5 ${
                isLight
                  ? 'bg-slate-50 border-slate-200'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0F131F] border-[#3B2836]'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Privasi &amp; Akurasi</span>
              </div>
              <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                Gunakan sakelar <strong>Verifikasi Web (JDIH)</strong> untuk mengecek status regulasi terbaru, atau pindah ke <strong>Mode Tertutup</strong> untuk menjaga kerahasiaan dokumen internal.
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border space-y-1.5 ${
                isLight
                  ? 'bg-slate-50 border-slate-200'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0F131F] border-[#3B2836]'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <Palette className="w-4 h-4 text-amber-500" />
                <span>3 Preset Tema</span>
              </div>
              <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                Pilih <strong>Default Dark</strong>, <strong>Light Judicial</strong> (nyaman untuk pembacaan/cetak siang hari), atau <strong>Amber-Crimson</strong> dari Beranda maupun bagian bawah Sidebar Kiri.
              </p>
            </div>

            <div
              className={`p-3.5 rounded-xl border space-y-1.5 ${
                isLight
                  ? 'bg-slate-50 border-slate-200'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0F131F] border-[#3B2836]'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <FileDown className="w-4 h-4 text-cyan-500" />
                <span>Ekspor Dokumen Resmi</span>
              </div>
              <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                Setiap draf regulasi, hasil audit, Legal Opinion, dan Telaahan Staf dapat diunduh ke Microsoft Word (<code>.docx</code>) dan PDF (<code>.pdf</code>) lengkap dengan kop standar.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Modal */}
        <div
          className={`px-5 py-3.5 border-t flex items-center justify-between gap-3 ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : theme === 'amber-crimson'
              ? 'bg-[#17121E] border-[#3B2836] text-slate-400'
              : 'bg-slate-950/80 border-slate-800 text-slate-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Standar UU No. 12/2011 jo. UU 13/2022 &amp; Permendagri 1/2023</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              isLight
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                : theme === 'amber-crimson'
                ? 'bg-rose-700 hover:bg-rose-600 text-amber-100'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <span>Mengerti</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
