import { PustakaRegulationItem } from '../types';
import { BIDANG_HUKUM_OPTIONS } from './bidangHukumOptions';

export const DEFAULT_PUSTAKA_REGULASI: PustakaRegulationItem[] = [
  {
    id: 'core-01-uud-1945',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[0],
    jenisNomorTahun: 'UUD NRI Tahun 1945 (Pasal 18, Pasal 18A, Pasal 18B)',
    judulLengkap:
      'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 (Bab VI Pemerintahan Daerah: Pasal 18, Pasal 18A, dan Pasal 18B)',
    status: 'Berlaku',
    catatanStatus: 'Konstitusi Negara Kesatuan Republik Indonesia (Perubahan Kedua Tahun 2000).',
    ringkasanMateri:
      'Landasan konstitusional pemerintahan daerah otonom, pembagian urusan pemerintahan, pengakuan kesatuan masyarakat hukum adat (Desa Adat/Subak), serta kewenangan pemerintah daerah menetapkan peraturan daerah dan peraturan lain untuk melaksanakan otonomi dan tugas pembantuan.',
    pasalKunci: [
      'Pasal 18 ayat (2) & (5): Pemerintah daerah mengatur dan mengurus sendiri urusan pemerintahan menurut asas otonomi dan tugas pembantuan serta menjalankan otonomi seluas-luasnya.',
      'Pasal 18 ayat (6): Pemerintah daerah berhak menetapkan peraturan daerah dan peraturan-peraturan lain untuk melaksanakan otonomi dan tugas pembantuan.',
      'Pasal 18A: Hubungan wewenang dan hubungan keuangan, pelayanan umum, serta pemanfaatan SDA antara Pemerintah Pusat dan daerah diatur dengan undang-undang.',
      'Pasal 18B ayat (2): Negara mengakui dan menghormati kesatuan-kesatuan masyarakat hukum adat beserta hak-hak tradisionalnya sepanjang masih hidup (Desa Adat/Subak).',
    ],
    sumberPortal: 'JDIH MKRI (jdih.mkri.id)',
    tautanResmi: 'https://jdih.mkri.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-02-uu-12-2011',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[0],
    jenisNomorTahun: 'UU No. 12 Tahun 2011 (jo. UU No. 15/2019 & UU No. 13/2022)',
    judulLengkap:
      'Undang-Undang Nomor 12 Tahun 2011 tentang Pembentukan Peraturan Perundang-undangan sebagaimana telah diubah terakhir dengan UU Nomor 13 Tahun 2022',
    status: 'Diubah Sebagian',
    catatanStatus:
      'Berlaku — telah diubah sebagian dengan UU No. 15 Tahun 2019 dan UU No. 13 Tahun 2022.',
    ringkasanMateri:
      'Pedoman induk asas, jenis, hierarki, materi muatan, perencanaan, penyusunan, teknik perancangan (Lampiran II), pembahasan, pengesahan/penetapan, pengundangan, serta partisipasi masyarakat dalam pembentukan peraturan perundang-undangan.',
    pasalKunci: [
      'Pasal 7 ayat (1): Jenis dan hierarki peraturan perundang-undangan mulai UUD 1945 hingga Perda Kabupaten/Kota.',
      'Pasal 14 & Pasal 15: Materi muatan Perda dan batas ketentuan pidana Perda (maksimal kurungan 6 bulan atau denda Rp50.000.000); Perkada dilarang memuat pidana.',
      'Pasal 96 (UU 13/2022): Partisipasi masyarakat yang bermakna (hak didengar, dipertimbangkan, dan mendapat penjelasan).',
      'Lampiran II angka 98–107 & 192–197: Kaidah definisi Pasal 1 Ketentuan Umum tanpa penomoran huruf/angka serta tata letak judul Lampiran.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-03-uu-23-2014',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[2],
    jenisNomorTahun: 'UU No. 23 Tahun 2014 (jo. UU No. 6 Tahun 2023)',
    judulLengkap:
      'Undang-Undang Nomor 23 Tahun 2014 tentang Pemerintahan Daerah sebagaimana telah diubah beberapa kali terakhir dengan UU Nomor 6 Tahun 2023 tentang Penetapan Perppu Cipta Kerja',
    status: 'Diubah Sebagian',
    catatanStatus:
      'Berlaku — diubah beberapa kali antara lain dengan UU No. 2/2015, UU No. 9/2015, UU No. 1/2022, dan UU No. 6/2023.',
    ringkasanMateri:
      'Pembagian urusan pemerintahan konkuren (wajib pelayanan dasar, wajib non-pelayanan dasar, dan pilihan), kewenangan kepala daerah dan DPRD, pembentukan Perda/Perkada, kelembagaan perangkat daerah, serta pembinaan dan pengawasan penyelenggaraan pemerintahan daerah.',
    pasalKunci: [
      'Pasal 11–12: Klasifikasi urusan pemerintahan konkuren wajib pelayanan dasar (termasuk kesehatan), wajib non-pelayanan dasar, dan pilihan.',
      'Pasal 65–67: Tugas, wewenang, kewajiban, dan larangan Kepala Daerah serta Wakil Kepala Daerah.',
      'Pasal 236–252: Kewenangan pembentukan Perda dengan persetujuan bersama DPRD, Perkada sebagai pelaksanaan Perda/atribusi, serta evaluasi/fasilitasi.',
      'Pasal 279–330: Tata kelola keuangan daerah, BUMD, dan kerja sama daerah dengan pihak ketiga.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-04-uu-30-2014',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[1],
    jenisNomorTahun: 'UU No. 30 Tahun 2014 (jo. UU No. 6 Tahun 2023)',
    judulLengkap:
      'Undang-Undang Nomor 30 Tahun 2014 tentang Administrasi Pemerintahan sebagaimana telah diubah dengan UU Nomor 6 Tahun 2023',
    status: 'Diubah Sebagian',
    catatanStatus:
      'Berlaku — beberapa ketentuan perizinan elektronik dan fiktif positif disesuaikan dalam UU No. 6 Tahun 2023.',
    ringkasanMateri:
      'Sumber dan batas kewenangan pejabat pemerintahan (atribusi, delegasi, mandat), diskresi, syarat sahnya Keputusan Tata Usaha Negara (KTUN/SK), konflik kepentingan, serta penyelesaian upaya administratif.',
    pasalKunci: [
      'Pasal 10: Asas-Asas Umum Pemerintahan yang Baik (AUPB) meliputi kepastian hukum, kemanfaatan, ketidakberpihakan, kecermatan, tidak menyalahgunakan kewenangan, keterbukaan, kepentingan umum, dan pelayanan baik.',
      'Pasal 11–14: Pengaturan sumber perolehan kewenangan pejabat melalui Atribusi, Delegasi, dan Mandat.',
      'Pasal 17–19: Larangan penyalahgunaan wewenang (melampaui, mencampuradukkan, dan bertindak sewenang-wenang) serta akibat batal demi hukum/dapat dibatalkan.',
      'Pasal 22–32 & Pasal 52: Syarat penggunaan Diskresi dan syarat sahnya Keputusan Administrasi Pemerintahan (SK).',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-05-uu-1-2022',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[10],
    jenisNomorTahun: 'UU No. 1 Tahun 2022 (UU HKPD)',
    judulLengkap:
      'Undang-Undang Nomor 1 Tahun 2022 tentang Hubungan Keuangan antara Pemerintah Pusat dan Pemerintahan Daerah',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — mencabut UU No. 33 Tahun 2004 dan UU No. 28 Tahun 2009.',
    ringkasanMateri:
      'Restrukturisasi jenis pajak daerah dan retribusi daerah (wajib diatur dalam 1 Perda PDRD), mekanisme opsen pajak, pengelolaan transfer ke daerah, belanja daerah, dan pembiayaan daerah.',
    pasalKunci: [
      'Pasal 4 & Pasal 87–94: Simplifikasi Pajak Daerah dan Retribusi Daerah (termasuk Retribusi Jasa Umum Pelayanan Kesehatan pada BLUD) yang wajib diatur dalam 1 (satu) Perda.',
      'Pasal 81–84: Skema Opsen Pajak Kendaraan Bermotor (PKB), BBNKB, dan Pajak MBLB antara Provinsi dan Kabupaten/Kota.',
      'Pasal 146–148: Batas belanja pegawai paling tinggi 30% dan alokasi belanja infrastruktur pelayanan publik minimal 40% di luar masa transisi.',
      'Pasal 187: Pencabutan UU No. 33 Tahun 2004 dan UU No. 28 Tahun 2009 tentang PDRD.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id/Details/195696/uu-no-1-tahun-2022',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-06-uu-15-2023',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[2],
    jenisNomorTahun: 'UU No. 15 Tahun 2023',
    judulLengkap: 'Undang-Undang Nomor 15 Tahun 2023 tentang Provinsi Bali',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — mencabut UU No. 64 Tahun 1958 sepanjang mengenai Provinsi Bali.',
    ringkasanMateri:
      'Landasan hukum kewilayahan Provinsi Bali (8 kabupaten dan 1 kota), pengakuan karakteristik filosofi Tri Hita Karana dan Sad Kerthi, perlindungan Desa Adat dan Subak melalui Perda Provinsi Bali, serta sumber pendanaan khusus daerah.',
    pasalKunci: [
      'Pasal 3–4: Penegasan batas wilayah Provinsi Bali beserta cakupan 8 kabupaten (termasuk Kabupaten Badung) dan 1 kota.',
      'Pasal 5–7: Pengakuan karakter khas budaya Bali berbasis filosofi Tri Hita Karana serta kearifan lokal Sad Kerthi.',
      'Pasal 6: Pengaturan dan pelindungan Desa Adat dan Subak dengan Peraturan Daerah Provinsi Bali.',
      'Pasal 8: Penggalian sumber pendanaan daerah termasuk pungutan wisatawan asing untuk pelindungan budaya dan alam Bali.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id/Details/249375/uu-no-15-tahun-2023',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-07-uu-72-2024',
    category: 'UUD_UU_PERPPU',
    bidangHukum: BIDANG_HUKUM_OPTIONS[2],
    jenisNomorTahun: 'UU No. 72 Tahun 2024',
    judulLengkap:
      'Undang-Undang Nomor 72 Tahun 2024 tentang Kabupaten Badung di Provinsi Bali',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — menggantikan ketentuan mengenai Kabupaten Badung dalam UU No. 69 Tahun 1958.',
    ringkasanMateri:
      'Penetapan cakupan wilayah 6 kecamatan di Kabupaten Badung (Kuta, Mengwi, Abiansemal, Petang, Kuta Selatan, Kuta Utara), kedudukan ibu kota Kabupaten Badung di Mangupura (Kecamatan Mengwi), serta karakteristik daerah.',
    pasalKunci: [
      'Pasal 3: Cakupan wilayah Kabupaten Badung terdiri atas 6 kecamatan (Kuta, Mengwi, Abiansemal, Petang, Kuta Selatan, dan Kuta Utara).',
      'Pasal 4: Ibu kota Kabupaten Badung berkedudukan di Mangupura yang berada di wilayah Kecamatan Mengwi.',
      'Pasal 5: Pengakuan karakteristik Kabupaten Badung pada sektor pariwisata berkelanjutan, pertanian, kebudayaan, dan kearifan lokal Tri Hita Karana.',
      'Pasal 7–8: Penggantian ketentuan Kabupaten Badung dalam UU No. 69 Tahun 1958 untuk konsiderans Mengingat seluruh Perda/Perbup Badung.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id/Details/307197/uu-no-72-tahun-2024',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-08-pp-18-2016',
    category: 'PP_PERPRES',
    bidangHukum: BIDANG_HUKUM_OPTIONS[2],
    jenisNomorTahun: 'PP No. 18 Tahun 2016 (jo. PP No. 72 Tahun 2019)',
    judulLengkap:
      'Peraturan Pemerintah Nomor 18 Tahun 2016 tentang Perangkat Daerah sebagaimana telah diubah dengan PP Nomor 72 Tahun 2019',
    status: 'Diubah Sebagian',
    catatanStatus:
      'Berlaku — diubah sebagian oleh PP No. 72 Tahun 2019 (termasuk penataan kedudukan RSUD sebagai UOBK dan Inspektorat).',
    ringkasanMateri:
      'Kriteria tipologi, pembentukan, susunan organisasi, tugas dan fungsi Sekretariat Daerah, Sekretariat DPRD, Inspektorat, Dinas Daerah, Badan Daerah, Kecamatan, serta Unit Pelaksana Teknis Daerah (UPTD) dan Unit Organisasi Bersifat Khusus (UOBK).',
    pasalKunci: [
      'Pasal 5–24 & Pasal 31–44: Pembentukan dan tipologi (Tipe A, B, C) Sekretariat Daerah, Dinas Daerah, dan Badan Daerah Kabupaten/Kota.',
      'Pasal 19 & Pasal 41 (jo. PP 72/2019): Kedudukan UPTD dan Rumah Sakit Umum Daerah (RSUD) sebagai Unit Organisasi Bersifat Khusus (UOBK) yang bersifat otonom dalam pengelolaan layanan.',
      'Pasal 10–13 (PP 72/2019): Penguatan independensi Inspektorat Daerah dalam pengawasan penyelenggaraan pemerintahan daerah.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-09-pp-2-2018',
    category: 'PP_PERPRES',
    bidangHukum: BIDANG_HUKUM_OPTIONS[1],
    jenisNomorTahun: 'PP No. 2 Tahun 2018',
    judulLengkap: 'Peraturan Pemerintah Nomor 2 Tahun 2018 tentang Standar Pelayanan Minimal',
    status: 'Berlaku',
    catatanStatus: 'Berlaku sebagai peraturan pelaksanaan Pasal 18 ayat (3) UU No. 23 Tahun 2014.',
    ringkasanMateri:
      'Jenis pelayanan dasar yang menjadi urusan wajib pemerintahan daerah (pendidikan, kesehatan, pekerjaan umum, perumahan rakyat, trantibumlinmas, sosial), mutu pelayanan dasar, serta tahapan penerapan SPM di daerah.',
    pasalKunci: [
      'Pasal 3–4: Enam bidang urusan wajib pelayanan dasar meliputi pendidikan, kesehatan, pekerjaan umum dan penataan ruang, perumahan rakyat, ketenteraman/ketertiban umum/linmas, dan sosial.',
      'Pasal 6: Jenis pelayanan dasar bidang kesehatan di tingkat Daerah Kabupaten/Kota (pelayanan kesehatan ibu hamil, bersalin, bayi baru lahir, balita, usia produktif, lansia, hipertensi, DM, ODGJ, TB, HIV).',
      'Pasal 9–14: Tahapan penerapan SPM meliputi pengumpulan data, penghitungan kebutuhan pemenuhan, penyusunan rencana pemenuhan, dan pelaksanaan pemenuhan mutu pelayanan dasar.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-10-pp-12-2019',
    category: 'PP_PERPRES',
    bidangHukum: BIDANG_HUKUM_OPTIONS[9],
    jenisNomorTahun: 'PP No. 12 Tahun 2019',
    judulLengkap:
      'Peraturan Pemerintah Nomor 12 Tahun 2019 tentang Pengelolaan Keuangan Daerah',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — menggantikan PP No. 58 Tahun 2005 tentang Pengelolaan Keuangan Daerah.',
    ringkasanMateri:
      'Kekuasaan pengelolaan keuangan daerah (Pemegang Kekuasaan Pengelolaan Keuangan Daerah pada Kepala Daerah, Koordinator pada Sekda, PPKD, PA/KPA), penyusunan APBD, pelaksanaan, penatausahaan, hingga pertanggungjawaban keuangan daerah.',
    pasalKunci: [
      'Pasal 4–12: Struktur pengelola keuangan daerah (Kepala Daerah selaku PKPKD, Sekda selaku Koordinator, Kepala BPKAD selaku PPKD/BUD, dan Kepala SKPD selaku Pengguna Anggaran).',
      'Pasal 49–88: Mekanisme klasifikasi belanja daerah (Operasi, Modal, Tidak Terduga, Transfer) serta pemberian hibah dan bantuan sosial.',
      'Pasal 121–150: Penatausahaan, akuntansi pemerintahan daerah, dan pertanggungjawaban pelaksanaan APBD.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-11-permendagri-80-2015',
    category: 'PERMEN_LEMBAGA',
    bidangHukum: BIDANG_HUKUM_OPTIONS[2],
    jenisNomorTahun: 'Permendagri No. 80 Tahun 2015 (jo. Permendagri No. 120 Tahun 2018)',
    judulLengkap:
      'Peraturan Menteri Dalam Negeri Nomor 80 Tahun 2015 tentang Pembentukan Produk Hukum Daerah sebagaimana telah diubah dengan Permendagri Nomor 120 Tahun 2018',
    status: 'Diubah Sebagian',
    catatanStatus:
      'Berlaku — diubah sebagian oleh Permendagri No. 120 Tahun 2018 tentang Perubahan atas Permendagri No. 80 Tahun 2015.',
    ringkasanMateri:
      'Tata cara penyusunan, pembahasan, fasilitasi, evaluasi, nomor register, pengundangan, autentikasi, dan penyebarluasan produk hukum daerah berbentuk pengaturan (Perda, Perkada, PB KDH) maupun penetapan (Keputusan Kepala Daerah).',
    pasalKunci: [
      'Pasal 2–3: Pengelompokan Produk Hukum Daerah berbentuk pengaturan (Perda, Perkada, Peraturan Bersama KDH) dan penetapan (Keputusan Kepala Daerah).',
      'Pasal 55–87 (jo. Permendagri 120/2018): Pengharmonisasian rancangan produk hukum oleh Bagian Hukum Setda Kabupaten/Kota serta mekanisme fasilitasi Gubernur dan pemberian nomor register.',
      'Pasal 99–105: Pengundangan dalam Lembaran Daerah/Berita Daerah oleh Sekretaris Daerah serta autentikasi oleh Kepala Bagian Hukum Setda.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-12-permendagri-77-2020',
    category: 'PERMEN_LEMBAGA',
    bidangHukum: BIDANG_HUKUM_OPTIONS[9],
    jenisNomorTahun: 'Permendagri No. 77 Tahun 2020',
    judulLengkap:
      'Peraturan Menteri Dalam Negeri Nomor 77 Tahun 2020 tentang Pedoman Teknis Pengelolaan Keuangan Daerah',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — mencabut Permendagri No. 13 Tahun 2006 beserta perubahannya.',
    ringkasanMateri:
      'Penjabaran teknis pelaksanaan PP 12/2019 mencakup tata cara penganggaran, belanja hibah/bansos, pengelolaan keuangan Badan Layanan Umum Daerah (BLUD), penatausahaan kas, dan penyelesaian kerugian daerah.',
    pasalKunci: [
      'Lampiran Bab I–II: Pedoman teknis penetapan KUA-PPAS, RKA-SKPD, dan Raperda APBD.',
      'Lampiran Bab III: Kriteria dan pertanggungjawaban belanja hibah, bantuan sosial, dan belanja tidak terduga (BTT) untuk keadaan darurat/mendesak.',
      'Lampiran Bab IV–VI: Integrasi pendapatan/belanja BLUD dalam APBD, mekanisme UP/GU/TU/LS, serta tata cara penyelesaian tuntutan perbendaharaan dan ganti rugi daerah.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id/Details/162792/permendagri-no-77-tahun-2020',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-13-permendagri-79-2018',
    category: 'PERMEN_LEMBAGA',
    bidangHukum: BIDANG_HUKUM_OPTIONS[9],
    jenisNomorTahun: 'Permendagri No. 79 Tahun 2018',
    judulLengkap:
      'Peraturan Menteri Dalam Negeri Nomor 79 Tahun 2018 tentang Badan Layanan Umum Daerah',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — menggantikan Permendagri No. 61 Tahun 2007 tentang Pedoman Teknis Pengelolaan Keuangan BLUD.',
    ringkasanMateri:
      'Persyaratan substantif, teknis, dan administratif penerapan BLUD pada UPTD/RSUD/Puskesmas, tata kelola, fleksibilitas pengelolaan keuangan, tarif layanan, serta remunerasi BLUD.',
    pasalKunci: [
      'Pasal 29–39: Persyaratan substantif, teknis, dan administratif (termasuk Peraturan Kepala Daerah tentang Tata Kelola BLUD dan SPM) untuk penetapan status BLUD.',
      'Pasal 54–74: Fleksibilitas pengelolaan anggaran BLUD, pengadaan barang/jasa tersendiri yang diatur Perkada, kerja sama operasional (KSO), dan penggunaan langsung pendapatan layanan.',
      'Pasal 83–88: Pengaturan tarif layanan BLUD dengan Peraturan Kepala Daerah serta sistem remunerasi pejabat pengelola dan pegawai BLUD.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-14-permendagri-1-2023',
    category: 'PERMEN_LEMBAGA',
    bidangHukum: BIDANG_HUKUM_OPTIONS[1],
    jenisNomorTahun: 'Permendagri No. 1 Tahun 2023',
    judulLengkap:
      'Peraturan Menteri Dalam Negeri Nomor 1 Tahun 2023 tentang Tata Naskah Dinas di Lingkungan Pemerintah Daerah',
    status: 'Berlaku',
    catatanStatus: 'Berlaku — mencabut Permendagri Nomor 54 Tahun 2009.',
    ringkasanMateri:
      'Standar baku jenis, susunan, bentuk, kop, penomoran, penggunaan tinta/kertas, kewenangan penandatanganan (a.n., u.b., Plt., Plh.), serta tata naskah dinas elektronik (TTE) di lingkungan Pemerintah Daerah.',
    pasalKunci: [
      'Pasal 3–5: Pengelompokan naskah dinas arahan (Perda, Perkada, SK), naskah dinas korespondensi (Nota Dinas, Surat Dinas), dan naskah dinas khusus (Telaahan Staf).',
      'Pasal 21–24 & Lampiran: Sistematika baku Telaahan Staf (Identitas tanpa garis, I. Persoalan, II. Praanggapan, III. Fakta-fakta yang Mempengaruhi, IV. Analisis, V. Kesimpulan, VI. Saran).',
      'Pasal 37–52: Ketentuan pelimpahan kewenangan penandatanganan (a.n., u.b., Plt., Plh.), paraf koordinasi, serta penggunaan Tanda Tangan Elektronik (TTE).',
      'Pasal 77: Pencabutan resmi Permendagri No. 54 Tahun 2009.',
    ],
    sumberPortal: 'JDIH BPK (peraturan.bpk.go.id)',
    tautanResmi: 'https://peraturan.bpk.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'core-15-perbup-badung-71-2024',
    category: 'PERDA_PERKADA',
    bidangHukum: BIDANG_HUKUM_OPTIONS[1],
    jenisNomorTahun: 'Perbup Badung No. 71 Tahun 2024',
    judulLengkap:
      'Peraturan Bupati Badung Nomor 71 Tahun 2024 tentang Pedoman Tata Naskah Dinas',
    status: 'Berlaku',
    catatanStatus:
      'Berlaku di lingkungan Pemerintah Kabupaten Badung sebagai pelaksana Permendagri No. 1 Tahun 2023.',
    ringkasanMateri:
      'Pedoman operasional tata naskah dinas di lingkungan Pemerintah Kabupaten Badung sebagai pelaksanaan Permendagri No. 1 Tahun 2023, mengatur format baku Telaahan Staf, Nota Dinas, Surat Dinas, Keputusan Bupati, serta pelimpahan kewenangan penandatanganan naskah dinas.',
    pasalKunci: [
      'Format Kop & Kertas Dinas: Standar penulisan Pemerintah Kabupaten Badung, nama Perangkat Daerah, alamat Pusat Pemerintahan (Puspem) Mangupraja Mandala, dan margin 4-3-3-3 cm.',
      'Format Telaahan Staf & Nota Dinas: Penulisan identitas Kepada, Dari, Tanggal, Nomor, Sifat, Lampiran, dan Hal tanpa garis kotak tabel diikuti enam bagian wajib I–VI.',
      'Kewenangan Penandatanganan & Paraf Koordinasi: Tata cara paraf berjenjang Bagian Hukum Setda Kabupaten Badung untuk produk hukum dan naskah dinas strategis Bupati/Sekda.',
    ],
    sumberPortal: 'JDIH Kabupaten Badung (jdih.badungkab.go.id)',
    tautanResmi: 'https://jdih.badungkab.go.id',
    sourceType: 'curated-seed',
    lastVerifiedAt: '2026-12-24T00:00:00.000Z',
    createdAt: '2026-12-24T00:00:00.000Z',
  },
];
