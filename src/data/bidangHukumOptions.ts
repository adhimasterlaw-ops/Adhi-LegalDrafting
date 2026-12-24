export const BIDANG_HUKUM_OPTIONS: readonly string[] = [
  'Hukum Tata Negara & Konstitusi (Pemilu, lembaga negara, hak asasi manusia)',
  'Hukum Administrasi Negara (Pelayanan publik, tata naskah dinas, birokrasi, kearsipan)',
  'Pemerintahan Daerah & Otonomi (Perda, Perkada, pemerintahan desa, hubungan pusat-daerah)',
  'Kepegawaian & Aparatur Sipil Negara (ASN) (Manajemen PNS/PPPK, disiplin pegawai, tunjangan)',
  'Pertahanan, Keamanan & Ketertiban Umum (TNI, Polri, intelijen, penanggulangan bencana)',
  'Hukum Pidana (KUHP, tindak pidana umum)',
  'Tindak Pidana Khusus (Korupsi/Tipikor, narkotika, pencucian uang/TPPU, terorisme)',
  'Hukum Perdata (Orang, keluarga, waris, perikatan, perjanjian)',
  'Hukum Acara & Peradilan (Hukum acara pidana, perdata, PTUN, MK, arbitrase, advokat)',
  'Keuangan Negara & Perbendaharaan (APBN, APBD, pengelolaan aset negara/daerah)',
  'Perpajakan & Kepabeanan (Pajak pusat, pajak daerah, retribusi, bea cukai)',
  'Perbankan, Moneter & Jasa Keuangan (Bank sentral, perbankan, pasar modal, asuransi, fintech)',
  'Hukum Perusahaan & Investasi (Perseroan Terbatas, penanaman modal, BUMN/BUMD, koperasi, UMKM)',
  'Perdagangan, Perindustrian & Persaingan Usaha (Ekspor-impor, perlindungan konsumen, anti-monopoli)',
  'Kepailitan & Penundaan Kewajiban Pembayaran Utang (PKPU)',
  'Pengadaan Barang dan Jasa Pemerintah',
  'Hukum Agraria & Pertanahan (Hak atas tanah, pendaftaran tanah, pengadaan tanah)',
  'Tata Ruang & Bangunan Gedung (RTRW, perizinan bangunan, perumahan, kawasan permukiman)',
  'Lingkungan Hidup & Kehutanan (AMDAL, pengelolaan limbah, konservasi, kehutanan)',
  'Energi, Pertambangan & Sumber Daya Mineral (ESDM) (Migas, minerba, ketenagalistrikan, energi terbarukan)',
  'Kelautan, Perikanan & Pertanian (Perkebunan, peternakan, ketahanan pangan, irigasi)',
  'Perhubungan, Transportasi & Infrastruktur (Darat, laut, udara, perkeretaapian, jalan tol, konstruksi)',
  'Ketenagakerjaan & Hubungan Industrial (Upah, jaminan sosial tenaga kerja, penyelesaian perselisihan)',
  'Kesehatan & Kefarmasian (Tenaga medis, rumah sakit, BPJS Kesehatan, obat dan makanan)',
  'Pendidikan, Kebudayaan & Pariwisata (Sistem pendidikan nasional, cagar budaya, kepariwisataan)',
  'Teknologi Informasi, Telekomunikasi & Siber (ITE) (Transaksi elektronik, pelindungan data pribadi, penyiaran)',
  'Hak Kekayaan Intelektual (HKI) (Merek, paten, hak cipta, desain industri)',
  'Hukum Adat & Masyarakat Hukum Adat',
  'Hukum Islam & Peradilan Agama (Perkawinan, wakaf, zakat, ekonomi syariah)',
  'Hukum Internasional & Hubungan Luar Negeri (Perjanjian internasional, keimigrasian, kewarganegaraan)',
] as const;

export function getShortBidangLabel(bidangHukum: string): string {
  const idx = bidangHukum.indexOf(' (');
  return idx > 0 ? bidangHukum.slice(0, idx) : bidangHukum;
}
