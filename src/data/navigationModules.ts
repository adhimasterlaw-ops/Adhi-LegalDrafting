import React from 'react';
import {
  PenTool,
  FileSearch,
  MessageSquareText,
  ClipboardList,
  Library,
  MessagesSquare,
} from 'lucide-react';
import { AppNavSection } from '../types';

export interface NavigationModuleItem {
  id: AppNavSection;
  label: string;
  shortLabel: string;
  cardSummary: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string | null;
  tooltipTitle: string;
  tooltipDescription: string;
}

export const NAVIGATION_MODULES: NavigationModuleItem[] = [
  {
    id: 'consultation-room',
    label: 'Legal Consultation Room',
    shortLabel: 'Consultation Room',
    cardSummary:
      'Ruang diskusi interaktif bersama Senior Legal & Policy Advisor dengan saran lanjutan otomatis dan konversi ke dokumen resmi.',
    icon: MessagesSquare,
    badge: 'BARU',
    tooltipTitle: 'Legal Consultation Room',
    tooltipDescription:
      'Ruang konsultasi hukum interaktif layar penuh untuk mendiskusikan persoalan hukum, regulasi, tata kelola pemerintahan, atau analisis dokumen secara bebas dan mendalam dengan saran tindak lanjut otomatis serta integrasi langsung ke Legal Opinion dan Telaahan Staf.',
  },
  {
    id: 'drafting',
    label: 'Perancang Regulasi (Drafting)',
    shortLabel: 'Perancang Regulasi',
    cardSummary:
      'Menyusun Naskah Akademik, Raperda/Raperbup/SK, dan Penjelasan Pasal demi Pasal sesuai kaidah JDIH.',
    icon: PenTool,
    badge: null,
    tooltipTitle: 'Perancang Regulasi (Drafting)',
    tooltipDescription:
      'Aplikasi profesional hukum yang bertugas menyiapkan, mengolah, dan merumuskan rancangan peraturan perundang-undangan serta instrumen hukum lainnya agar memiliki kepastian hukum, tidak multitafsir, dan selaras dengan aturan yang lebih tinggi.',
  },
  {
    id: 'analyzer',
    label: 'Legislative Draft Analyzer',
    shortLabel: 'Draft Analyzer',
    cardSummary:
      'Mengaudit draf regulasi secara otomatis terhadap hierarki norma, UU 12/2011, dan kaidah legal drafting.',
    icon: FileSearch,
    badge: null,
    tooltipTitle: 'Legislative Draft Analyzer',
    tooltipDescription:
      'Aplikasi dirancang untuk mengevaluasi, mengkritisi, dan memeriksa kesesuaian draf rancangan peraturan perundang-undangan (seperti Raperda, Raperbup atau Keputusan Tata Usaha Negara) terhadap kaidah hukum yang berlaku. Sistem ini bekerja mengotomatiskan proses pengharmonisasian dan penelaahan teknis perundang-undangan.',
  },
  {
    id: 'legal-opinion',
    label: 'Legal Opinion',
    shortLabel: 'Legal Opinion',
    cardSummary:
      'Konsultasi yuridis & pendapat hukum berstruktur FIRAC, CIRAC, atau IRAC dengan sitasi terverifikasi.',
    icon: MessageSquareText,
    badge: null,
    tooltipTitle: 'Legal Opinion',
    tooltipDescription:
      'Aplikasi yang bertugas memberikan analisis dan penilaian profesional hukum atas suatu masalah hukum berdasarkan fakta, dokumen, dan aturan yang berlaku di Indonesia. Struktur umum dalam aplikasi ini: IRAC (Issue, Rule, Application, Conclusion), CIRAC (Conclusion, Issue, Rule, Application, Conclusion), dan FIRAC (Facts, Issue, Rule, Application, Conclusion).',
  },
  {
    id: 'telaahan-staf',
    label: 'Telaahan Staf',
    shortLabel: 'Telaahan Staf',
    cardSummary:
      'Menyusun naskah dinas Telaahan Staf sistematis sesuai Permendagri 1/2023 & Perbup Badung 71/2024.',
    icon: ClipboardList,
    badge: null,
    tooltipTitle: 'Telaahan Staf',
    tooltipDescription:
      'Aplikasi yang bertugas membuat naskah dinas internal yang berisi analisis singkat, sistematis, dan berbasis fakta dari bawahan atau staf kepada pimpinan untuk membantu pengambilan keputusan.',
  },
  {
    id: 'pustaka-regulasi',
    label: 'Pustaka Regulasi',
    shortLabel: 'Pustaka Regulasi',
    cardSummary:
      'Repositori JDIH terkurasi dengan 30 bidang hukum yang siap dijadikan batu uji lintas modul.',
    icon: Library,
    badge: null,
    tooltipTitle: 'Pustaka Regulasi',
    tooltipDescription:
      'Berisi kumpulan, repositori, atau pusat referensi terstruktur yang menghimpun berbagai dokumen peraturan perundang-undangan, kebijakan, dan produk hukum agar mudah dicari, dibaca, dan diunduh sebagai rujukan resmi.',
  },
];
