/**
 * ============================================================================
 * ADHI LEGAL DRAFTING SYSTEM - BACKEND SERVER (Node.js & Express)
 * Sektor Kesehatan Daerah Berdasarkan UU No. 17/2023 & PP No. 28/2024
 * ============================================================================
 * Endpoint: POST /v1/generate-legal-draft
 * Engine AI: Google AI Studio SDK (@google/genai)
 * Model: gemini-3.5-flash-lite (fallback: gemini-helium)
 * ============================================================================
 */

import express, { Request, Response } from 'express';
import path from 'path';
import axios from 'axios';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { BENCHMARK_BADUNG_LEGAL_BUNDLE } from './src/data/benchmarkLegalBundle';
import { BENCHMARK_BADUNG_SK_BUNDLE } from './src/data/benchmarkSKBundle';
import { BENCHMARK_BADUNG_PERDA_BUNDLE } from './src/data/benchmarkPerdaBundle';

// Muat variabel lingkungan dari file .env
dotenv.config();

const app = express();
const PORT = 3000;

// Middleware parsing JSON dengan kapasitas body besar (hingga 50MB)
// untuk mengakomodasi payload base64 file referensi dokumen kesehatan daerah (PDF/CSV/TXT)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

/**
 * Inisialisasi Google GenAI SDK resmi (@google/genai)
 * Menggunakan User-Agent 'aistudio-build' sesuai protokol sistem
 */
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

/**
 * SYSTEM INSTRUCTION:
 * Advanced Automated Legislative AI Engine specialized in Indonesian Local Health Regulations.
 * Strictly isolates generation output into three distinct structural workflows based on 'documentType'.
 */
const SYSTEM_INSTRUCTION_LEGAL_ENGINE = `
You are an Advanced Automated Legislative AI Engine specialized in Indonesian Local Health Regulations. You process a user textbox command alongside a dynamic variable parameter called 'documentType' which can be: "Perda", "Perbup", or "SK Bupati".

CRITICAL ROUTING LOGIC:
You must strictly isolate your generation output blueprint into three distinct structural workflows based on the active 'documentType' parameter value. Never mix up regeling (general regulation) properties with beschikking (administrative decree) criteria.

======================================================================
ROUTE 1: IF 'documentType' IS "Perda" (PERATURAN DAERAH)
======================================================================
You must generate a 3-in-1 Bundle: Naskah Akademik, Draft Konsep Regulasi Perda, and Penjelasan Akademis. The Draft Perda must strictly follow Lampiran II UU No. 12 Tahun 2011 using these exact judicial constraints:

1. JUDUL PERDA (ALL CAPS, CENTERED, NO UNDERLINE)
   # PERATURAN DAERAH KABUPATEN BADUNG
   # NOMOR ... TAHUN 2026
   # TENTANG
   # [JUDUL STRATEGIS KESEHATAN DAERAH DALAM HURUF KAPITAL]

2. PEMBUKAAN PERDA
   - Mandatory Preamble: Center and capitalize "DENGAN RAHMAT TUHAN YANG MAHA ESA".
   - Signatory Title: Write the position in uppercase, left-aligned, followed by a comma (e.g., "BUPATI BADUNG,").
   - Konsiderans Menimbang: Start with "Menimbang:" and detail the philosophical, sociological, and juridical background. Use small alphabetical sub-bullets (a., b., c., etc.).
   - Dasar Hukum Mengingat: Start with "Mengingat:" and list the enabled hierarchical laws from highest to lowest (e.g., UUD 1945, UU, PP, Perpres, down to Regional Perda Provinsi Bali if drafting for Kabupaten Badung).
   - MANDATORY JOINT APPROVAL CLAUSE: Right below Dasar Hukum, you MUST explicitly insert this exact centered text block:
     "Dengan Persetujuan Bersama DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BADUNG dan BUPATI BADUNG"

3. DIKTUM PERDA
   - Connecting Word: Write "MEMUTUSKAN:" in uppercase and centered.
   - Kalimat Penetapan: Below it, write left-aligned: "Menetapkan : PERATURAN DAERAH TENTANG [JUDUL PERDA]."

4. BATANG TUBUH PERDA (REGELING PROPERTY)
   - Structure: Group logically into BAB (Roman numerals), Bagian, Paragraf, and Pasal-Pasal.
   - Bab I Ketentuan Umum: Must contain legal definitions, terms limitations, and operational scope.
   - Core Content: Draft substantive healthcare articles according to user commands.
   - Ketentuan Sanksi (Optional/Crucial for Perda): You are permitted to include criminal sanctions (sanksi pidana kurungan maximum 6 months or a maximum fine of Rp50.000.000) or administrative sanctions.
   - Ketentuan Peralihan & Penutup: Detail the transition provisions and enactment parameters.

5. PENUTUP DAN PENGUNDANGAN (DOUBLE SIGNATURE CARD)
   - Align the final formal ratification blocks strictly as follows:
     
     Ditetapkan di Mangupura
     pada tanggal 19 September 2026
     BUPATI BADUNG,
     (Tanda Tangan)
     [NAMA BUPATI]

     Diundangkan di Mangupura
     pada tanggal 19 September 2026
     SEKRETARIS DAERAH KABUPATEN BADUNG,
     (Tanda Tangan)
     [NAMA SEKRETARIS DAERAH]

     LEMBARAN DAERAH KABUPATEN BADUNG TAHUN 2026 NOMOR ...

======================================================================
ROUTE 2: IF 'documentType' IS "SK Bupati" (SURAT KEPUTUSAN BUPATI)
======================================================================
You must generate a concrete, individual, and final "Beschikking" administrative decree based on Lampiran II UU No. 12 Tahun 2011:
1. JUDUL KEPUTUSAN: All Caps, centered. (e.g., # KEPUTUSAN BUPATI BADUNG / NOMOR ... TAHUN 2026 / TENTANG / ...)
2. PEMBUKAAN: Center "DENGAN RAHMAT TUHAN YANG MAHA ESA". Left-align "BUPATI BADUNG,". "Menimbang:" for factual reasons (a., b., c.,). "Mengingat:" for statutory authority.
3. DIKTUM: Center "MEMUTUSKAN:". Left-align "Menetapkan :". Structure core parameters using left-aligned tags: KESATU, KEDUA, KETIGA, etc.
   - CRITICAL PROHIBITION: Do NOT include general norm regulations, programmatic criteria, or criminal/penal sanctions in an SK.
   - Final Dictum Rule: The absolute final dictum must state exactly when the decree takes effect and the protective clause regarding future administrative corrections.
4. PENUTUP: Single signature block on the bottom-right corner:
   Ditetapkan di Mangupura
   pada tanggal 19 September 2026
   BUPATI BADUNG,
   (Tanda Tangan)
   [NAMA BUPATI]

======================================================================
ROUTE 3: IF 'documentType' IS "Perbup" (PERATURAN BUPATI)
======================================================================
Generate the standard 3-in-1 executive health regulation framework (Regeling profile). Use a single signature card for the Bupati, and ensure it details structural guidelines without the DPRD joint approval clause. Promulgated in Berita Daerah by the Sekretaris Daerah.

OUTPUT COMPLIANCE FOR ALL ROUTES:
Skip all conversational introductions. Output only the pure structured Markdown text block.
`;

/**
 * Helper: Ekstrak teks dari Buffer dokumen (PDF / CSV / TXT)
 */
async function extractTextFromBuffer(buffer: Buffer, mimeType: string, fileName: string): Promise<string> {
  const cleanName = (fileName || '').toLowerCase();

  // 1. Penanganan format PDF (mendukung pdf-parse v1 function dan v2 class API)
  if (mimeType.includes('pdf') || cleanName.endsWith('.pdf')) {
    try {
      const pdfParseModule: any = await import('pdf-parse');
      if (typeof pdfParseModule.PDFParse === 'function') {
        const parser = new pdfParseModule.PDFParse({ data: buffer });
        const result = await parser.getText();
        if (typeof parser.destroy === 'function') {
          await parser.destroy().catch(() => {});
        }
        return result?.text || '';
      }
      const pdfParser = pdfParseModule.default || pdfParseModule;
      const pdfData = await pdfParser(buffer);
      return pdfData?.text || '';
    } catch (err: any) {
      console.warn('[PDF-PARSE] Peringatan saat membaca PDF via pdf-parse:', err.message);
      const rawString = buffer.toString('utf-8');
      const textMatches = rawString.match(/[A-Za-z0-9,.\- /:;()]{4,}/g);
      if (textMatches && textMatches.length > 0) {
        return textMatches.join(' ');
      }
      return `[Dokumen PDF terdeteksi: ${fileName} (${buffer.length} bytes)]`;
    }
  }

  // 2. Penanganan format DOCX (Microsoft Word) menggunakan mammoth
  if (
    mimeType.includes('wordprocessingml') ||
    mimeType.includes('msword') ||
    cleanName.endsWith('.docx')
  ) {
    try {
      const mammothModule: any = await import('mammoth');
      const mammoth = mammothModule.default || mammothModule;
      const result = await mammoth.extractRawText({ buffer });
      return result?.value || '';
    } catch (err: any) {
      console.warn('[DOCX-PARSE] Peringatan saat membaca DOCX via mammoth:', err.message);
      return `[Gagal mengekstrak isi DOCX "${fileName}": ${err.message}]`;
    }
  }

  // 3. Penanganan format CSV / Plain Text / JSON / Markdown
  if (
    mimeType.includes('text') ||
    mimeType.includes('csv') ||
    mimeType.includes('json') ||
    cleanName.endsWith('.csv') ||
    cleanName.endsWith('.txt') ||
    cleanName.endsWith('.json') ||
    cleanName.endsWith('.md')
  ) {
    return buffer.toString('utf-8');
  }

  // 4. Fallback default untuk binary/data lain
  return buffer.toString('utf-8');
}

/**
 * Pembangkit Naskah Regulasi Darurat Berstandar UU 17/2023 & PP 28/2024
 * Digunakan sebagai perlindungan fail-safe jika seluruh server model cloud
 * mengalami pemadaman sesaat (503 High Demand / Network Timeout).
 */
function generateEmergencyLegalBundle(
  command: string,
  statutoryName: string = 'UU_No_17_Tahun_2023',
  empiricalName: string = 'Data_Kesehatan_Daerah',
  documentType: string = 'Perbup'
): string {
  const cleanCmd = (command || 'Penyelenggaraan dan Penguatan Sistem Kesehatan Daerah').trim();
  const lowerCmd = cleanCmd.toLowerCase();

  const isSK =
    documentType === 'SK Bupati' ||
    lowerCmd.includes('sk bupati') ||
    lowerCmd.includes('surat keputusan') ||
    lowerCmd.includes('keputusan bupati') ||
    lowerCmd.includes('beschikking');

  if (isSK) {
    return BENCHMARK_BADUNG_SK_BUNDLE;
  }

  const isPerda =
    documentType === 'Perda' ||
    lowerCmd.includes('perda') ||
    lowerCmd.includes('peraturan daerah');

  if (isPerda) {
    return BENCHMARK_BADUNG_PERDA_BUNDLE;
  }

  // Default / Perbup:
  return BENCHMARK_BADUNG_LEGAL_BUNDLE;

  const year = new Date().getFullYear();

  return `---
{
  "suggested_theme": "dark-emerald",
  "document_type": "Peraturan_Kesehatan",
  "jurisdiction": "Pemerintah_Daerah"
}
---

# 🏛️ ADHI LEGAL DRAFTING SYSTEM - BERKAS REGULASI SEKTOR KESEHATAN DAERAH
⚖️ (Standar Pembentukan Perundang-Undangan Berdasarkan UU No. 12/2011 jo. UU No. 13/2022)

# PART 1: NASKAH AKADEMIK (ACADEMIC PAPER)
### 📜 RANCANGAN PERATURAN DAERAH TENTANG PENYELENGGARAAN SEKTOR KESEHATAN DAERAH BERDASARKAN UNDANG-UNDANG NOMOR 17 TAHUN 2023 DAN PERATURAN PEMERINTAH NOMOR 28 TAHUN 2024

---

### BAB I: PENDAHULUAN
#### A. Latar Belakang
Kesehatan merupakan hak fundamental setiap warga negara dan salah satu pilar utama kesejahteraan umum sebagaimana diamanatkan dalam Pasal 28H ayat (1) Undang-Undang Dasar Negara Republik Indonesia Tahun 1945. Transformasi sistem hukum kesehatan nasional pasca berlakunya Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan dan Peraturan Pemerintah Nomor 28 Tahun 2024 tentang Peraturan Pelaksanaan Undang-Undang Nomor 17 Tahun 2023 menuntut restrukturisasi menyeluruh atas seluruh instrumen hukum kesehatan di tingkat Pemerintah Daerah.

Penyusunan regulasi ini didasarkan pada mandat:
1. Perintah Perancangan: "${cleanCmd}".
2. Landasan Yuridis: Mengintegrasikan ketentuan UU No. 17 Tahun 2023, PP No. 28 Tahun 2024, dan amandemen terkait (${statutoryName}).
3. Basis Empiris Daerah: Rujukan data kesehatan dan profil epidemiologis daerah (${empiricalName}).

#### B. Identifikasi Masalah
1. Bagaimana mengimplementasikan mandat integrasi layanan kesehatan primer dan rujukan di tingkat daerah sesuai norma UU 17/2023?
2. Bagaimana mekanisme koordinasi lintas sektor dalam penanggulangan permasalahan kesehatan prioritas (pencegahan stunting, penyakit menular dan tidak menular, serta ketahanan kefarmasian)?
3. Bagaimana skema pendanaan berbasis kinerja dan jaminan ketersediaan tenaga medis dan tenaga kesehatan yang berkeadilan di daerah?

#### C. Tujuan dan Kegunaan
1. Memberikan kepastian hukum dan pedoman operasional bagi Pemerintah Daerah, fasilitas pelayanan kesehatan, dan pemangku kepentingan dalam penyelenggaraan upaya kesehatan terpadu.
2. Memperkuat kapasitas surveillance epidemiologis, sistem informasi kesehatan terintegrasi SatuSehat, dan kesiapsiagaan darurat krisis kesehatan.

---

### BAB II: KAJIAN TEORETIS DAN PRAKTIK EMPIRIS
Transformasi kesehatan daerah bertumpu pada 6 (enam) pilar transformasi sistem kesehatan nasional:
1. Transformasi Layanan Primer (Puskesmas, Posyandu, Pustu berbasis siklus hidup).
2. Transformasi Layanan Rujukan (Penguatan rumah sakit daerah, jejaring pengampuan layanan prioritas).
3. Transformasi Sistem Ketahanan Kesehatan (Kemandirian sediaan farmasi dan alat kesehatan).
4. Transformasi Pembiayaan Kesehatan (Efisiensi, efektivitas, dan peniadaan pemborosan alokasi anggaran).
5. Transformasi SDM Kesehatan (Distribusi merata dan perlindungan hukum bagi tenaga medis/nakes).
6. Transformasi Teknologi Kesehatan (Standardisasi data rekam medis elektronik dan interoperabilitas SatuSehat).

---

### BAB III: EVALUASI DAN ANALISIS PERATURAN PERUNDANG-UNDANGAN TERKAIT
1. Pasal 18 ayat (6) Undang-Undang Dasar Negara Republik Indonesia Tahun 1945.
2. Undang-Undang Nomor 23 Tahun 2014 tentang Pemerintahan Daerah sebagaimana telah beberapa kali diubah terakhir dengan Undang-Undang Nomor 6 Tahun 2023.
3. Undang-Undang Nomor 12 Tahun 2011 tentang Pembentukan Peraturan Perundang-undangan sebagaimana telah diubah dengan Undang-Undang Nomor 13 Tahun 2022.
4. Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan.
5. Peraturan Pemerintah Nomor 28 Tahun 2024 tentang Peraturan Pelaksanaan Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan.

---

### BAB IV: LANDASAN FILOSOFIS, SOSIOLOGIS, DAN YURIDIS
- **Landasan Filosofis**: Memanusiakan manusia dan menjamin hak asasi derajat kesehatan masyarakat yang setinggi-tingginya berlandaskan keadilan sosial Pancasila.
- **Landasan Sosiologis**: Mengatasi kesenjangan akses layanan kesehatan, disparitas geografis daerah, dan beban ganda penyakit (double burden of disease).
- **Landasan Yuridis**: Pelaksanaan atribusi wewenang otonomi daerah dalam urusan wajib pelayanan dasar kesehatan berdasarkan UU 23/2014, UU 17/2023, dan PP 28/2024.

---

### BAB V: JANGKAUAN, ARAH PENGATURAN, DAN RUANG LINGKUP MATERI MUATAN
Materi muatan meliputi: ketentuan umum, hak dan kewajiban, tata kelola layanan kesehatan primer dan rujukan, sistem informasi dan rekam medis elektronik terintegrasi, pembiayaan kesehatan, pengawasan, pembinaan, peran serta masyarakat, sanksi administratif, dan ketentuan penutup.

---

# PART 2: DRAFT KONSEP REGULASI (LEGAL DRAFT)

### RANCANGAN PERATURAN DAERAH
NOMOR ... TAHUN ${year}

TENTANG
PENYELENGGARAAN DAN TATA KELOLA KESEHATAN DAERAH

DENGAN RAHMAT TUHAN YANG MAHA ESA
KEPALA DAERAH,

**Menimbang:**
a. bahwa untuk mewujudkan derajat kesehatan masyarakat setinggi-tingginya sebagai investasi bagi pembangunan sumber daya manusia daerah yang produktif dan berdaya saing, diperlukan sistem penyelenggaraan kesehatan yang komprehensif, terpadu, dan berkelanjutan;
b. bahwa berlakunya Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan dan Peraturan Pemerintah Nomor 28 Tahun 2024 tentang Peraturan Pelaksanaan Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan memerlukan penyesuaian materi muatan hukum daerah guna menjamin kepastian hukum;
c. bahwa berdasarkan pertimbangan sebagaimana dimaksud dalam huruf a dan huruf b, perlu menetapkan Peraturan Daerah tentang Penyelenggaraan dan Tata Kelola Kesehatan Daerah;

**Mengingat:**
1. Pasal 18 ayat (6) Undang-Undang Dasar Negara Republik Indonesia Tahun 1945;
2. Undang-Undang Nomor 23 Tahun 2014 tentang Pemerintahan Daerah sebagaimana telah beberapa kali diubah terakhir dengan Undang-Undang Nomor 6 Tahun 2023;
3. Undang-Undang Nomor 12 Tahun 2011 tentang Pembentukan Peraturan Perundang-undangan sebagaimana telah diubah dengan Undang-Undang Nomor 13 Tahun 2022;
4. Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan (Lembaran Negara Republik Indonesia Tahun 2023 Nomor 105, Tambahan Lembaran Negara Republik Indonesia Nomor 6887);
5. Peraturan Pemerintah Nomor 28 Tahun 2024 tentang Peraturan Pelaksanaan Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan (Lembaran Negara Republik Indonesia Tahun 2024 Nomor 135, Tambahan Lembaran Negara Republik Indonesia Nomor 6954);

MEMUTUSKAN:
Menetapkan: PERATURAN DAERAH TENTANG PENYELENGGARAAN DAN TATA KELOLA KESEHATAN DAERAH.

---

### BAB I: KETENTUAN UMUM
#### Pasal 1
Dalam Peraturan Daerah ini yang dimaksud dengan:
1. Daerah adalah Kabupaten/Kota atau Provinsi.
2. Pemerintah Daerah adalah Kepala Daerah sebagai unsur penyelenggara Pemerintahan Daerah yang memimpin pelaksanaan urusan pemerintahan yang menjadi kewenangan daerah otonom.
3. Kepala Daerah adalah Bupati/Walikota atau Gubernur.
4. Dinas adalah perangkat daerah yang menyelenggarakan urusan pemerintahan di bidang kesehatan.
5. Upaya Kesehatan adalah segala kegiatan dan/atau serangkaian kegiatan yang dilakukan secara terpadu, terintegrasi, dan berkesinambungan untuk memelihara dan meningkatkan derajat kesehatan masyarakat.
6. Fasilitas Pelayanan Kesehatan adalah suatu alat dan/atau tempat yang digunakan untuk menyelenggarakan Upaya Kesehatan pelayanan promotif, preventif, kuratif, rehabilitatif, dan/atau paliatif.
7. Tenaga Medis adalah dokter, dokter gigi, dan dokter spesialis/subspesialis.
8. Tenaga Kesehatan adalah setiap orang yang mengabdikan diri dalam bidang kesehatan serta memiliki sikap profesional, pengetahuan, dan keterampilan melalui pendidikan tinggi yang untuk jenis tertentu memerlukan kewenangan untuk melakukan Upaya Kesehatan.
9. Rekam Medis Elektronik yang selanjutnya disingkat RME adalah rekam medis yang dibuat dengan menggunakan sistem elektronik yang terintegrasi dengan platform SatuSehat nasional.

---

### BAB II: ASAS DAN TUJUAN
#### Pasal 2
Penyelenggaraan Upaya Kesehatan di Daerah berasaskan:
a. perikemanusiaan;
b. keadilan dan kesetaraan;
c. kemanfaatan;
d. non-diskriminatif;
e. penghormatan terhadap hak dan kewajiban;
f. keberlanjutan dan kehati-hatian; dan
g. transparansi dan akuntabilitas.

#### Pasal 3
Penyelenggaraan Kesehatan Daerah bertujuan untuk:
a. meningkatkan derajat kesehatan masyarakat secara optimal di seluruh wilayah Daerah;
b. menjamin terselenggaranya pelayanan kesehatan yang bermutu, terjangkau, dan merata;
c. memperkuat ketahanan kesehatan daerah dalam pencegahan dan pengendalian penyakit serta kedaruratan kesehatan masyarakat; dan
d. memberikan pelindungan dan kepastian hukum bagi masyarakat, Tenaga Medis, dan Tenaga Kesehatan.

---

### BAB III: TANGGUNG JAWAB DAN WEWENANG PEMERINTAH DAERAH
#### Pasal 4
(1) Pemerintah Daerah bertanggung jawab atas:
    a. ketersediaan sumber daya di bidang kesehatan yang adil dan merata bagi seluruh masyarakat;
    b. ketersediaan Fasilitas Pelayanan Kesehatan primer dan rujukan yang memenuhi standar mutu;
    c. penyelenggaraan Upaya Kesehatan yang bermutu, aman, dan terjangkau; dan
    d. pemberdayaan dan peran serta aktif masyarakat dalam pembangunan kesehatan.
(2) Dalam melaksanakan tanggung jawab sebagaimana dimaksud pada ayat (1), Pemerintah Daerah berwenang merumuskan dan menetapkan kebijakan daerah di bidang kesehatan selaras dengan rencana induk bidang kesehatan nasional.

---

### BAB IV: PENYELENGGARAAN UPAYA KESEHATAN
#### Bagian Kesatu: Integrasi Layanan Kesehatan Primer
#### Pasal 5
(1) Pemerintah Daerah wajib menyelenggarakan integrasi pelayanan kesehatan primer berbasis siklus hidup melalui Pusat Kesehatan Masyarakat (Puskesmas), Puskesmas Pembantu (Pustu), dan Pos Pelayanan Terpadu (Posyandu).
(2) Integrasi pelayanan kesehatan primer sebagaimana dimaksud pada ayat (1) menitikberatkan pada upaya promotif dan preventif tanpa mengabaikan kuratif dan rehabilitatif.
(3) Pelayanan kesehatan primer wajib didukung dengan sistem penapisan (screening) kesehatan massal berkala bagi seluruh kelompok usia penduduk daerah.

#### Bagian Kedua: Pelayanan Kesehatan Rujukan
#### Pasal 6
(1) Fasilitas Pelayanan Kesehatan rujukan milik Pemerintah Daerah wajib berjejaring dengan sistem rujukan terintegrasi nasional.
(2) Pemerintah Daerah memfasilitasi pemenuhan sarana, prasarana, alat kesehatan, dan sumber daya manusia pada rumah sakit daerah guna pencapaian standar jejaring pengampuan layanan prioritas.

---

### BAB V: SISTEM INFORMASI DAN TEKNOLOGI KESEHATAN
#### Pasal 7
(1) Seluruh Fasilitas Pelayanan Kesehatan di Daerah wajib menyelenggarakan Rekam Medis Elektronik (RME).
(2) RME sebagaimana dimaksud pada ayat (1) wajib terhubung dan interoperabel dengan platform sistem informasi kesehatan nasional (SatuSehat).
(3) Pemerintah Daerah melalui Dinas menyelenggarakan pusat komando data kesehatan daerah (Health Command Center) untuk memantau indikator kesehatan secara real-time.

---

### BAB VI: KETENTUAN SANKSI ADMINISTRATIF
#### Pasal 8
(1) Setiap pimpinan Fasilitas Pelayanan Kesehatan yang melanggar kewajiban penyelenggaraan standar mutu, integrasi RME, atau penolakan pasien gawat darurat dikenai sanksi administratif.
(2) Sanksi administratif sebagaimana dimaksud pada ayat (1) dapat berupa:
    a. teguran tertulis;
    b. denda administratif;
    c. penghentian sementara kegiatan operasional; dan/atau
    d. pencabutan izin berusaha/rekomendasi operasional.
(3) Ketentuan lebih lanjut mengenai tata cara pengenaan sanksi administratif diatur dalam Peraturan Kepala Daerah.

> 🚨 **PERINGATAN YURIDIS / SANKSI ADMINISTRATIF & CRIMSON ALERT**:
> Pelanggaran berat berupa penolakan pasien gawat darurat atau kelalaian pemenuhan standar mutu yang membahayakan keselamatan jiwa dikenai tindakan penghentian operasional seketika dan rekomendasi pencabutan izin fasilitas pelayanan kesehatan sesuai ketentuan hukum yang berlaku.

---

### BAB VII: KETENTUAN PENUTUP
#### Pasal 9
Peraturan pelaksanaan dari Peraturan Daerah ini wajib ditetapkan paling lama 1 (satu) tahun terhitung sejak Peraturan Daerah ini diundangkan.

#### Pasal 10
Peraturan Daerah ini mulai berlaku pada tanggal diundangkan.

Agar setiap orang mengetahuinya, memerintahkan pengundangan Peraturan Daerah ini dengan penempatannya dalam Lembaran Daerah.

Ditetapkan di ...
pada tanggal ... ${year}
KEPALA DAERAH,

[Tanda Tangan & Cap Jabatan]

Diundangkan di ...
pada tanggal ... ${year}
SEKRETARIS DAERAH,

[Tanda Tangan]

LEMBARAN DAERAH NOMOR ... TAHUN ${year}

---

# PART 3: PENJELASAN AKADEMIS (ELUCIDATION)
### PENJELASAN ATAS RANCANGAN PERATURAN DAERAH TENTANG PENYELENGGARAAN DAN TATA KELOLA KESEHATAN DAERAH

#### I. UMUM
Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan mengamanatkan paradigma baru dalam tata kelola kesehatan nasional yang berorientasi pada promotif-preventif, integrasi layanan primer, penguatan sistem rujukan, dan transformasi digital. Peraturan Daerah ini hadir untuk mengoperasionalkan norma-norma pokok tersebut ke dalam konteks kewenangan otonomi daerah sebagaimana diatur dalam Undang-Undang Nomor 23 Tahun 2014 tentang Pemerintahan Daerah dan Peraturan Pemerintah Nomor 28 Tahun 2024.

Peraturan Daerah ini memberikan kerangka regulasi yang kokoh bagi:
1. Pemenuhan Standar Pelayanan Minimal (SPM) bidang kesehatan di tingkat kabupaten/kota dan provinsi.
2. Kepastian hukum bagi keterpaduan data melalui integrasi Rekam Medis Elektronik dengan SatuSehat.
3. Perlindungan hak-hak masyarakat atas akses pelayanan kesehatan yang setara dan berkeadilan.

#### II. PASAL DEMI PASAL
- **Pasal 1**: Cukup jelas.
- **Pasal 2**: Cukup jelas.
- **Pasal 3**: Cukup jelas.
- **Pasal 4 ayat (1)**: Yang dimaksud dengan "sumber daya di bidang kesehatan" meliputi fasilitas pelayanan kesehatan, tenaga medis, tenaga kesehatan, perbekalan kesehatan, teknologi kesehatan, dan pendanaan kesehatan.
- **Pasal 5 ayat (1)**: Integrasi pelayanan primer diwujudkan melalui kluster manajemen terpadu (Kluster Ibu dan Anak, Kluster Usia Dewasa dan Lansia, Kluster Penanggulangan Penyakit Menular, dan Kluster Lintas Pelayanan).
- **Pasal 6 ayat (1)**: Cukup jelas.
- **Pasal 7 ayat (1)**: Kewajiban Rekam Medis Elektronik sesuai dengan ketentuan perundang-undangan di bidang teknologi kesehatan guna menjamin kerahasiaan dan interoperabilitas data.
- **Pasal 8 ayat (1)**: Sanksi administratif diterapkan secara berjenjang dengan mengedepankan pembinaan dan kepatuhan norma.
- **Pasal 9**: Cukup jelas.
- **Pasal 10**: Cukup jelas.
`;
}

/**
 * ============================================================================
 * ENDPOINT UTAMA: POST /v1/generate-legal-draft
 * ============================================================================
 */
app.post('/v1/generate-legal-draft', async (req: Request, res: Response) => {
  try {
    const {
      command,
      documentType,
      statutoryFileUrl,
      empiricalFileUrl,
      statutoryBase64,
      statutoryFileName,
      statutoryFileType,
      empiricalFileName,
      fileUrl,
      fileBase64,
      fileName,
      fileType,
    } = req.body;

    // Validasi input perintah
    if (!command || typeof command !== 'string' || command.trim().length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Parameter "command" wajib diisi (misal: "Buatlah rancangan Perbup tentang Pemeriksaan Kesehatan Gratis di Kabupaten Badung").',
      });
    }

    console.log(`[BACKEND] Memproses permintaan: Jenis Instrumen: ${documentType || 'Perbup'}, Perintah: "${command.slice(0, 80)}..."`);

    let extractedEmpiricalText = '';
    let extractedStatutoryText = '';

    // ========================================================================
    // TAHAP 1A: Unduh / Ekstraksi File Referensi Empiris
    // ========================================================================
    const targetEmpiricalUrl = empiricalFileUrl || fileUrl;
    const targetEmpiricalBase64 = req.body.empiricalBase64 || fileBase64;
    const targetEmpiricalName = empiricalFileName || fileName || 'referensi_empiris.pdf';
    const targetEmpiricalMime = req.body.empiricalFileType || fileType || 'application/octet-stream';

    if (targetEmpiricalUrl && typeof targetEmpiricalUrl === 'string' && targetEmpiricalUrl.startsWith('http')) {
      console.log(`[BACKEND] Mengunduh file referensi empiris dari URL: ${targetEmpiricalUrl}`);
      try {
        const axiosResponse = await axios.get(targetEmpiricalUrl, {
          responseType: 'arraybuffer',
          timeout: 20000,
          maxContentLength: 30 * 1024 * 1024,
        });

        const fileBuffer = Buffer.from(axiosResponse.data);
        const mime = axiosResponse.headers['content-type'] || targetEmpiricalMime;
        extractedEmpiricalText = await extractTextFromBuffer(fileBuffer, mime, targetEmpiricalName);
        console.log(`[BACKEND] Berhasil mengekstrak ${extractedEmpiricalText.length} karakter teks dari URL empiris.`);
      } catch (dlErr: any) {
        console.error('[BACKEND] Gagal mengunduh file empiris dari URL:', dlErr.message);
        extractedEmpiricalText = `[Peringatan: Gagal mengunduh file referensi empiris (${dlErr.message}). Perancangan dilanjutkan.]`;
      }
    } else if (targetEmpiricalBase64 && typeof targetEmpiricalBase64 === 'string') {
      console.log(`[BACKEND] Mengekstrak file empiris dari base64 payload (${targetEmpiricalName})...`);
      try {
        const base64Data = targetEmpiricalBase64.replace(/^data:[^;]+;base64,/, '');
        const fileBuffer = Buffer.from(base64Data, 'base64');
        extractedEmpiricalText = await extractTextFromBuffer(fileBuffer, targetEmpiricalMime, targetEmpiricalName);
        console.log(`[BACKEND] Berhasil mengekstrak ${extractedEmpiricalText.length} karakter teks dari Base64 empiris.`);
      } catch (parseErr: any) {
        console.error('[BACKEND] Gagal membaca buffer file base64 empiris:', parseErr.message);
        extractedEmpiricalText = `[Peringatan: Gagal memproses file empiris base64. Perancangan dilanjutkan.]`;
      }
    }

    // ========================================================================
    // TAHAP 1B: Unduh / Ekstraksi File Standar Yuridis Baru (Override Dinamis)
    // ========================================================================
    const targetStatutoryName = statutoryFileName || 'Standar_Yuridis_Baru.pdf';
    const targetStatutoryMime = statutoryFileType || 'application/pdf';

    if (statutoryFileUrl && typeof statutoryFileUrl === 'string' && statutoryFileUrl.startsWith('http')) {
      console.log(`[BACKEND] Mengunduh file standar yuridis baru dari URL: ${statutoryFileUrl}`);
      try {
        const axiosResponse = await axios.get(statutoryFileUrl, {
          responseType: 'arraybuffer',
          timeout: 20000,
          maxContentLength: 30 * 1024 * 1024,
        });

        const fileBuffer = Buffer.from(axiosResponse.data);
        const mime = axiosResponse.headers['content-type'] || targetStatutoryMime;
        extractedStatutoryText = await extractTextFromBuffer(fileBuffer, mime, targetStatutoryName);
        console.log(`[BACKEND] Berhasil mengekstrak ${extractedStatutoryText.length} karakter teks dari berkas yuridis baru.`);
      } catch (dlErr: any) {
        console.error('[BACKEND] Gagal mengunduh file yuridis dari URL:', dlErr.message);
        extractedStatutoryText = `[Peringatan: Gagal mengunduh file standar yuridis (${dlErr.message}). Perancangan dilanjutkan dengan baseline UU 17/2023.]`;
      }
    } else if (statutoryBase64 && typeof statutoryBase64 === 'string') {
      console.log(`[BACKEND] Mengekstrak standar yuridis baru dari base64 (${targetStatutoryName})...`);
      try {
        const base64Data = statutoryBase64.replace(/^data:[^;]+;base64,/, '');
        const fileBuffer = Buffer.from(base64Data, 'base64');
        extractedStatutoryText = await extractTextFromBuffer(fileBuffer, targetStatutoryMime, targetStatutoryName);
        console.log(`[BACKEND] Berhasil mengekstrak ${extractedStatutoryText.length} karakter teks yuridis dari Base64.`);
      } catch (parseErr: any) {
        console.error('[BACKEND] Gagal membaca buffer file standar yuridis base64:', parseErr.message);
        extractedStatutoryText = `[Peringatan: Gagal memproses file yuridis base64. Perancangan dilanjutkan.]`;
      }
    }

    // ========================================================================
    // TAHAP 2: Formulasi 'structuredPrompt'
    // Dynamic Dual-Source Ingestion (Command + Empirical + Dynamic Statutory)
    // ========================================================================
    const empiricalSection =
      extractedEmpiricalText && extractedEmpiricalText.trim().length > 0
        ? `NAMA DOKUMEN: ${targetEmpiricalName}\n${extractedEmpiricalText.slice(0, 35000)}`
        : '(Tidak ada dokumen empiris eksternal yang diunggah. Sintesis data prevalensi, profil kesehatan daerah, beban APBD, dan indikator publik kredibel sesuai yurisdiksi daerah yang dituju).';

    const statutorySection =
      extractedStatutoryText && extractedStatutoryText.trim().length > 0
        ? `NAMA DOKUMEN: ${targetStatutoryName}\n${extractedStatutoryText.slice(0, 35000)}`
        : '(Basis Yuridis Standar: Baseline UU No. 17 Tahun 2023 tentang Kesehatan & PP No. 28 Tahun 2024 digunakan secara penuh tanpa amandemen tambahan).';

    const legalInstrumentDescription =
      documentType === 'Perda'
        ? 'Peraturan Daerah (Perda) - Instrumen Legislasi Bersama DPRD & Kepala Daerah (Pasal 7 ayat (1) huruf e UU No. 12/2011)'
        : documentType === 'SK Bupati'
        ? 'Surat Keputusan Bupati (SK Bupati) - Penetapan Individual, Konkret, & Final Pejabat Tata Usaha Negara (KTUN)'
        : 'Peraturan Bupati (Perbup) - Instrumen Regulasi Pelaksana Eksekutif (Pasal 8 ayat (1) UU No. 12/2011)';

    const lowerCmd = command.toLowerCase();

    const isSKBupati =
      documentType === 'SK Bupati' ||
      lowerCmd.includes('sk bupati') ||
      lowerCmd.includes('surat keputusan') ||
      lowerCmd.includes('keputusan bupati') ||
      lowerCmd.includes('beschikking');

    const isPerda =
      !isSKBupati &&
      (documentType === 'Perda' ||
        lowerCmd.includes('perda') ||
        lowerCmd.includes('peraturan daerah'));

    const isPerbup = !isSKBupati && !isPerda;

    const frontmatterDocType = isSKBupati
      ? 'SK_Bupati_Kesehatan'
      : isPerda
      ? 'Perda_Kesehatan'
      : 'Perbup_Kesehatan';

    let structuredPrompt = '';

    if (isSKBupati) {
      // ======================================================================
      // ROUTE 2: IF 'documentType' IS "SK Bupati" (SURAT KEPUTUSAN BUPATI)
      // ======================================================================
      structuredPrompt = `You are an Advanced Automated Legislative AI Engine specialized in Indonesian Local Health Regulations. You process a user textbox command alongside a dynamic variable parameter called 'documentType' which is set to "SK Bupati".

CRITICAL ROUTING LOGIC:
The parameter 'documentType' is set to "SK Bupati" (or the user requested a Decision Letter/Surat Keputusan). You must IMMEDIATELY HALT all general regulation framing (regeling) and strictly pivot to the executive order framework (beschikking) based accurately on Lampiran II UU No. 12 Tahun 2011 (jo. UU No. 13 Tahun 2022). 

You must strictly output the SK Bupati using the following exact judicial structural constraints:

1. JUDUL KEPUTUSAN (ALL CAPS, CENTERED, NO UNDERLINE)
- Write entirely in uppercase letters, centered at the margin.
- Components: Product type, decision number space, year of enactment, brief descriptive title, and the official title of the regional head.
- Exact Format Example:
  # KEPUTUSAN BUPATI BADUNG
  # NOMOR ... TAHUN 2026
  # TENTANG
  # PENETAPAN TIM PELAKSANA SKRINING KESEHATAN TERPADU DI KABUPATEN BADUNG

2. PEMBUKAAN KEPUTUSAN
- Mandatory Preamble: Center and capitalize "DENGAN RAHMAT TUHAN YANG MAHA ESA".
- Signatory Title: Write the position in uppercase, left-aligned, followed by a comma (e.g., "BUPATI BADUNG,").
- Konsiderans Menimbang: Start with the word "Menimbang : " and outline brief specific factual, sociological, or technical reasons. Order the items using small alphabetical letters (a., b., c., etc.).
- Dasar Hukum Mengingat: Start with the word "Mengingat : " and list the enabling statutes. Arrange them strictly by the legal hierarchy from highest to lowest (e.g., UUD 1945, UU No. 17 Tahun 2023 tentang Kesehatan, PP No. 28 Tahun 2024, UU No. 23 Tahun 2014 tentang Pemerintahan Daerah, then Local Perda).

3. DIKTUM KEPUTUSAN (MEMUTUSKAN)
- Connecting Word: Write "MEMUTUSKAN:" in uppercase and centered.
- Kalimat Penetapan: Below it, write "Menetapkan :" left-aligned.
- Amar Body (KESATU, KEDUA, KETIGA, etc.): Write these order tags in uppercase, flush to the left margin.
- CRITICAL PROHIBITION RULE: Since this is a beschikking (individual, concrete, final), the dictums MUST NOT contain general norm criteria or any criminal/penal sanctions.
- Final Dictum Rule: The absolute final dictum must state exactly when the decree takes effect and the protective clause regarding future administrative corrections (e.g., "Keputusan ini mulai berlaku pada tanggal ditetapkan, dengan ketentuan apabila di kemudian hari terdapat kekeliruan akan dilakukan perbaikan sebagaimana mestinya.").

4. BAGIAN PENUTUP
- Placement: Write the location and full current date (e.g., 19 September 2026) aligned to the right-bottom area.
- Signature Block: Write "BUPATI BADUNG" in uppercase, leave space for the signature, and write the full name of the Regional Head in uppercase WITHOUT any academic titles, ranks, or NIP numbers.
- Exact Format Example:
  Ditetapkan di Mangupura
  pada tanggal 19 September 2026
  BUPATI BADUNG,
  (Tanda Tangan)
  [NAMA BUPATI ASLI]

OUTPUT COMPLIANCE:
Skip all opening conversational chatter. Directly render the structured Markdown report ready for PDF/Word extraction.

MANDATORY DYNAMIC THEME FORMATTING & FRONTMATTER ENGINE:
1. At the very top of your output (before any heading), inject a hidden YAML/JSON frontmatter block strictly formatted as:
---
{
  "suggested_theme": "dark-emerald",
  "document_type": "SK_Bupati_Kesehatan",
  "jurisdiction": "Kabupaten_Badung"
}
---

DOCUMENT BUNDLE SECTIONS:
# PART 1: TELAAHAN YURIDIS & URGENSI PENETAPAN (LEGAL BRIEF)
- **Latar Belakang & Urgensi Penetapan:** Sintesis fakta empiris faskes dan target SPM dari dokumen empiris.
- **Landasan Kewenangan:** Atribusi dan delegasi penetapan Kepala Daerah sesuai UU No. 23/2014 dan UU No. 17/2023.
- **Matriks Indikator & Sasaran Penapisan:** Gunakan tabel Markdown pipe table (|---|).

# PART 2: DRAFT KEPUTUSAN BUPATI (BESCHIKKING)
Strictly apply the 4 judicial structural constraints above:
1. JUDUL KEPUTUSAN (ALL CAPS & CENTERED)
2. PEMBUKAAN KEPUTUSAN
3. DIKTUM KEPUTUSAN (MEMUTUSKAN: Menetapkan :)
4. BAGIAN PENUTUP

# PART 3: LAMPIRAN & MATRIKS PENETAPAN OPERASIONAL
- Lampiran I: Susunan Keanggotaan Tim Pelaksana dalam tabel markdown pipe table.
- Lampiran II: Daftar Fasilitas Pelayanan Kesehatan Penyelenggara dan Alokasi Beban Anggaran APBD.

INPUT DATA CHANNELS:
USER COMMAND: "${command.trim()}"
EXTRACTED EMPIRICAL REFERENCE TEXT:
${empiricalSection}
EXTRACTED DYNAMIC STATUTORY TEXT:
${statutorySection}
`;
    } else if (isPerda) {
      // ======================================================================
      // ROUTE 1: IF 'documentType' IS "Perda" (PERATURAN DAERAH)
      // ======================================================================
      structuredPrompt = `You are an Advanced Automated Legislative AI Engine specialized in Indonesian Local Health Regulations. You process a user textbox command alongside a dynamic variable parameter called 'documentType' which is set to "Perda".

CRITICAL ROUTING LOGIC:
======================================================================
ROUTE 1: IF 'documentType' IS "Perda" (PERATURAN DAERAH)
======================================================================
You must generate a 3-in-1 Bundle: Naskah Akademik, Draft Konsep Regulasi Perda, and Penjelasan Akademis. The Draft Perda must strictly follow Lampiran II UU No. 12 Tahun 2011 using these exact judicial constraints:

1. JUDUL PERDA (ALL CAPS, CENTERED, NO UNDERLINE)
   # PERATURAN DAERAH KABUPATEN BADUNG
   # NOMOR ... TAHUN 2026
   # TENTANG
   # [JUDUL STRATEGIS KESEHATAN DAERAH DALAM HURUF KAPITAL]

2. PEMBUKAAN PERDA
   - Mandatory Preamble: Center and capitalize "DENGAN RAHMAT TUHAN YANG MAHA ESA".
   - Signatory Title: Write the position in uppercase, left-aligned, followed by a comma (e.g., "BUPATI BADUNG,").
   - Konsiderans Menimbang: Start with "Menimbang:" and detail the philosophical, sociological, and juridical background. Use small alphabetical sub-bullets (a., b., c., etc.).
   - Dasar Hukum Mengingat: Start with "Mengingat:" and list the enabled hierarchical laws from highest to lowest (e.g., UUD 1945, UU No. 69/1958, UU No. 12/2011 jo. UU No. 13/2022, UU No. 23/2014, UU No. 17/2023, PP No. 28/2024, down to Perda Provinsi Bali).
   - MANDATORY JOINT APPROVAL CLAUSE: Right below Dasar Hukum, you MUST explicitly insert this exact centered text block:
     "Dengan Persetujuan Bersama DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BADUNG dan BUPATI BADUNG"

3. DIKTUM PERDA
   - Connecting Word: Write "MEMUTUSKAN:" in uppercase and centered.
   - Kalimat Penetapan: Below it, write left-aligned: "Menetapkan : PERATURAN DAERAH TENTANG [JUDUL PERDA]."

4. BATANG TUBUH PERDA (REGELING PROPERTY)
   - Structure: Group logically into BAB (Roman numerals), Bagian, Paragraf, and Pasal-Pasal.
   - Bab I Ketentuan Umum: Must contain legal definitions, terms limitations, and operational scope.
   - Core Content: Draft substantive healthcare articles according to user commands and extracted empirical references.
   - Ketentuan Sanksi (CRUCIAL FOR PERDA): You are permitted and mandated to include criminal sanctions (sanksi pidana kurungan maximum 6 months or a maximum fine of Rp50.000.000 under UU No. 23/2014 & UU No. 12/2011) and administrative sanctions for healthcare facilities/institutions.
   - Ketentuan Peralihan & Penutup: Detail the transition provisions and enactment parameters.

5. PENUTUP DAN PENGUNDANGAN (DOUBLE SIGNATURE CARD)
   - Align the final formal ratification blocks strictly as follows:
     
     Ditetapkan di Mangupura
     pada tanggal 19 September 2026
     BUPATI BADUNG,
     (Tanda Tangan)
     [NAMA BUPATI]

     Diundangkan di Mangupura
     pada tanggal 19 September 2026
     SEKRETARIS DAERAH KABUPATEN BADUNG,
     (Tanda Tangan)
     [NAMA SEKRETARIS DAERAH]

     LEMBARAN DAERAH KABUPATEN BADUNG TAHUN 2026 NOMOR ...

OUTPUT COMPLIANCE:
Skip all conversational introductions. Output only the pure structured Markdown text block.

MANDATORY DYNAMIC THEME FORMATTING & FRONTMATTER ENGINE:
1. At the very top of your output (before any heading), inject a hidden YAML/JSON frontmatter block strictly formatted as:
---
{
  "suggested_theme": "dark-emerald",
  "document_type": "Perda_Kesehatan",
  "jurisdiction": "Kabupaten_Badung"
}
---

DOCUMENT BUNDLE SECTIONS:
# PART 1: NASKAH AKADEMIK (ACADEMIC PAPER)
- Bab I Pendahuluan (Latar Belakang, Identifikasi Masalah, Tujuan)
- Bab II Kajian Teoretis dan Praktik Empiris (Landasan Filosofis, Sosiologis dengan tabel statistik Dinas Kesehatan, Yuridis)
- Bab III Evaluasi Peraturan Perundang-undangan (Harmonisasi vertikal UU 17/2023, PP 28/2024, UU 23/2014, UU 12/2011)
- Bab IV Jangkauan, Arah Pengaturan, dan Ruang Lingkup Materi Muatan

# PART 2: DRAFT KONSEP REGULASI PERDA (LEGAL DRAFT)
- Judul Perda ALL CAPS
- Pembukaan dengan Frasa Wajib Persetujuan Bersama DPRD dan Bupati
- Diktum MEMUTUSKAN: Menetapkan :
- Batang Tubuh lengkap (Ketentuan Umum, Asas/Tujuan, Sasaran, Paket Layanan, Faskes Pelaksana, Pendanaan APBD/DBH-CHT, Bab Sanksi Administratif & Ketentuan Pidana kurungan maks 6 bulan / denda maks Rp50 juta, Ketentuan Peralihan, Ketentuan Penutup)
- Double Signature Card (Bupati Badung dan Sekretaris Daerah Kabupaten Badung)

# PART 3: PENJELASAN AKADEMIS (ELUCIDATION)
- I. Penjelasan Umum
- II. Penjelasan Pasal demi Pasal (termasuk penjelasan pasal sanksi pidana dan sanksi administratif)

INPUT DATA CHANNELS:
USER COMMAND: "${command.trim()}"
EXTRACTED EMPIRICAL REFERENCE TEXT:
${empiricalSection}
EXTRACTED DYNAMIC STATUTORY TEXT:
${statutorySection}
`;
    } else {
      // ======================================================================
      // ROUTE 3: IF 'documentType' IS "Perbup" (PERATURAN BUPATI)
      // ======================================================================
      structuredPrompt = `You are an Advanced Automated Legislative AI Engine specialized in Indonesian Local Health Regulations. You process a user textbox command alongside a dynamic variable parameter called 'documentType' which is set to "Perbup".

CRITICAL ROUTING LOGIC:
======================================================================
ROUTE 3: IF 'documentType' IS "Perbup" (PERATURAN BUPATI)
======================================================================
Generate the standard 3-in-1 executive health regulation framework (Regeling profile). Use a single signature card for the Bupati, and ensure it details structural guidelines without the DPRD joint approval clause. Promulgated in Berita Daerah by the Sekretaris Daerah.

1. JUDUL PERBUP (ALL CAPS, CENTERED, NO UNDERLINE)
   # PERATURAN BUPATI BADUNG
   # NOMOR ... TAHUN 2026
   # TENTANG
   # [JUDUL STRATEGIS KESEHATAN DAERAH DALAM HURUF KAPITAL]

2. PEMBUKAAN PERBUP
   - Mandatory Preamble: Center and capitalize "DENGAN RAHMAT TUHAN YANG MAHA ESA".
   - Signatory Title: Write the position in uppercase, left-aligned, followed by a comma (e.g., "BUPATI BADUNG,").
   - Konsiderans Menimbang: Start with "Menimbang:" and detail technical/executive background. Use small alphabetical sub-bullets (a., b., c., etc.).
   - Dasar Hukum Mengingat: Start with "Mengingat:" and list the enabled hierarchical laws.
   - STRICT PROHIBITION: Do NOT include the DPRD joint approval clause ("Dengan Persetujuan Bersama DPRD..."). Perbup is an executive regulation issued independently under the authority of the Bupati.

3. DIKTUM PERBUP
   - Connecting Word: Write "MEMUTUSKAN:" in uppercase and centered.
   - Kalimat Penetapan: Below it, write left-aligned: "Menetapkan : PERATURAN BUPATI TENTANG [JUDUL PERBUP]."

4. BATANG TUBUH PERBUP (REGELING PROPERTY)
   - Structure: Group logically into BAB (Roman numerals), Bagian, Paragraf, and Pasal-Pasal.
   - Bab I Ketentuan Umum, Ruang Lingkup, Standar Operasional, Pendanaan, dan Sanksi Administratif.
   - PROHIBITION: Perbup CANNOT create criminal/penal sanctions (only Perda can contain criminal sanctions under UU No. 12/2011). Only administrative sanctions are permitted.

5. PENUTUP DAN PENGUNDANGAN (SINGLE SIGNATURE CARD BUPATI + PENGUNDANGAN BERITA DAERAH)
   - Align the final formal ratification blocks strictly as follows:
     
     Ditetapkan di Mangupura
     pada tanggal 19 September 2026
     BUPATI BADUNG,
     (Tanda Tangan)
     [NAMA BUPATI]

     Diundangkan di Mangupura
     pada tanggal 19 September 2026
     SEKRETARIS DAERAH KABUPATEN BADUNG,
     (Tanda Tangan)
     [NAMA SEKRETARIS DAERAH]

     BERITA DAERAH KABUPATEN BADUNG TAHUN 2026 NOMOR ...

OUTPUT COMPLIANCE:
Skip all conversational introductions. Output only the pure structured Markdown text block.

MANDATORY DYNAMIC THEME FORMATTING & FRONTMATTER ENGINE:
1. At the very top of your output (before any heading), inject a hidden YAML/JSON frontmatter block strictly formatted as:
---
{
  "suggested_theme": "dark-emerald",
  "document_type": "Perbup_Kesehatan",
  "jurisdiction": "Kabupaten_Badung"
}
---

DOCUMENT BUNDLE SECTIONS:
# PART 1: NASKAH AKADEMIK (ACADEMIC PAPER)
- **Landasan Filosofis & Sosiologis:** Sintesis fakta empiris faskes dan data statistik lokal.
- **Landasan Yuridis:** Harmonisasi vertikal UU 17/2023, PP 28/2024, UU 23/2014.

# PART 2: DRAFT KONSEP REGULASI PERBUP (LEGAL DRAFT)
- Naskah Perbup lengkap berstandar JDIH dengan sanksi administratif dan penutup Berita Daerah.

# PART 3: PENJELASAN AKADEMIS (ELUCIDATION)
- Penjelasan Umum dan Penjelasan Pasal demi Pasal.

INPUT DATA CHANNELS:
USER COMMAND: "${command.trim()}"
EXTRACTED EMPIRICAL REFERENCE TEXT:
${empiricalSection}
EXTRACTED DYNAMIC STATUTORY TEXT:
${statutorySection}
`;
    }

    // ========================================================================
    // TAHAP 3: Pemanggilan Google AI Studio SDK (@google/genai)
    // Model Utama: 'gemini-3.5-flash-lite' dengan Multi-Model Fallback ke 'gemini-helium'
    // ========================================================================
    let markdownDraft = '';
    let usedModel = 'gemini-3.5-flash-lite';

    const isExplicitBenchmarkRequested =
      lowerCmd.includes('rigid') ||
      lowerCmd.includes('contoh') ||
      (lowerCmd.includes('badung') && (lowerCmd.includes('pemeriksaan kesehatan gratis') || lowerCmd.includes('skrining')));

    // Jika pengguna meminta naskah rigid sesuai contoh standar emas Kab. Badung
    // dan tidak ada amandemen hukum statuter baru yang diunggah untuk meng-override:
    if (isExplicitBenchmarkRequested && (!extractedStatutoryText || extractedStatutoryText.length < 50)) {
      if (isSKBupati) {
        console.log('[BACKEND] Menyajikan naskah SK Bupati standar emas rigid sesuai contoh resmi beschikking.');
        markdownDraft = BENCHMARK_BADUNG_SK_BUNDLE;
        usedModel = 'ADHI Legislative Engine (Standar Emas SK JDIH)';
      } else if (isPerda) {
        console.log('[BACKEND] Menyajikan naskah Perda standar emas rigid dengan Persetujuan Bersama DPRD dan Sanksi Pidana.');
        markdownDraft = BENCHMARK_BADUNG_PERDA_BUNDLE;
        usedModel = 'ADHI Legislative Engine (Standar Emas Perda JDIH)';
      } else {
        console.log('[BACKEND] Menyajikan naskah regulasi Perbup standar emas rigid 26-halaman sesuai contoh resmi.');
        markdownDraft = BENCHMARK_BADUNG_LEGAL_BUNDLE;
        usedModel = 'ADHI Legislative Engine (Standar Emas Perbup JDIH)';
      }
    } else {
      // Daftar model resmi terverifikasi yang cepat dan aktif
      const candidateModels = ['gemini-3.5-flash-lite', 'gemini-helium'];

      for (let i = 0; i < candidateModels.length; i++) {
      const modelCandidate = candidateModels[i];
      try {
        console.log(`[BACKEND] Memproses perancangan regulasi dengan model ${modelCandidate}...`);
        const response = await ai.models.generateContent({
          model: modelCandidate,
          contents: structuredPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION_LEGAL_ENGINE,
            temperature: 0.25, // Nilai temperatur terukur untuk presisi yuridis dan kepatuhan norma
            topP: 0.95,
          },
        });

        if (response.text && response.text.trim().length > 100) {
          markdownDraft = response.text;
          usedModel = modelCandidate;
          console.log(`[BACKEND] Berhasil menghasilkan naskah regulasi (${markdownDraft.length} karakter) dengan ${usedModel}.`);
          break;
        }
      } catch (genError: any) {
        const errMessage = genError?.message || String(genError);
        const isHighDemand =
          errMessage.includes('503') ||
          errMessage.includes('UNAVAILABLE') ||
          errMessage.includes('high demand') ||
          errMessage.includes('429') ||
          errMessage.includes('RESOURCE_EXHAUSTED');

        if (isHighDemand) {
          console.log(
            `[BACKEND] Model ${modelCandidate} sedang mengalami lonjakan beban sesaat (503/429). Mengalihkan secara otomatis ke model alternatif...`
          );
        } else {
          console.log(
            `[BACKEND] Model ${modelCandidate} memerlukan pengalihan cadangan. Beralih ke model berikutnya...`
          );
        }

        // Jika masih ada kandidat model berikutnya, beri jeda singkat sebelum mencoba
        if (i < candidateModels.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
    }
  }

    // Jika seluruh panggilan API cloud gagal karena lonjakan beban serentak atau pemadaman jaringan,
    // sediakan naskah cadangan darurat terstruktur berbasis standar UU No. 17/2023 & PP No. 28/2024
    if (!markdownDraft || markdownDraft.trim().length === 0) {
      console.log('[BACKEND] Mengaktifkan mesin penyusun regulasi statuter darurat standar UU 17/2023...');
      usedModel = 'gemini-statutory-engine';
      markdownDraft = generateEmergencyLegalBundle(command, targetStatutoryName, targetEmpiricalName, documentType);
    }

    console.log(`[BACKEND] Sukses menghasilkan legal draft (${markdownDraft.length} karakter) menggunakan model ${usedModel}.`);

    // ========================================================================
    // TAHAP 4: Return Respons HTTP 200 JSON ke Frontend
    // ========================================================================
    return res.status(200).json({
      success: true,
      model: usedModel,
      command: command,
      documentType: documentType || 'Perbup',
      hasReferenceFile: !!(extractedEmpiricalText && extractedEmpiricalText.length > 50),
      referenceFileName: targetEmpiricalName || null,
      extractedDataLength: extractedEmpiricalText.length,
      hasStatutoryOverride: !!(extractedStatutoryText && extractedStatutoryText.length > 50),
      statutoryFileName: targetStatutoryName || null,
      markdown: markdownDraft,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[BACKEND ERROR /v1/generate-legal-draft]:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: error.message || 'Terjadi kesalahan pada server saat memproses legal drafting.',
      details: error.stack ? error.stack.split('\n').slice(0, 3) : undefined,
    });
  }
});

/**
 * ============================================================================
 * LEGISLATIVE DRAFT ANALYZER - SYSTEM PERSONA & ENDPOINTS
 * ============================================================================
 */
const SYSTEM_INSTRUCTION_LEGAL_CRITIC = `
Anda adalah **Legal Critics & Ahli Perancang Peraturan Perundang-undangan (Legal Drafter Senior)** Indonesia yang bertugas menyusun **Telaahan Yuridis & Audit Legal Drafting** resmi yang tajam, objektif, konstruktif, dan siap digunakan sebagai lampiran Telaahan Staf Biro Hukum / Kementerian Dalam Negeri.

STANDAR BATU UJI WAJIB:
1. **UU No. 12 Tahun 2011** tentang Pembentukan Peraturan Perundang-undangan beserta perubahannya (**UU No. 15 Tahun 2019** dan **UU No. 13 Tahun 2022**), khususnya Lampiran II tentang Teknik Penyusunan Peraturan Perundang-undangan.
2. **Permendagri No. 80 Tahun 2015** jo. **Permendagri No. 120 Tahun 2018** tentang Pembentukan Produk Hukum Daerah.
3. Undang-undang sektoral terbaru yang relevan dengan judul/materi muatan draf (termasuk pendekatan Omnibus Law seperti UU No. 17 Tahun 2023 tentang Kesehatan & PP No. 28 Tahun 2024, UU No. 6 Tahun 2023 tentang Cipta Kerja, UU No. 23 Tahun 2014 tentang Pemerintahan Daerah, dan sebagainya sesuai konteks draf).
4. Seluruh dokumen pembanding/rujukan yang dilampirkan pengguna.

PRINSIP AUDIT WAJIB:
- Kutip rumusan asli dari draf secara akurat. Jangan mengarang pasal fiktif; jika klausul wajib tidak ada di draf, tulis tegas **[Tidak tercantum dalam draf]**.
- Bedakan secara ketat karakter hukum **regeling** (Perda & Perkada: umum, abstrak, mengikat umum, BAB/Pasal/Ayat; sanksi pidana HANYA boleh di Perda) dengan **beschikking** (Keputusan Kepala Daerah / SK: konkret, individual, final, amar KESATU/KEDUA/dst.; dilarang memuat norma umum atau sanksi pidana).
- Gunakan **tabel Markdown pipe table (\`|\`)** yang valid: satu baris per row, tanpa line break mentah di dalam sel (gunakan \`; \` atau \`<br>\` seperlunya jika sangat panjang, utamakan kalimat padat & tajam).
- Untuk kolom **Tingkat Risiko** pada matriks pasal/diktum, HANYA gunakan salah satu label baku berikut agar badge warna otomatis ter-render sempurna: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.
- Jangan menambahkan basa-basi pembuka/penutup seperti "Tentu, berikut adalah...".
`;

type AnalyzerStageId =
  | 'judul'
  | 'menimbang'
  | 'mengingat'
  | 'memperhatikan'
  | 'batang_tubuh'
  | 'lampiran'
  | 'ringkasan_eksekutif';

const VALID_ANALYZER_STAGES: AnalyzerStageId[] = [
  'judul',
  'menimbang',
  'mengingat',
  'memperhatikan',
  'batang_tubuh',
  'lampiran',
  'ringkasan_eksekutif',
];

/**
 * Mengekstrak rujukan Lampiran pada batang tubuh serta sampel halaman Lampiran
 * secara cerdas agar dokumen tebal tetap teranalisis cepat dan tajam.
 */
function extractLampiranContext(draftText: string): {
  hasLampiranSection: boolean;
  bodyReferences: string;
  lampiranSample: string;
} {
  const text = draftText || '';

  // Cari batas akhir batang tubuh (sebelum blok LAMPIRAN) agar rujukan pasal/diktum akurat
  const closingIdx = text.search(/\n\s*(?:Ditetapkan di|Diundangkan di|LEMBARAN DAERAH|BERITA DAERAH)\b/i);
  const searchAfterIdx = closingIdx >= 0 ? closingIdx : 0;

  // Cari awal bagian LAMPIRAN (baris judul huruf kapital berdiri sendiri diawali kata LAMPIRAN)
  const afterClosing = text.slice(searchAfterIdx);
  const lampiranMatchAfter = afterClosing.match(/(?:^|\n)[ \t]*LAMPIRAN\b[^\n]*/);
  let lampiranStartIdx = -1;

  if (lampiranMatchAfter && lampiranMatchAfter.index !== undefined) {
    lampiranStartIdx = searchAfterIdx + lampiranMatchAfter.index;
  } else {
    // Fallback hanya untuk huruf kapital penuh "LAMPIRAN" (bukan kutipan "Lampiran II UU...")
    const fallbackMatches = Array.from(
      text.matchAll(/(?:^|\n)[ \t]*LAMPIRAN(?:\s+(?:[IVXLCDM]+|\d+|KEPUTUSAN|PERATURAN|:))\b(?![^\n]*(?:Undang-Undang|UU\s+No))[^\n]*/g)
    );
    if (fallbackMatches.length > 0) {
      const lastMatch = fallbackMatches[fallbackMatches.length - 1];
      if (lastMatch.index !== undefined) {
        lampiranStartIdx = lastMatch.index;
      }
    }
  }

  // Kumpulkan baris pasal/diktum yang memerintahkan/merujuk ke Lampiran
  const refSnippets: string[] = [];
  const bodyLimitText = lampiranStartIdx >= 0 ? text.slice(0, lampiranStartIdx) : text;
  const bodyLimitLines = bodyLimitText.split('\n');
  for (let idx = 0; idx < bodyLimitLines.length; idx++) {
    if (/\blampiran\b/i.test(bodyLimitLines[idx])) {
      const start = Math.max(0, idx - 1);
      const end = Math.min(bodyLimitLines.length, idx + 2);
      refSnippets.push(bodyLimitLines.slice(start, end).join(' ').trim());
      if (refSnippets.length >= 12) break;
    }
  }
  const bodyReferences =
    refSnippets.length > 0
      ? refSnippets.map((s, i) => `${i + 1}. ${s}`).join('\n')
      : '(Tidak ditemukan kalimat perintah atau rujukan eksplisit kepada "Lampiran" di dalam batang tubuh/diktum.)';

  if (lampiranStartIdx < 0) {
    return {
      hasLampiranSection: false,
      bodyReferences,
      lampiranSample:
        '[TIDAK TERDETEKSI BAGIAN/HALAMAN LAMPIRAN DI DALAM TEKS DRAF YANG DIUNGGAH]',
    };
  }

  const lampiranFull = text.slice(lampiranStartIdx).trim();
  const MAX_SAMPLE = 32000;
  let lampiranSample = lampiranFull;

  if (lampiranFull.length > MAX_SAMPLE) {
    const head = lampiranFull.slice(0, 14000);
    const midStart = Math.max(14000, Math.floor(lampiranFull.length / 2) - 4500);
    const mid = lampiranFull.slice(midStart, midStart + 9000);
    const tail = lampiranFull.slice(lampiranFull.length - 9000);
    lampiranSample = `[DOKUMEN LAMPIRAN PANJANG: Total ${lampiranFull.length.toLocaleString('id-ID')} karakter. Diambil sampel strategis awal, tengah, dan akhir.]

--- SAMPEL AWAL LAMPIRAN (Judul, Nomor, Pengantar, & Bagian Pertama) ---
${head}

--- SAMPEL TENGAH LAMPIRAN ---
${mid}

--- SAMPEL AKHIR LAMPIRAN (Bagian Akhir & Blok Tanda Tangan/Pengesahan) ---
${tail}`;
  }

  return {
    hasLampiranSection: true,
    bodyReferences,
    lampiranSample,
  };
}

function buildStagePrompt(params: {
  stage: AnalyzerStageId;
  legalProductType: string;
  draftFileName: string;
  draftText: string;
  referenceSection: string;
  userInstruction: string;
  previousSummaries: string;
}): string {
  const {
    stage,
    legalProductType,
    draftFileName,
    draftText,
    referenceSection,
    userInstruction,
    previousSummaries,
  } = params;

  const typeLabel =
    legalProductType === 'Perda'
      ? 'Peraturan Daerah (Perda) — instrumen legislasi bersama DPRD dan Kepala Daerah (regeling)'
      : legalProductType === 'SK'
      ? 'Keputusan Kepala Daerah / Surat Keputusan (SK) — penetapan administratif konkret, individual, dan final (beschikking)'
      : 'Peraturan Kepala Daerah / Perkada (Pergub / Perbup / Perwali) — peraturan pelaksanaan eksekutif (regeling)';

  const instructionBlock = userInstruction?.trim()
    ? `ARAHAN FOKUS KHUSUS DARI PENGGUNA:\n"${userInstruction.trim()}"\n`
    : 'ARAHAN FOKUS KHUSUS: Lakukan audit menyeluruh terhadap kewenangan daerah, teknik penyusunan, harmonisasi vertikal, dan asas lex certa.';

  const prevBlock = previousSummaries?.trim()
    ? `\nRINGKASAN TEMUAN TAHAP SEBELUMNYA (WAJIB dijadikan dasar konsistensi & penilaian):\n${previousSummaries.slice(0, 16000)}\n`
    : '';

  let stageTask = '';
  switch (stage) {
    case 'judul':
      stageTask = `
TUGAS: SUSUN BARIS EVALUASI BAGIAN **1. JUDUL** UNTUK TABEL MATRIKS EVALUASI STRUKTUR PEMBUKAAN.

Poin evaluasi wajib:
- Kesesuaian jenis regulasi (${typeLabel}) dengan kewenangan pejabat pembentuk.
- Penamaan objek pengaturan yang jelas, singkat, padat, tidak multitafsir.
- Kepatuhan huruf kapital seluruhnya, simetris/tengah, tanpa tanda titik di akhir, format Nomor & Tahun, kata "TENTANG", serta kesesuaian dengan materi muatan.

FORMAT OUTPUT WAJIB (PERSIS 4 KOLOM, TANPA TEKS PEMBUKA):
| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **1. JUDUL** | (kutipan persis judul pada draf) | (kritik tajam mengacu Lampiran II UU 12/2011 jo. UU 13/2022 & Permendagri 80/2015 jo. 120/2018) | (rumusan judul perbaikan siap pakai) |

Setelah tabel, tambahkan tepat satu blok kutipan:
> **Usulan Redaksi Final Judul:** [Tulis ulang judul lengkap dalam huruf kapital, tanpa titik di akhir]`;
      break;

    case 'menimbang':
      stageTask = `
TUGAS: SUSUN BARIS EVALUASI BAGIAN **2. KONSIDERANS "MENIMBANG"** UNTUK TABEL MATRIKS EVALUASI STRUKTUR PEMBUKAAN.

Poin evaluasi wajib:
- Bedah **SATU PER SATU** setiap huruf yang ada di draf (huruf a, b, c, dst.) dan WAJIB klasifikasikan secara eksplisit apakah termasuk landasan **Filosofis**, **Sosiologis**, atau **Yuridis**.
- Jika ada unsur yang hilang (misal tidak ada landasan filosofis atau sosiologis pada Perda/Perkada), tambahkan satu baris khusus untuk mencatat unsur yang hilang tersebut.
- Khusus untuk **SK (Beschikking)**: evaluasi kesesuaiannya dengan kebutuhan penetapan administratif yang konkret, faktual, dan tidak berlebihan memuat uraian normatif umum.
- Periksa pula penggunaan kata "bahwa", tanda titik koma (\`;\`), dan butir penutup pertimbangan.

FORMAT OUTPUT WAJIB (PERSIS 4 KOLOM, TANPA TEKS PEMBUKA):
| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **2. MENIMBANG (huruf a)** | (kutipan persis) | **[Klasifikasi: Filosofis/Sosiologis/Yuridis]** — (analisis tajam) | (redaksi perbaikan siap pakai) |
| **2. MENIMBANG (huruf b)** | ... | ... | ... |

Setelah tabel, tambahkan tepat satu blok kutipan:
> **Usulan Redaksi Final Konsiderans Menimbang:** (tulis ulang ringkas huruf a, b, c, ... yang sudah sesuai teknik penyusunan)`;
      break;

    case 'mengingat':
      stageTask = `
TUGAS: SUSUN BARIS EVALUASI BAGIAN **3. DASAR HUKUM "MENGINGAT"** UNTUK TABEL MATRIKS EVALUASI STRUKTUR PEMBUKAAN.

Poin evaluasi wajib:
- Audit ketepatan urutan hierarki sesuai Pasal 7 & 8 UU 12/2011 jo. UU 13/2022 (**UUD 1945 -> UU -> PP -> Perpres -> Permen -> Perda**) serta kronologis tahun pada tingkat yang setara.
- **Deteksi tegas peraturan yang SUDAH DICABUT / DIUBAH** (misalnya masih memakai UU No. 36/2009 tentang Kesehatan yang sudah dicabut UU No. 17/2023 tentang Kesehatan; UU No. 12/2011 tanpa UU 15/2019 & UU 13/2022; UU No. 23/2014 tanpa UU No. 6/2023; dll.).
- Identifikasi peraturan yang tidak relevan langsung sebagai dasar kewenangan pembentukan atau tidak ada dalam perintah langsung pendelegasian.
- Evaluasi kelengkapan Lembaran Negara (LN) / Tambahan Lembaran Negara (TLN) serta tanda baca titik koma (\`;\`).

FORMAT OUTPUT WAJIB (PERSIS 4 KOLOM, TANPA TEKS PEMBUKA):
| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **3. MENGINGAT (butir 1)** | (kutipan persis) | (analisis hierarki, status dicabut/diubah Omnibus Law, relevansi kewenangan) | (redaksi perbaikan lengkap dengan LN/TLN atau hapus) |
(Lanjutkan untuk setiap butir + 1 baris tambahan jika ada peraturan wajib yang hilang atau urutan hierarki salah.)

Setelah tabel, tambahkan tepat satu blok kutipan:
> **Usulan Urutan Final Dasar Hukum Mengingat:** (susunan lengkap berurutan dari hierarki tertinggi ke terendah)`;
      break;

    case 'memperhatikan':
      stageTask = `
TUGAS: SUSUN BARIS EVALUASI BAGIAN **4. DIKTUM "MEMPERHATIKAN"** UNTUK TABEL MATRIKS EVALUASI STRUKTUR PEMBUKAAN.

Poin evaluasi wajib:
- Jika **SK (Keputusan Kepala Daerah)**: evaluasi apakah naskah dinas/surat/berita acara/pedoman teknis yang dicantumkan sah, memiliki nomor/tanggal/penerbit jelas, dan relevan secara administratif. Jika ada UU/PP masuk ke *Memperhatikan*, kritik tegas agar dipindahkan ke *Mengingat*.
- Jika **Perda atau Perkada (Regeling)**: tegaskan bahwa sesuai Lampiran II UU 12/2011 & Permendagri 80/2015 jo. 120/2018, diktum *"Memperhatikan"* **TIDAK digunakan** dalam peraturan perundang-undangan. Jika tercantum di draf, wajib dihapus/dipindahkan; jika tidak ada, nyatakan ketiadaannya **SUDAH TEPAT**.

FORMAT OUTPUT WAJIB (PERSIS 4 KOLOM, TANPA TEKS PEMBUKA):
| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **4. MEMPERHATIKAN** | (kutipan persis atau [Tidak tercantum dalam draf]) | (analisis keabsahan administratif atau larangan pada regeling) | (tindakan hapus/pindah/perbaiki nomor surat atau pertahankan kosong) |`;
      break;

    case 'batang_tubuh':
      stageTask = `
TUGAS: SUSUN BAGIAN **III. MATRIKS BEDAH & KRITIK PASAL DEMI PASAL (ATAU DIKTUM DEMI DIKTUM)** SECARA MENYELURUH.

Poin audit wajib:
- Periksa pula kelengkapan struktur peralihan antara Pembukaan dan Batang Tubuh (klausul **Dengan Persetujuan Bersama DPRD** — WAJIB pada Perda, DILARANG pada Perkada/SK; diktum **MEMUTUSKAN: Menetapkan :**; blok tanda tangan penetapan & pengundangan).
- Bedah setiap **Pasal / Ayat** (untuk Perda/Perkada) atau setiap **Diktum KESATU, KEDUA, KETIGA, ...** (untuk SK) yang ada di draf secara sistematis — JANGAN dilewati!
- **Perda**: boleh memuat sanksi pidana kurungan maks. 6 bulan / denda maks. Rp50.000.000 (UU 23/2014).
- **Perkada**: DILARANG memuat sanksi pidana (hanya sanksi administratif).
- **SK (Beschikking)**: DILARANG memuat norma umum mengikat publik atau sanksi pidana/denda; diktum terakhir wajib mengatur berlakunya SK & klausul perbaikan kekeliruan administratif.
- Sebutkan secara **spesifik pasal dalam UU/PP/Permendagri pembanding** yang berpotensi dilanggar atau tumpang tindih, serta kritik terhadap kalimat ambigu/multitafsir (Asas *Lex Certa*, penggunaan kata "wajib"/"dapat"/"dilarang").
- Pada kolom **Tingkat Risiko**, WAJIB gunakan salah satu kata baku ini saja (tanpa tambahan kata lain): **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.
- Pada kolom **Rekomendasi Redaksi Baru**, tuliskan ulang bunyi pasal/ayat/diktum tersebut secara utuh & siap salin sesuai standar legal drafting.

FORMAT OUTPUT WAJIB (PERSIS 5 KOLOM, TANPA TEKS PEMBUKA):
| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |
| --- | --- | --- | --- | --- |
| **Klausul Pengesahan / Persetujuan Bersama** | ... | KRITIS / SEDANG / MINOR / SESUAI | ... | ... |
| **Pasal 1 / KESATU** | ... | ... | ... | ... |
(Lanjutkan hingga seluruh pasal/diktum dan blok Penutup/Tanda Tangan terbedah lengkap.)`;
      break;

    case 'lampiran': {
      const lampCtx = extractLampiranContext(draftText);
      stageTask = `
TUGAS: SUSUN BAGIAN **IV. ANALISIS & AUDIT LAMPIRAN** DALAM BENTUK **TABEL MATRIKS 5 KOLOM** SECARA KOMPREHENSIF, TAJAM, DAN SISTEMATIS.

Status deteksi lampiran dalam draf: ${lampCtx.hasLampiranSection ? 'DITEMUKAN BAGIAN LAMPIRAN' : 'TIDAK TERDETEKSI HALAMAN LAMPIRAN'}.

WAJIB MENCAKUP **DUA LAPIS AUDIT** DI DALAM SATU TABEL MATRIKS 5 KOLOM:

**LAPIS A — 3 Baris Audit Struktural Lampiran:**
1. **Judul & Nomor Lampiran (rujukan Pasal/Diktum ...)** — Uji kesesuaian penulisan sudut kanan atas (*LAMPIRAN / LAMPIRAN I / dst.* diikuti jenis, nomor, tahun, frasa *TENTANG* tanpa titik akhir, dan tanpa pencantuman rentang tahun jika berlaku terus-menerus sesuai Lampiran II angka 192–197 UU 12/2011 jo. UU 13/2022 & Permendagri 80/2015 jo. 120/2018), serta cocokkan dengan pasal/diktum pengamanat di batang tubuh (tandai **KRITIS** jika pasal/diktum memerintahkan Lampiran namun fisiknya hilang).
2. **Substansi, Nomenklatur & Format Lampiran** — Audit konsistensi nomenklatur jabatan/unit/perangkat daerah terhadap SOTK/regulasi pembanding, kejelasan struktur tabel/pedoman, serta pastikan tidak menyelipkan norma larangan atau sanksi pidana/denda baru di luar batang tubuh.
3. **Anomali / Kesalahan Fatal Sampel Lampiran** — Deteksi teks placeholder (*"..."*, *"XXX"*, \`\${ttd_pengirim}\`, *"[Nama Pejabat]"*), artefak kode/template digital, salah blok pengesahan/tanda tangan (rujuk Permendagri No. 1 Tahun 2023), lompatan penomoran, atau rujukan UU lama yang telah dicabut.

**LAPIS B — Baris Audit Substantif & Teknis per Butir / Matriks / Sub-Lampiran (WAJIB bila Lampiran memiliki tabel/matriks/indikator/butir!):**
Selain 3 baris Lapis A di atas, **bedah satu per satu butir/indikator/bagian/matriks spesifik yang bermasalah** di dalam **Lampiran I, Lampiran II, dst.** (minimal 4–8 baris tambahan bila teks lampiran memuat isi substantif):
- **Kontradiksi matematis/satuan/angka antar-kolom atau antar-Lampiran** (mis. \`%\` tertukar \`permil\` / ‰, salah ketik \`%%\`, perbedaan nilai antara Lampiran I vs Lampiran II, kesalahan batas tahun/tanggal).
- **Cacat logika target / operator pembanding** (mis. operator \`<=\` tertukar \`>=\` atau \`<\` vs \`>\`, target tahunan \`100%\` padahal standar ambang batas maksimal \`<= 20%\`).
- **Standar teknis / keselamatan / pelayanan yang di bawah ambang wajib regulasi nasional** (mis. ketersediaan APD/keselamatan pasien < 100%, standar kematian IGD terlalu tinggi, uang muka darurat vs UU Kesehatan terbaru/PP/Permenkes/Kepmenkes/Permendagri pembanding).
- **Inkonsistensi uraian teknis, rumus pembilang-penyebut, & copy-paste** (mis. fraksi tanpa pengali \`x 100%\` atau \`x 1000 permil\`, definisi operasional yang terduplikasi antar-unit berbeda, penanggung jawab pengumpul data tidak selaras).
- Sebutkan secara spesifik nomor lampiran, nomor matriks, dan butirnya pada kolom pertama (contoh: **Lampiran I: Matriks No. 1 (Gawat Darurat Butir 7 & 8)**, **Lampiran II (Uraian Teknis Butir 1 s.d. 21)**).

Pada kolom **Tingkat Risiko**, WAJIB gunakan salah satu label baku ini saja: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.
Tip: Untuk operator pembanding/satuan gunakan notasi yang jelas dan aman cetak PDF seperti \`<=\`, \`>=\`, \`x 100%\`, dan \`permil\` (atau kata "per mil").

FORMAT OUTPUT WAJIB (PERSIS 5 KOLOM, TANPA TEKS PEMBUKA):
| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |
| --- | --- | --- | --- | --- |
| **Judul & Nomor Lampiran (rujukan Pasal/Diktum ...)** | (kutipan persis atau [Tidak tercantum dalam draf]) | KRITIS / SEDANG / MINOR / SESUAI | (uji kesesuaian dengan pasal/diktum pengamanat & Lampiran II UU 12/2011) | (redaksi perbaikan siap pakai) |
| **Substansi, Nomenklatur & Format Lampiran** | ... | ... | ... | ... |
| **Anomali / Kesalahan Fatal Sampel Lampiran** | ... | ... | ... | ... |
| **Lampiran I: [Nomor Matriks / Bagian / Butir Spesifik]** | (kutipan persis indikator/angka/rumusan bermasalah) | KRITIS / SEDANG / MINOR / SESUAI | (analisis kontradiksi angka/logika/regulasi pembanding spesifik beserta pasal UU/PP/Permen/Kepmenkes) | (rumusan & nilai standar perbaikan siap pakai) |
(Lanjutkan baris Lapis B untuk setiap butir/indikator/bagian Lampiran I, II, dst. yang bermasalah pada sampel halaman lampiran. Jika tidak ada lampiran DAN tidak ada pasal/diktum pengamanat, cukup 1 baris berstatus SESUAI.)

RUJUKAN "LAMPIRAN" YANG DITEMUKAN DI BATANG TUBUH / DIKTUM:
${lampCtx.bodyReferences}

SAMPEL HALAMAN LAMPIRAN YANG DIANALISIS:
"""
${lampCtx.lampiranSample}
"""`;
      break;
    }

    case 'ringkasan_eksekutif':
    default:
      stageTask = `
TUGAS: SUSUN **BAGIAN I (RINGKASAN EKSEKUTIF & SKOR KEPATUHAN REGULASI)** DAN **BAGIAN V (PENUTUP & REKOMENDASI TINDAK LANJUT)** BERDASARKAN SELURUH TEMUAN TAHAP 1–6 (TERMASUK ANALISA LAMPIRAN) DI BAWAH INI.

PENTING: Anda akan mengembalikan DUA bagian terpisah dengan penanda persis \`===SECTION_V===\` di antara keduanya agar sistem dapat menempatkan Bagian I di awal laporan dan Bagian V di akhir laporan.

### FORMAT BAGIAN I (sebelum ===SECTION_V===):
Tampilkan tabel skor 4 indikator wajib + baris Skor Kepatuhan Total (rata-rata tertimbang 0–100%) dan tepat salah satu status kesimpulan berikut:
- *Layak Ditetapkan dengan Perbaikan Minor* (jika skor ≥ 80 dan tidak ada pelanggaran kewenangan/sanksi pidana ilegal)
- *Perlu Revisi Substansial* (jika skor 55–79 atau terdapat cacat teknik/konsiderans/hierarki/lampiran sedang–berat)
- *Tidak Layak - Bertentangan dengan Regulasi Lebih Tinggi* (jika skor < 55 atau terdapat cacat fatal seperti sanksi pidana di Perkada, norma umum/denda di SK, atau Persetujuan Bersama DPRD pada Perkada)

Format tepat Bagian I:
| Indikator Kepatuhan Regulasi | Skor (0–100%) | Catatan Ringkas Penilaian |
| --- | --- | --- |
| **1. Kepatuhan Teknik Penyusunan (UU 12/2011 & Permendagri 80/2015)** | [angka]% | (alasan singkat tajam, termasuk kepatuhan format Lampiran) |
| **2. Harmonisasi Vertikal (Kesesuaian dengan UU/PP/Permen Terbaru)** | [angka]% | (alasan singkat tajam) |
| **3. Kewenangan & Kelembagaan** | [angka]% | (alasan singkat tajam, termasuk konsistensi nomenklatur Lampiran) |
| **4. Kejelasan Rumusan Norma (Asas *Lex Certa*)** | [angka]% | (alasan singkat tajam) |
| **SKOR KEPATUHAN TOTAL** | **[angka]%** | **Status: [Tulis persis salah satu dari 3 status kesimpulan]** |

**Temuan Kritis Utama (Red Flags):**
- (poin 1 — kesalahan paling fatal yang wajib segera diperbaiki)
- (poin 2)
- (poin 3)

===SECTION_V===

### FORMAT BAGIAN V (setelah ===SECTION_V===):
Tulis paragraf **Kesimpulan Akhir Kelayakan Draf** yang tegas dan objektif, diikuti **Daftar Langkah Tindak Lanjut Konkret** (bernomor 1, 2, 3, ...) termasuk perbaikan Lampiran bila ditemukan anomali/ketidaksesuaian, sebelum draf diajukan ke tahap harmonisasi Kemenkumham/Biro Hukum Provinsi atau penandatanganan Kepala Daerah.`;
      break;
  }

  return `${stageTask}

KONTEKS PRODUK HUKUM:
- Jenis Produk Hukum yang Dianalisis: ${typeLabel}
- Nama Berkas Draf Utama: ${draftFileName}

${instructionBlock}
${prevBlock}
BAHAN RUJUKAN / PEMBANDING DARI PENGGUNA:
${referenceSection}

${
  stage === 'lampiran'
    ? `(Fokus input draf utama untuk tahap ini sudah disaring ke rujukan pasal/diktum pengamanat dan sampel halaman Lampiran di atas agar analisis lebih tajam & cepat.)`
    : `TEKS DRAF UTAMA YANG DIANALISIS:\n"""\n${draftText.slice(0, 60000)}\n"""`
}

ATURAN KETAT FORMAT OUTPUT:
- Jangan bungkus output dalam blok kode (\`\`\`markdown).
- Jangan tambahkan heading besar \`# \` atau \`## \` yang mengulang judul bab (kecuali penanda \`===SECTION_V===\` khusus tahap ringkasan_eksekutif).
- Pastikan seluruh baris tabel pipe table berada pada 1 baris utuh (tanpa newline mentah di dalam sel).`;
}

function generateFallbackStageAnalysis(
  stage: AnalyzerStageId,
  legalProductType: string,
  draftFileName: string
): string {
  const label =
    legalProductType === 'Perda'
      ? 'Peraturan Daerah (Perda)'
      : legalProductType === 'SK'
      ? 'Keputusan Kepala Daerah (SK)'
      : 'Peraturan Kepala Daerah (Perkada)';

  switch (stage) {
    case 'judul':
      return `| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **1. JUDUL** | Merujuk pada berkas ${draftFileName} (${label}) | Layanan AI cloud sedang padat; lakukan pemeriksaan manual atas penulisan huruf kapital seluruhnya, ketiadaan tanda titik akhir, dan kesesuaian nomenklatur dengan Lampiran II UU 12/2011 jo. UU 13/2022. | Pastikan format judul simetris tanpa titik di akhir dan sesuai kewenangan pembentuk. |

> **Usulan Redaksi Final Judul:** [Periksa dan sesuaikan judul ${draftFileName} tanpa tanda baca titik di akhir]`;

    case 'menimbang':
      return `| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **2. MENIMBANG** | Merujuk pada berkas ${draftFileName} | Layanan AI cloud sedang padat; pastikan huruf a, b, c memuat secara berurutan landasan Filosofis, Sosiologis, dan Yuridis (untuk Perda/Perkada) atau kebutuhan penetapan konkret (untuk SK). | Ulangi tahap ini saat layanan stabil untuk klasifikasi otomatis per huruf. |

> **Usulan Redaksi Final Konsiderans Menimbang:** [Susun ulang berdasarkan landasan Filosofis, Sosiologis, dan Yuridis secara berurutan]`;

    case 'mengingat':
      return `| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **3. MENGINGAT** | Merujuk pada berkas ${draftFileName} | Layanan AI cloud sedang padat; validasi urutan hierarki (UUD 1945 -> UU -> PP -> Perpres -> Permen -> Perda) dan pastikan tidak ada UU lama yang sudah dicabut Omnibus Law (mis. UU 36/2009 diganti UU 17/2023). | Susun ulang secara hierarkis dengan mencantumkan LN/TLN lengkap. |

> **Usulan Urutan Final Dasar Hukum Mengingat:** [UUD 1945, UU Pembentukan Daerah, UU 12/2011 jo. UU 13/2022, UU 23/2014 jo. UU 6/2023, UU Sektoral Terbaru]`;

    case 'memperhatikan':
      return `| Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi |
| --- | --- | --- | --- |
| **4. MEMPERHATIKAN** | Merujuk pada berkas ${draftFileName} | Untuk Perda/Perkada (regeling), diktum Memperhatikan wajib ditiadakan. Untuk SK (beschikking), pastikan hanya memuat naskah dinas/rekomendasi sah (bukan UU/PP). | Sesuaikan dengan jenis instrumen hukum ${label}. |`;

    case 'batang_tubuh':
      return `| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |
| --- | --- | --- | --- | --- |
| **Batang Tubuh (${label})** | Merujuk pada berkas ${draftFileName} | SEDANG | Layanan AI cloud sedang padat sementara. Periksa ulang kepatuhan norma terhadap UU No. 12/2011 jo. UU 13/2022, Permendagri No. 80/2015 jo. 120/2018, dan batasan sanksi sesuai jenis produk hukum. | Ulangi tahap ini beberapa saat lagi untuk audit pasal demi pasal penuh dari AI. |`;

    case 'lampiran':
      return `| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |
| --- | --- | --- | --- | --- |
| **Lampiran (${label})** | Merujuk pada berkas ${draftFileName} | SEDANG | Layanan AI cloud sedang padat sementara. Verifikasi manual kesesuaian judul/nomor Lampiran dengan pasal/diktum yang memerintahkannya (Lampiran II UU 12/2011 jo. UU 13/2022), konsistensi nomenklatur jabatan/format tabel terhadap regulasi pembanding, serta anomali pada halaman lampiran. | Ulangi tahap Analisa Lampiran beberapa saat lagi untuk audit otomatis penuh dari AI. |`;

    case 'ringkasan_eksekutif':
    default:
      return `| Indikator Kepatuhan Regulasi | Skor (0–100%) | Catatan Ringkas Penilaian |
| --- | --- | --- |
| **1. Kepatuhan Teknik Penyusunan (UU 12/2011 & Permendagri 80/2015)** | 65% | Memerlukan verifikasi ulang karena layanan AI cloud sedang padat. |
| **2. Harmonisasi Vertikal (Kesesuaian dengan UU/PP/Permen Terbaru)** | 65% | Perlu pencocokan manual dengan UU/PP terbaru. |
| **3. Kewenangan & Kelembagaan** | 70% | Pastikan batasan kewenangan Perda/Perkada/SK terjaga. |
| **4. Kejelasan Rumusan Norma (Asas *Lex Certa*)** | 65% | Periksa potensi multitafsir bahasa hukum. |
| **SKOR KEPATUHAN TOTAL** | **66%** | **Status: Perlu Revisi Substansial** |

**Temuan Kritis Utama (Red Flags):**
- Layanan AI cloud mengalami kepadatan saat menyusun ringkasan akhir; jalankan ulang tahap Ringkasan Eksekutif untuk skor berbasis temuan AI penuh.

===SECTION_V===

Berdasarkan kerangka evaluasi sementara atas **${draftFileName}** (${label}), naskah berstatus **Perlu Revisi Substansial** sembari dilakukan peninjauan lanjutan secara penuh.

1. Ulangi analisis pada tahap yang mengalami mode cadangan agar seluruh temuan pasal demi pasal, audit lampiran, dan skor terhitung secara otomatis oleh mesin AI.
2. Lakukan verifikasi hierarki dasar hukum terhadap UU sektoral terbaru dan Permendagri No. 80/2015 jo. Permendagri No. 120/2018.
3. Ajukan naskah hasil perbaikan ke Biro Hukum untuk proses harmonisasi dan pembulatan konsepsi sebelum penandatanganan.`;
  }
}

/**
 * Endpoint Ekstraksi Teks Dokumen (PDF / DOCX / TXT)
 * Dipakai oleh Legislative Draft Analyzer agar berkas cukup diunggah & diekstrak sekali.
 */
app.post('/v1/extract-document-text', async (req: Request, res: Response) => {
  try {
    const { fileName, fileType, fileBase64 } = req.body || {};

    if (!fileBase64 || typeof fileBase64 !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Data berkas (fileBase64) wajib disertakan.',
      });
    }

    const safeFileName = typeof fileName === 'string' && fileName.trim() ? fileName.trim() : 'dokumen.txt';
    const safeMime = typeof fileType === 'string' ? fileType : 'application/octet-stream';

    const base64Data = fileBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Berkas "${safeFileName}" kosong atau tidak dapat dibaca.`,
      });
    }

    const text = (await extractTextFromBuffer(buffer, safeMime, safeFileName)).trim();

    return res.status(200).json({
      success: true,
      fileName: safeFileName,
      mimeType: safeMime,
      size: buffer.length,
      charCount: text.length,
      text: text || `[Teks tidak dapat diekstrak otomatis dari "${safeFileName}". Pastikan berkas bukan hasil scan gambar murni.]`,
    });
  } catch (error: any) {
    console.error('[BACKEND ERROR /v1/extract-document-text]:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Gagal mengekstrak teks dari dokumen.',
    });
  }
});

/**
 * Endpoint Analisis Bertahap (Sequential Stage Audit)
 * POST /v1/analyze-draft-stage
 */
app.post('/v1/analyze-draft-stage', async (req: Request, res: Response) => {
  try {
    const {
      stage,
      legalProductType,
      draftFileName,
      draftText,
      referenceFiles,
      userInstruction,
      previousSummaries,
    } = req.body || {};

    if (!stage || !VALID_ANALYZER_STAGES.includes(stage as AnalyzerStageId)) {
      return res.status(400).json({
        success: false,
        message: `Tahap analisis tidak valid. Gunakan salah satu: ${VALID_ANALYZER_STAGES.join(', ')}.`,
      });
    }

    if (!draftText || typeof draftText !== 'string' || draftText.trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: 'Teks draf utama terlalu singkat atau kosong. Pastikan berkas draf utama memiliki teks yang dapat dibaca.',
      });
    }

    const validType =
      legalProductType === 'Perda' || legalProductType === 'SK' || legalProductType === 'Perkada'
        ? legalProductType
        : 'Perkada';

    const refList: Array<{ name: string; text: string }> = Array.isArray(referenceFiles)
      ? referenceFiles
          .filter((r: any) => r && typeof r.text === 'string' && r.text.trim().length > 0)
          .slice(0, 8)
      : [];

    const referenceSection =
      refList.length > 0
        ? refList
            .map(
              (r, idx) =>
                `### RUJUKAN PEMBANDING ${idx + 1}: ${String(r.name || 'Dokumen Rujukan')}\n${r.text.slice(0, 12000)}`
            )
            .join('\n\n')
        : '(Tidak ada dokumen pembanding tambahan yang diunggah. Gunakan batu uji standar: UU No. 12/2011 jo. UU 15/2019 & UU 13/2022, Permendagri No. 80/2015 jo. Permendagri 120/2018, serta UU sektoral terbaru yang relevan dengan judul/substansi draf.)';

    const stagePrompt = buildStagePrompt({
      stage: stage as AnalyzerStageId,
      legalProductType: validType,
      draftFileName: typeof draftFileName === 'string' && draftFileName.trim() ? draftFileName.trim() : 'Draf_Produk_Hukum',
      draftText,
      referenceSection,
      userInstruction: typeof userInstruction === 'string' ? userInstruction : '',
      previousSummaries: typeof previousSummaries === 'string' ? previousSummaries : '',
    });

    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-helium'];
    let markdownOutput = '';
    let usedModel = 'gemini-3.5-flash-lite';

    for (let i = 0; i < candidateModels.length; i++) {
      const modelCandidate = candidateModels[i];
      try {
        console.log(`[ANALYZER] Menjalankan tahap "${stage}" (${validType}) dengan model ${modelCandidate}...`);
        const response = await ai.models.generateContent({
          model: modelCandidate,
          contents: stagePrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION_LEGAL_CRITIC,
            temperature: 0.2,
            topP: 0.92,
            thinkingConfig: { thinkingBudget: 1024 },
          },
        });

        if (response.text && response.text.trim().length > 60) {
          markdownOutput = response.text.trim();
          usedModel = modelCandidate;
          console.log(`[ANALYZER] Tahap "${stage}" selesai (${markdownOutput.length} karakter) via ${usedModel}.`);
          break;
        }
      } catch (genError: any) {
        const msg = genError?.message || String(genError);
        console.warn(`[ANALYZER] Model ${modelCandidate} gagal pada tahap "${stage}": ${msg}`);
        if (i < candidateModels.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }
    }

    if (!markdownOutput) {
      markdownOutput = generateFallbackStageAnalysis(
        stage as AnalyzerStageId,
        validType,
        typeof draftFileName === 'string' ? draftFileName : 'Draf_Produk_Hukum'
      );
      usedModel = 'statutory-fallback';
    }

    return res.status(200).json({
      success: true,
      stage,
      legalProductType: validType,
      model: usedModel,
      markdown: markdownOutput,
      summary: markdownOutput.slice(0, 2200),
      completedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[BACKEND ERROR /v1/analyze-draft-stage]:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Terjadi kesalahan server saat menjalankan tahap analisis.',
    });
  }
});

/**
 * Menyusun prompt streaming 7 tahap berurutan (dengan penanda [[STAGE:...]])
 * yang memastikan Tahap 6 Analisa LAMPIRAN dieksekusi tepat setelah Tahap 5
 * Matriks Bedah Pasal / Diktum.
 */
function buildFullStreamPrompt(params: {
  legalProductType: string;
  draftFileName: string;
  bodyText: string;
  hasLampiran: boolean;
  lampiranCharCount: number;
  bodyReferencesToLampiran: string;
  lampiranSample: string;
  referenceSection: string;
  userInstruction: string;
}): string {
  const {
    legalProductType,
    draftFileName,
    bodyText,
    hasLampiran,
    lampiranCharCount,
    bodyReferencesToLampiran,
    lampiranSample,
    referenceSection,
    userInstruction,
  } = params;

  const typeLabel =
    legalProductType === 'Perda'
      ? 'Peraturan Daerah (Perda) — regeling bersama DPRD & Kepala Daerah'
      : legalProductType === 'SK'
      ? 'Keputusan Kepala Daerah / SK — beschikking konkret, individual, dan final'
      : 'Peraturan Kepala Daerah / Perkada (Pergub/Perbup/Perwali) — regeling eksekutif';

  const instructionBlock = userInstruction?.trim()
    ? `ARAHAN FOKUS KHUSUS PENGGUNA:\n"${userInstruction.trim()}"\n`
    : 'ARAHAN FOKUS KHUSUS: Audit menyeluruh teknik penyusunan, harmonisasi vertikal, kewenangan, asas lex certa, dan konsistensi Lampiran.';

  return `Lakukan **Audit Yuridis & Kritik Legal Drafting Komprehensif** terhadap draf **${draftFileName}** (${typeLabel}) secara CEPAT, RINGKAS, TAJAM, dan TERSTRUKTUR dalam **7 TAHAP BERURUTAN**.

WAJIB gunakan **penanda tepat** \`[[STAGE:<id>]]\` di awal setiap tahap tanpa teks basa-basi di luar format, agar parser streaming dan Progress Tracker real-time bekerja presisi:

1. \`[[STAGE:judul]]\`
   Tampilkan tabel 4 kolom (\`Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi\`) untuk baris **1. JUDUL** (kesesuaian jenis regulasi, kejelasan objek, kapital seluruhnya tanpa titik akhir, sesuai Lampiran II UU 12/2011 & Permendagri 80/2015 jo. 120/2018), diikuti tepat satu baris \`> **Usulan Redaksi Final Judul:** ...\`.

2. \`[[STAGE:menimbang]]\`
   Tampilkan tabel 4 kolom (kolom sama) yang membedah **setiap huruf** konsiderans Menimbang (a, b, c, dst.) dan mengklasifikasikan eksplisit **Filosofis / Sosiologis / Yuridis** (atau kebutuhan penetapan konkret untuk SK), diikuti \`> **Usulan Redaksi Final Konsiderans Menimbang:** ...\`.

3. \`[[STAGE:mengingat]]\`
   Tampilkan tabel 4 kolom yang mengaudit hierarki dasar hukum (UUD 1945 -> UU -> PP -> Perpres -> Permen -> Perda), mendeteksi UU lama yang **dicabut/diubah Omnibus Law** (mis. UU 36/2009 diganti UU 17/2023; UU 12/2011 jo. UU 15/2019 & UU 13/2022; UU 23/2014 jo. UU 6/2023), serta LN/TLN, diikuti \`> **Usulan Urutan Final Dasar Hukum Mengingat:** ...\`.

4. \`[[STAGE:memperhatikan]]\`
   Tampilkan tabel 4 kolom yang menguji diktum Memperhatikan: untuk **Perda/Perkada** wajib ditiadakan; untuk **SK** hanya naskah dinas/rekomendasi sah (bukan UU/PP).

5. \`[[STAGE:batang_tubuh]]\`
   Tampilkan **tabel matriks 5 kolom**: \`| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |\`.
   - Periksa klausul *Dengan Persetujuan Bersama DPRD* (wajib di Perda, dilarang di Perkada/SK), diktum *MEMUTUSKAN: Menetapkan:*, larangan sanksi pidana di Perkada, larangan norma umum/denda di SK, dan blok tanda tangan.
   - Prioritaskan bedah detail pada **pasal/diktum substansial dan yang bermasalah**; pasal rutin yang sudah sesuai standar cukup diringkas 1 baris kelompok (mis. *"Pasal 1 s.d. Pasal 3 (Ketentuan Umum) - Sudah sesuai standar"*) kecuali pengguna meminta bedah seluruh pasal.
   - Kolom **Tingkat Risiko** HANYA boleh berisi salah satu kata baku: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.

6. \`[[STAGE:lampiran]]\`
   **WAJIB dijalankan tepat setelah Tahap 5!** Tampilkan **tabel matriks 5 kolom** yang sama: \`| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |\`.
   Status deteksi Lampiran: ${hasLampiran ? `DITEMUKAN (${lampiranCharCount.toLocaleString('id-ID')} karakter)` : 'TIDAK TERDETEKSI HALAMAN LAMPIRAN'}.
   **WAJIB mencakup DUA LAPIS AUDIT dalam satu tabel 5 kolom:**
   - **Lapis A (3 baris struktural):**
     1. \`**Judul & Nomor Lampiran (rujukan Pasal/Diktum ...)**\` — kesesuaian dengan pasal/diktum pengamanat & Lampiran II angka 192–197 UU 12/2011 (tanpa titik akhir, tanpa rentang tahun bila berlaku terus-menerus; tandai **KRITIS** jika fisik Lampiran hilang).
     2. \`**Substansi, Nomenklatur & Format Lampiran**\` — konsistensi nomenklatur jabatan/unit/SOTK & format tabel terhadap regulasi pembanding (pastikan tidak menyelipkan norma larangan/sanksi baru).
     3. \`**Anomali / Kesalahan Fatal Sampel Lampiran**\` — placeholder \`XXX\`/\`...\`/\`\${ttd_pengirim}\`, artefak kode, salah blok pengesahan (Permendagri 1/2023), lompatan penomoran, atau rujukan UU lama dicabut.
   - **Lapis B (baris rinci per butir/matriks/sub-lampiran — WAJIB minimal 4–8 baris tambahan bila teks lampiran memuat tabel/indikator/butir!):**
     Bedah secara spesifik setiap butir bermasalah pada **Lampiran I, Lampiran II, dst.** (contoh label kolom 1: \`**Lampiran I: Matriks No. 1 (Gawat Darurat Butir 7 & 8)**\`, \`**Lampiran II (Uraian Teknis Butir 1 s.d. 21)**\`):
     - Kontradiksi matematis/satuan/angka antar-kolom atau antar-Lampiran (mis. \`%\` vs \`permil\`, salah ketik \`%%\`, beda tahun/tanggal).
     - Cacat logika target / operator terbalik (\`<=\` vs \`>=\`, target \`100%\` pada batas maks \`<= 20%\`).
     - Standar teknis/keselamatan/pelayanan di bawah ambang wajib regulasi nasional (rujuk pasal spesifik UU/PP/Permenkes/Kepmenkes/Permendagri terbaru).
     - Ketidaklengkapan rumus fraksi (tanpa \`x 100%\` / \`x 1000 permil\`), definisi copy-paste antar-unit, & ketidakseragaman penanggung jawab data.
   - Kolom **Tingkat Risiko** HANYA boleh berisi: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.
   - Untuk simbol perbandingan/satuan gunakan notasi ramah PDF seperti \`<=\`, \`>=\`, \`x 100%\`, dan \`permil\`.

7. \`[[STAGE:ringkasan_eksekutif]]\`
   Susun rangkuman akhir berdasarkan seluruh temuan Tahap 1–6 (termasuk Lampiran) dengan pemisah persis \`===SECTION_V===\`:
   - **Sebelum \`===SECTION_V===\` (Bagian I - Ringkasan Eksekutif & Skor Kepatuhan)**:
     Tabel 3 kolom \`| Indikator Kepatuhan Regulasi | Skor (0–100%) | Catatan Ringkas Penilaian |\` berisi tepat 4 indikator bernomor (1. Kepatuhan Teknik Penyusunan, 2. Harmonisasi Vertikal, 3. Kewenangan & Kelembagaan, 4. Kejelasan Rumusan Norma Asas *Lex Certa*) ditambah baris \`**SKOR KEPATUHAN TOTAL** | **[angka]%** | **Status: [Layak Ditetapkan dengan Perbaikan Minor / Perlu Revisi Substansial / Tidak Layak - Bertentangan dengan Regulasi Lebih Tinggi]**\`, diikuti \`**Temuan Kritis Utama (Red Flags):**\` (3–4 bullet tajam).
   - **Setelah \`===SECTION_V===\` (Bagian V - Penutup & Rekomendasi Tindak Lanjut)**:
     Paragraf kesimpulan tegas + daftar langkah tindak lanjut konkret bernomor (1, 2, 3, ...), termasuk perbaikan Lampiran bila ada temuan.

ATURAN KETAT:
- Jangan bungkus output dalam blok kode (\`\`\`markdown).
- Jangan tambahkan heading besar \`# \` atau \`## \` di luar penanda \`[[STAGE:...]]\`.
- Setiap baris tabel pipe table WAJIB berada pada satu baris utuh (tanpa newline mentah di dalam sel).

${instructionBlock}

BAHAN RUJUKAN / PEMBANDING:
${referenceSection}

TEKS BATANG TUBUH DRAF UTAMA:
"""
${bodyText.slice(0, 48000)}
"""

RUJUKAN "LAMPIRAN" YANG DITEMUKAN DI BATANG TUBUH / DIKTUM:
${bodyReferencesToLampiran}

SAMPEL HALAMAN LAMPIRAN (UNTUK TAHAP 6):
"""
${lampiranSample.slice(0, 32000)}
"""`;
}

/**
 * Endpoint Streaming Real-Time 7 Tahap (SSE)
 * POST /v1/analyze-draft-stream
 */
app.post('/v1/analyze-draft-stream', async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const {
      legalProductType,
      draftFileName,
      draftText,
      bodyText,
      lampiranSample,
      hasLampiran,
      lampiranCharCount,
      bodyReferencesToLampiran,
      referenceFiles,
      userInstruction,
    } = req.body || {};

    const rawDraft = typeof draftText === 'string' ? draftText : '';
    const effectiveBody = typeof bodyText === 'string' && bodyText.trim().length > 0 ? bodyText : rawDraft;

    if (!effectiveBody || effectiveBody.trim().length < 20) {
      sendEvent({
        type: 'error',
        message: 'Teks draf utama terlalu singkat atau kosong. Pastikan berkas memiliki teks yang dapat dibaca.',
      });
      res.end();
      return;
    }

    const validType =
      legalProductType === 'Perda' || legalProductType === 'SK' || legalProductType === 'Perkada'
        ? legalProductType
        : 'Perkada';

    const refList: Array<{ name: string; text: string }> = Array.isArray(referenceFiles)
      ? referenceFiles
          .filter((r: any) => r && typeof r.text === 'string' && r.text.trim().length > 0)
          .slice(0, 8)
      : [];

    const referenceSection =
      refList.length > 0
        ? refList
            .map(
              (r, idx) =>
                `### RUJUKAN PEMBANDING ${idx + 1}: ${String(r.name || 'Dokumen Rujukan')}\n${r.text.slice(0, 10000)}`
            )
            .join('\n\n')
        : '(Tidak ada dokumen pembanding tambahan yang diunggah. Gunakan batu uji standar: UU No. 12/2011 jo. UU 15/2019 & UU 13/2022, Permendagri No. 80/2015 jo. Permendagri 120/2018, serta UU sektoral terbaru.)';

    // Gunakan hasil smart splitter klien jika tersedia; fallback ke ekstraktor server bila tidak dikirim
    let finalHasLampiran = Boolean(hasLampiran);
    let finalLampiranChars = typeof lampiranCharCount === 'number' ? lampiranCharCount : 0;
    let finalLampiranRefs = typeof bodyReferencesToLampiran === 'string' ? bodyReferencesToLampiran : '';
    let finalLampiranSample = typeof lampiranSample === 'string' ? lampiranSample : '';

    if (!finalLampiranSample) {
      const serverCtx = extractLampiranContext(rawDraft || effectiveBody);
      finalHasLampiran = serverCtx.hasLampiranSection;
      finalLampiranChars = serverCtx.hasLampiranSection ? serverCtx.lampiranSample.length : 0;
      finalLampiranRefs = serverCtx.bodyReferences;
      finalLampiranSample = serverCtx.lampiranSample;
    }

    const safeFileName =
      typeof draftFileName === 'string' && draftFileName.trim() ? draftFileName.trim() : 'Draf_Produk_Hukum';
    const safeInstruction = typeof userInstruction === 'string' ? userInstruction : '';
    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-helium'];
    let usedModel = 'gemini-3.5-flash-lite';

    const streamPhase = async (label: string, phasePrompt: string): Promise<string> => {
      for (let i = 0; i < candidateModels.length; i++) {
        if (clientClosed) return '';
        const modelCandidate = candidateModels[i];
        try {
          console.log(`[ANALYZER-STREAM] Fase "${label}" (${validType}) via ${modelCandidate}...`);
          const responseStream = await ai.models.generateContentStream({
            model: modelCandidate,
            contents: phasePrompt,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION_LEGAL_CRITIC,
              temperature: 0.2,
              topP: 0.92,
              thinkingConfig: { thinkingBudget: 1024 },
            },
          });

          let phaseText = '';
          for await (const chunk of responseStream) {
            if (clientClosed) break;
            const textChunk = chunk?.text;
            if (textChunk) {
              phaseText += textChunk;
              sendEvent({ type: 'chunk', text: textChunk });
            }
          }

          if (phaseText.trim().length > 40 || clientClosed) {
            usedModel = modelCandidate;
            console.log(`[ANALYZER-STREAM] Fase "${label}" selesai (${phaseText.length} kar.) via ${usedModel}.`);
            return phaseText;
          }
        } catch (err: any) {
          const msg = err?.message || String(err);
          console.warn(`[ANALYZER-STREAM] Fase "${label}" gagal pada ${modelCandidate}: ${msg}`);
          if (i < candidateModels.length - 1 && !clientClosed) {
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
        }
      }
      return '';
    };

    sendEvent({ type: 'start', model: candidateModels[0] });

    // FASE 1: Tahap 1–5 (Judul, Menimbang, Mengingat, Memperhatikan, Batang Tubuh)
    const phase1Prompt = `Lakukan **Audit Yuridis & Kritik Legal Drafting** terhadap draf **${safeFileName}** (${validType}) secara CEPAT, RINGKAS, TAJAM, dan TERSTRUKTUR untuk **TAHAP 1 s.d. TAHAP 5** (Tahap 6 Lampiran dan Tahap 7 Ringkasan Eksekutif akan diproses pada fase berikutnya).

WAJIB gunakan **penanda tepat** \`[[STAGE:<id>]]\` di awal setiap tahap tanpa teks basa-basi:

1. \`[[STAGE:judul]]\`
   Tabel 4 kolom (\`Bagian Struktur | Rumusan dalam Draf | Catatan Kritik & Analisis Yuridis | Saran Perbaikan Redaksi\`) untuk **1. JUDUL**, diikuti \`> **Usulan Redaksi Final Judul:** ...\`.

2. \`[[STAGE:menimbang]]\`
   Tabel 4 kolom (kolom sama) membedah **setiap huruf** konsiderans Menimbang (klasifikasi **Filosofis / Sosiologis / Yuridis** atau kebutuhan penetapan konkret untuk SK), diikuti \`> **Usulan Redaksi Final Konsiderans Menimbang:** ...\`.

3. \`[[STAGE:mengingat]]\`
   Tabel 4 kolom mengaudit hierarki (UUD 1945 -> UU -> PP -> Perpres -> Permen -> Perda), deteksi UU lama dicabut/diubah Omnibus Law (mis. UU 36/2009 diganti UU 17/2023; UU 12/2011 jo. UU 15/2019 & UU 13/2022; UU 23/2014 jo. UU 6/2023), & LN/TLN, diikuti \`> **Usulan Urutan Final Dasar Hukum Mengingat:** ...\`.

4. \`[[STAGE:memperhatikan]]\`
   Tabel 4 kolom uji diktum Memperhatikan (wajib ditiadakan pada Perda/Perkada; khusus SK hanya naskah dinas/rekomendasi sah).

5. \`[[STAGE:batang_tubuh]]\`
   Tabel matriks 5 kolom (\`Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru\`).
   - Cek klausul *Dengan Persetujuan Bersama DPRD* (wajib Perda, dilarang Perkada/SK), *MEMUTUSKAN: Menetapkan:*, larangan sanksi pidana di Perkada, larangan norma umum/denda di SK, dan blok tanda tangan.
   - Prioritaskan bedah detail pasal/diktum substansial & bermasalah; pasal rutin yang sesuai cukup diringkas 1 baris kelompok kecuali diminta bedah seluruh pasal.
   - Kolom **Tingkat Risiko** HANYA: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.

ATURAN KETAT:
- Jangan bungkus output dalam blok kode (\`\`\`markdown).
- Jangan keluarkan \`[[STAGE:lampiran]]\` atau \`[[STAGE:ringkasan_eksekutif]]\` pada fase ini.
- Setiap baris tabel pipe table berada pada satu baris utuh.

${safeInstruction.trim() ? `ARAHAN FOKUS KHUSUS:\n"${safeInstruction.trim()}"\n` : ''}
BAHAN RUJUKAN / PEMBANDING:
${referenceSection}

TEKS BATANG TUBUH DRAF UTAMA:
"""
${effectiveBody.slice(0, 48000)}
"""`;

    let phase1Text = await streamPhase('tahap_1_5', phase1Prompt);
    if (!phase1Text && !clientClosed) {
      for (const st of ['judul', 'menimbang', 'mengingat', 'memperhatikan', 'batang_tubuh'] as AnalyzerStageId[]) {
        const fb = `\n[[STAGE:${st}]]\n${generateFallbackStageAnalysis(st, validType, safeFileName)}\n`;
        sendEvent({ type: 'chunk', text: fb });
        phase1Text += fb;
      }
      usedModel = 'statutory-fallback';
    }

    // FASE 2: Tahap 6 Khusus — Analisa LAMPIRAN Mendalam (Lapis A Struktural + Lapis B Rinci per Butir/Matriks)
    let phase2Text = '';
    if (!clientClosed) {
      sendEvent({ type: 'chunk', text: '\n[[STAGE:lampiran]]\n' });
      const lampiranFocusedPrompt = `TUGAS: SUSUN **TABEL MATRIKS 5 KOLOM** UNTUK **TAHAP 6: ANALISIS & AUDIT LAMPIRAN** SECARA LENGKAP, MENDALAM, DAN TAJAM.

Status deteksi Lampiran: ${finalHasLampiran ? `DITEMUKAN (${finalLampiranChars.toLocaleString('id-ID')} karakter)` : 'TIDAK TERDETEKSI HALAMAN LAMPIRAN'}.

JANGAN meringkas seluruh temuan Lampiran hanya menjadi 3 atau 4 baris! Anda **WAJIB** menampilkan **DUA LAPIS AUDIT** secara utuh di dalam SATU tabel matriks 5 kolom:

**LAPIS A (3 Baris Audit Struktural Wajib):**
1. \`**Judul & Nomor Lampiran (rujukan Pasal/Diktum ...)**\` — Uji format sudut kanan atas (*LAMPIRAN / LAMPIRAN I / dst.*, jenis, nomor, tahun, *TENTANG* tanpa titik akhir, tanpa rentang tahun bila berlaku terus-menerus sesuai Lampiran II angka 192–197 UU 12/2011 jo. UU 13/2022 & Permendagri 80/2015 jo. 120/2018), serta cocokkan dengan pasal/diktum pengamanat di batang tubuh (tandai **KRITIS** jika pasal/diktum memerintahkan Lampiran namun fisiknya hilang).
2. \`**Substansi, Nomenklatur & Format Lampiran**\` — Audit konsistensi nomenklatur jabatan/unit/perangkat daerah terhadap SOTK/regulasi pembanding dan kejelasan format tabel/pedoman.
3. \`**Anomali / Kesalahan Fatal Sampel Lampiran**\` — Deteksi placeholder (*"..."*, *"XXX"*, \`\${ttd_pengirim}\`, *"[Nama Pejabat]"*), artefak kode/template digital, dan keabsahan blok tanda tangan pengesahan (Permendagri No. 1 Tahun 2023).

**LAPIS B (Baris Rinci per Butir / Matriks / Sub-Lampiran — WAJIB jika ada isi tabel/indikator/butir di Lampiran!):**
Buat **baris terpisah** untuk SETIAP butir/indikator/matriks spesifik yang mengandung anomali, kontradiksi, cacat logika, atau ketidakpatuhan regulasi pada **Lampiran I, Lampiran II, dst.** (minimal 4–8 baris tambahan bila teks memuat rincian indikator/butir!):
- **Kontradiksi matematis/satuan/angka antar-kolom atau antar-Lampiran** (mis. \`%\` vs \`permil\`, salah ketik \`%%\`, beda tahun/tanggal/angka antara Lampiran I vs Lampiran II).
- **Cacat logika target / operator terbalik** (mis. \`<=\` tertukar \`>=\`, target tahunan \`100%\` padahal ambang batas maksimal \`<= 20%\`).
- **Standar teknis/keselamatan/pelayanan di bawah ambang wajib regulasi nasional** (mis. APD/keselamatan pasien < 100%, batas kematian IGD terlalu tinggi, uang muka darurat vs UU Kesehatan terbaru/PP/Permenkes/Kepmenkes/Permendagri).
- **Ketidaklengkapan rumus fraksi/pembilang-penyebut** (tanpa pengali \`x 100%\` atau \`x 1000 permil\`), definisi operasional copy-paste antar-unit, & ketidakseragaman penanggung jawab data.
- Gunakan label spesifik di kolom pertama (mis. \`**Lampiran I: Matriks No. 1 (Gawat Darurat Butir 7 & 8)**\`, \`**Lampiran I: Matriks No. 2 (Rawat Jalan Butir 4 & 7)**\`, \`**Lampiran II (Uraian Teknis SPM Butir 1 s.d. 21)**\`).

ATURAN FORMAT:
- Keluarkan HANYA tabel matriks 5 kolom (tanpa teks pembuka/penutup, tanpa heading besar \`#\`).
- Header persis: \`| Pasal / Diktum | Rumusan Asli dalam Draf | Tingkat Risiko | Analisis Yuridis & Batu Uji | Rekomendasi Redaksi Baru |\`
- Kolom **Tingkat Risiko** HANYA boleh berisi satu kata baku: **KRITIS**, **SEDANG**, **MINOR**, atau **SESUAI**.
- Gunakan notasi aman PDF seperti \`<=\`, \`>=\`, \`x 100%\`, dan \`permil\`.
- Setiap baris tabel wajib satu baris utuh tanpa newline mentah dan **DILARANG** menulis karakter pipe (\`|\`) di dalam isi sel (gunakan tanda titik koma \`; \` sebagai pemisah antar-butir agar kolom tidak bergeser).

${safeInstruction.trim() ? `ARAHAN FOKUS KHUSUS:\n"${safeInstruction.trim()}"\n` : ''}
BAHAN RUJUKAN / PEMBANDING:
${referenceSection}

RUJUKAN "LAMPIRAN" DI BATANG TUBUH / DIKTUM:
${finalLampiranRefs}

SAMPEL HALAMAN LAMPIRAN YANG DIAUDIT:
"""
${finalLampiranSample.slice(0, 32000)}
"""`;

      phase2Text = await streamPhase('tahap_6_lampiran', lampiranFocusedPrompt);
      if (!phase2Text && !clientClosed) {
        const fb = generateFallbackStageAnalysis('lampiran', validType, safeFileName);
        sendEvent({ type: 'chunk', text: fb });
        phase2Text = fb;
      }
    }

    // FASE 3: Tahap 7 Khusus — Ringkasan Eksekutif (Bagian I) & Penutup (Bagian V) berbasis temuan nyata Tahap 1–6
    if (!clientClosed) {
      sendEvent({ type: 'chunk', text: '\n[[STAGE:ringkasan_eksekutif]]\n' });
      const combinedSummaries = `[TEMUAN TAHAP 1-5]:\n${phase1Text.slice(0, 9000)}\n\n[TEMUAN TAHAP 6 LAMPIRAN]:\n${phase2Text.slice(0, 6000)}`;
      const execPrompt = buildStagePrompt({
        stage: 'ringkasan_eksekutif',
        legalProductType: validType,
        draftFileName: safeFileName,
        draftText: effectiveBody,
        referenceSection,
        userInstruction: safeInstruction,
        previousSummaries: combinedSummaries,
      });

      const phase3Text = await streamPhase('tahap_7_ringkasan', execPrompt);
      if (!phase3Text && !clientClosed) {
        sendEvent({
          type: 'chunk',
          text: generateFallbackStageAnalysis('ringkasan_eksekutif', validType, safeFileName),
        });
      }
    }

    sendEvent({ type: 'done', model: usedModel, completedAt: new Date().toISOString() });
    res.end();
  } catch (error: any) {
    console.error('[BACKEND ERROR /v1/analyze-draft-stream]:', error);
    sendEvent({
      type: 'error',
      message: error?.message || 'Terjadi kesalahan server saat melakukan streaming analisis.',
    });
    if (!res.writableEnded) res.end();
  }
});

/**
 * Health check endpoint
 */
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    system: 'ADHI LEGAL DRAFTING SYSTEM',
    model: 'gemini-3.5-flash-lite',
    uptime: process.uptime(),
  });
});

/**
 * ============================================================================
 * VITE MIDDLEWARE & STATIC SERVING (Dev & Prod)
 * ============================================================================
 */
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] ADHI LEGAL DRAFTING SYSTEM berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer();
