/**
 * ============================================================================
 * DOCUMENT EXPORTER (PDF & DOCX GENERATOR)
 * ============================================================================
 * Mengonversi teks Markdown produk hukum menjadi dokumen fisik:
 * 1. File .pdf (Format Standar Naskah Perundang-undangan JDIH dengan kop & margin)
 * 2. File .docx (Format Dokumen Word Resmi JDIH yang dapat diedit langsung oleh Biro Hukum)
 *    Mendukung Heading 1-4, bullet list, ordered/legal list (Pasal, Ayat, Butir),
 *    tabel Markdown, format cetak tebal/miring inline, kop naskah resmi, dan penomoran halaman.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Header,
  Footer,
  PageNumber,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  PageOrientation,
  TableLayoutType,
  VerticalAlign,
  ImageRun,
} from 'docx';
import { saveAs } from 'file-saver';

async function loadLogoAsset(
  logoUrl?: string
): Promise<{ bytes: Uint8Array; dataUrl: string } | null> {
  if (!logoUrl) return null;
  try {
    const resp = await fetch(logoUrl);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const arrayBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca data logo.'));
      reader.readAsDataURL(blob);
    });

    return { bytes, dataUrl };
  } catch {
    return null;
  }
}

function detectExportRiskBadge(rawText: string): {
  label: string;
  docxFill: string;
  docxText: string;
  pdfFill: [number, number, number];
  pdfText: [number, number, number];
} | null {
  const cleaned = rawText
    .replace(/[\*\[\]\_\(\):]/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .trim()
    .toUpperCase();
  if (cleaned === 'KRITIS' || cleaned === 'KRITIS/MERAH') {
    return {
      label: 'KRITIS',
      docxFill: 'FEE2E2',
      docxText: '991B1B',
      pdfFill: [254, 226, 226],
      pdfText: [153, 27, 27],
    };
  }
  if (cleaned === 'SEDANG' || cleaned === 'SEDANG/KUNING') {
    return {
      label: 'SEDANG',
      docxFill: 'FEF3C7',
      docxText: '92400E',
      pdfFill: [254, 243, 199],
      pdfText: [146, 64, 14],
    };
  }
  if (cleaned === 'MINOR' || cleaned === 'MINOR/BIRU') {
    return {
      label: 'MINOR',
      docxFill: 'E0F2FE',
      docxText: '075985',
      pdfFill: [224, 242, 254],
      pdfText: [7, 89, 133],
    };
  }
  if (cleaned === 'SESUAI' || cleaned === 'SESUAI/HIJAU') {
    return {
      label: 'SESUAI',
      docxFill: 'D1FAE5',
      docxText: '065F46',
      pdfFill: [209, 250, 229],
      pdfText: [6, 95, 70],
    };
  }
  return null;
}

function getColumnWeightPercentages(colCount: number): number[] {
  if (colCount === 2) return [28, 72];
  if (colCount === 3) return [38, 14, 48];
  if (colCount === 4) return [16, 24, 32, 28];
  if (colCount === 5) return [11, 20, 10, 31, 28];
  const equal = Math.floor(100 / Math.max(colCount, 1));
  return Array.from({ length: colCount }, () => equal);
}

/**
 * Membersihkan simbol Markdown untuk teks murni (PDF)
 */
function stripMarkdownSymbols(text: string): string {
  return text
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/___(.*?)___/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`{1,3}(.*?)`{1,3}/g, '$1')
    .replace(/^#+\s*/, '')
    .trim();
}

/**
 * Menormalkan karakter Unicode non-WinAnsi (mis. <=, >=, permil, panah, zero-width)
 * agar font standar jsPDF (Helvetica/Times) tidak menampilkan simbol rusak ("d, "e)
 * atau meluap keluar garis batas kanan sel tabel.
 */
function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/\u2264/g, '<=') // ≤
    .replace(/\u2265/g, '>=') // ≥
    .replace(/\u2260/g, '!=') // ≠
    .replace(/\u2248/g, '~')  // ≈
    .replace(/\u2030/g, ' permil') // ‰
    .replace(/\u00D7/g, 'x')  // ×
    .replace(/\u00F7/g, '/')  // ÷
    .replace(/\u2212/g, '-')  // −
    .replace(/[\u2192\u27A1\u2794]/g, '->') // →
    .replace(/\u2190/g, '<-') // ←
    .replace(/[\u201C\u201D]/g, '"') // “ ”
    .replace(/[\u2018\u2019]/g, "'") // ‘ ’
    .replace(/\u2026/g, '...') // …
    .replace(/[\u2013\u2014]/g, '-') // – —
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2022]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/**
 * Mengurai string inline Markdown menjadi array TextRun docx
 * Mendukung kombinasi bold (** atau __), italic (* atau _), bold-italic, dan code
 */
function parseInlineMarkdown(
  text: string,
  defaultProps: {
    font?: string;
    size?: number;
    color?: string;
    bold?: boolean;
    italics?: boolean;
  } = {}
): TextRun[] {
  const font = defaultProps.font || 'Times New Roman';
  const size = defaultProps.size || 22; // 11pt = 22 half-points
  const color = defaultProps.color || '0F172A';

  const runs: TextRun[] = [];
  // Regex untuk mencocokkan ***bold italic***, **bold**, *italic*, __bold__, _italic_, `code`
  const regex =
    /(\*\*\*[\s\S]+?\*\*\*|\*\*[\s\S]+?\*\*|__[\s\S]+?__|(?<!\*)\*[^*]+?\*(?!\*)|(?<!_)_[^_]+?_(?!_)|\`[^\`]+?\`)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.substring(lastIndex, match.index);
      if (plain) {
        runs.push(
          new TextRun({
            text: plain,
            font,
            size,
            color,
            bold: defaultProps.bold || false,
            italics: defaultProps.italics || false,
          })
        );
      }
    }

    const matchedStr = match[0];
    if (matchedStr.startsWith('***') && matchedStr.endsWith('***')) {
      runs.push(
        new TextRun({
          text: matchedStr.slice(3, -3),
          font,
          size,
          color,
          bold: true,
          italics: true,
        })
      );
    } else if (
      (matchedStr.startsWith('**') && matchedStr.endsWith('**')) ||
      (matchedStr.startsWith('__') && matchedStr.endsWith('__'))
    ) {
      runs.push(
        new TextRun({
          text: matchedStr.slice(2, -2),
          font,
          size,
          color,
          bold: true,
          italics: defaultProps.italics || false,
        })
      );
    } else if (
      (matchedStr.startsWith('*') && matchedStr.endsWith('*')) ||
      (matchedStr.startsWith('_') && matchedStr.endsWith('_'))
    ) {
      runs.push(
        new TextRun({
          text: matchedStr.slice(1, -1),
          font,
          size,
          color,
          bold: defaultProps.bold || false,
          italics: true,
        })
      );
    } else if (matchedStr.startsWith('`') && matchedStr.endsWith('`')) {
      runs.push(
        new TextRun({
          text: matchedStr.slice(1, -1),
          font: 'Courier New',
          size: Math.max(size - 2, 18),
          color: '1E293B',
        })
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    const trailing = text.substring(lastIndex);
    if (trailing) {
      runs.push(
        new TextRun({
          text: trailing,
          font,
          size,
          color,
          bold: defaultProps.bold || false,
          italics: defaultProps.italics || false,
        })
      );
    }
  }

  // Jika tidak ada run sama sekali (string kosong), return fallback
  if (runs.length === 0) {
    runs.push(new TextRun({ text: '', font, size, color }));
  }

  return runs;
}

/**
 * Pemicu unduhan berkas biner di browser
 */
async function triggerBrowserDownload(blob: Blob, filename: string): Promise<void> {
  try {
    saveAs(blob, filename);
  } catch {
    // Fallback aman untuk lingkungan sandbox iframe
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 200);
  }
}

export interface DocxExportOptions {
  title?: string;
  documentCategory?: 'draft_regulasi' | 'naskah_akademik' | 'penjelasan_akademis' | 'bundle' | 'manual_integrasi' | 'audit_report' | string;
  filename?: string;
  institutionName?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  headerBasis?: string;
  runningHeader?: string;
  logoUrl?: string;
}

/**
 * Ekspor ke file fisik .docx (Microsoft Word) dengan styling hukum profesional
 */
export async function exportToDocx(
  markdownContent: string,
  filenameOrOptions?: string | DocxExportOptions
): Promise<void> {
  const options: DocxExportOptions =
    typeof filenameOrOptions === 'string'
      ? { filename: filenameOrOptions }
      : filenameOrOptions || {};

  const baseFilename = options.filename || 'Draft_Regulasi_Kesehatan_Daerah.docx';
  const targetFilename = baseFilename.endsWith('.docx') ? baseFilename : `${baseFilename}.docx`;

  const lines = markdownContent.split('\n');
  const docElements: (Paragraph | Table)[] = [];

  // 1. KOP NASKAH RESMI JDIH / KAJIAN HUKUM
  const kopTitle = options.headerTitle || 'JARINGAN DOKUMENTASI DAN INFORMASI HUKUM (JDIH)';
  const kopSubtitle =
    options.headerSubtitle || 'PERANCANGAN PERATURAN PERUNDANG-UNDANGAN SEKTOR KESEHATAN DAERAH';
  const kopBasis =
    options.headerBasis || 'Harmonisasi Yuridis: UU No. 17 Tahun 2023 tentang Kesehatan & PP No. 28 Tahun 2024';

  const logoAsset = await loadLogoAsset(options.logoUrl);

  if (logoAsset) {
    // 3 cm = 30 mm = (3 / 2.54) * 96 ≈ 113 px pada Word 96 DPI
    const logoSizePx = 113;
    docElements.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 100 },
        children: [
          new ImageRun({
            type: 'png',
            data: logoAsset.bytes,
            transformation: {
              width: logoSizePx,
              height: logoSizePx,
            },
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: 'ADHI LEGAL DRAFTING SYSTEM',
            bold: true,
            size: 18,
            font: 'Calibri',
            color: '047857',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 45 },
        children: [
          new TextRun({
            text: kopTitle,
            bold: true,
            size: 28,
            font: 'Times New Roman',
            color: '0F172A',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: kopSubtitle,
            bold: true,
            size: 19,
            font: 'Times New Roman',
            color: '334155',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: kopBasis,
            italics: true,
            size: 17,
            font: 'Times New Roman',
            color: '64748B',
          }),
        ],
      }),
      // Garis Ganda Resmi Kop Dokumen
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 220 },
        border: {
          bottom: {
            style: BorderStyle.DOUBLE,
            size: 12,
            color: '0F172A',
          },
        },
        children: [new TextRun({ text: '' })],
      })
    );
  } else {
    docElements.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: kopTitle,
            bold: true,
            size: 26, // 13pt
            font: 'Times New Roman',
            color: '0F172A',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: kopSubtitle,
            bold: true,
            size: 20, // 10pt
            font: 'Times New Roman',
            color: '334155',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: kopBasis,
            italics: true,
            size: 18, // 9pt
            font: 'Times New Roman',
            color: '64748B',
          }),
        ],
      }),
      // Garis Batas Kop Dokumen
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 12, // 1.5pt
            color: '1E293B',
          },
        },
        children: [new TextRun({ text: '' })],
      })
    );
  }

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Baris kosong
    if (!trimmed) {
      docElements.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      i++;
      continue;
    }

    // A. DETEKSI TABEL MARKDOWN (| col1 | col2 |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      // Parsing baris tabel dengan lebar kolom proporsional, repeating header, & badge risiko warna
      const validRows = tableLines.filter((l) => !/^[\|\s\-:]+$/.test(l));
      if (validRows.length > 0) {
        const isAuditReport = options.documentCategory === 'audit_report';
        const firstCells = validRows[0].split('|').slice(1, -1);
        const colCount = firstCells.length || 1;
        const pctWeights = getColumnWeightPercentages(colCount);
        // A4 Landscape usable width ~ 15100 twips; Portrait usable width ~ 9070 twips
        const totalTableTwips = isAuditReport ? 15100 : 9070;
        const colWidthsTwips = pctWeights.map((p) => Math.round((totalTableTwips * p) / 100));

        const docxRows: TableRow[] = validRows.map((rowText, rowIndex) => {
          const cells = rowText
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim());
          const isHeader = rowIndex === 0;
          const isTotalRow =
            isAuditReport && !isHeader && /SKOR\s+KEPATUHAN\s+TOTAL/i.test(cells[0] || '');

          return new TableRow({
            tableHeader: isHeader,
            cantSplit: true,
            children: cells.map((cellText, colIdx) => {
              const riskBadge = !isHeader && isAuditReport ? detectExportRiskBadge(cellText) : null;
              const cleanCell = cellText.replace(/<br\s*\/?>/gi, ' ');
              const fillColor = isHeader
                ? isAuditReport
                  ? '0F172A'
                  : 'F1F5F9'
                : riskBadge
                ? riskBadge.docxFill
                : isTotalRow
                ? 'ECFDF5'
                : rowIndex % 2 === 0
                ? 'F8FAFC'
                : 'FFFFFF';
              const textColor = isHeader
                ? isAuditReport
                  ? 'FFFFFF'
                  : '0F172A'
                : riskBadge
                ? riskBadge.docxText
                : isTotalRow
                ? '065F46'
                : '0F172A';

              return new TableCell({
                width: { size: colWidthsTwips[colIdx] || Math.floor(totalTableTwips / colCount), type: WidthType.DXA },
                verticalAlign: isHeader || riskBadge ? VerticalAlign.CENTER : VerticalAlign.TOP,
                shading: { fill: fillColor },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                  left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                  right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                },
                margins: isAuditReport
                  ? { top: 60, bottom: 60, left: 85, right: 85 }
                  : { top: 90, bottom: 90, left: 110, right: 110 },
                children: [
                  new Paragraph({
                    alignment: isHeader || riskBadge ? AlignmentType.CENTER : AlignmentType.LEFT,
                    spacing: { after: 0, line: isAuditReport ? 220 : 240 },
                    children: parseInlineMarkdown(riskBadge ? riskBadge.label : cleanCell, {
                      font: isAuditReport ? 'Calibri' : 'Times New Roman',
                      size: isHeader ? 18 : riskBadge ? 17 : isAuditReport ? 17 : 18,
                      bold: isHeader || Boolean(riskBadge) || isTotalRow,
                      color: textColor,
                    }),
                  }),
                ],
              });
            }),
          });
        });

        docElements.push(
          new Table({
            width: { size: totalTableTwips, type: WidthType.DXA },
            columnWidths: colWidthsTwips,
            layout: TableLayoutType.FIXED,
            rows: docxRows,
          })
        );
        docElements.push(new Paragraph({ spacing: { after: isAuditReport ? 90 : 140 }, children: [] }));
        continue;
      }
    }

    // B. HEADINGS MARKDOWN (#, ##, ###, ####)
    if (rawLine.startsWith('# ')) {
      docElements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 110 },
          children: parseInlineMarkdown(rawLine.slice(2).trim(), {
            font: 'Times New Roman',
            size: 26, // 13pt
            bold: true,
            color: '0F172A',
          }),
        })
      );
      i++;
      continue;
    }

    if (rawLine.startsWith('## ')) {
      const headingText = rawLine.slice(3).trim();
      const isBab = /^BAB\s+[IVXLCDM]+/i.test(headingText);
      docElements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          keepNext: true,
          alignment: isBab ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { before: 190, after: 90 },
          children: parseInlineMarkdown(headingText, {
            font: 'Times New Roman',
            size: 24, // 12pt
            bold: true,
            color: '1E293B',
          }),
        })
      );
      i++;
      continue;
    }

    if (rawLine.startsWith('### ')) {
      const headingText = rawLine.slice(4).trim();
      const isPasal = /^Pasal\s+\d+/i.test(headingText);
      docElements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          keepNext: true,
          alignment: isPasal ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { before: 160, after: 80 },
          children: parseInlineMarkdown(headingText, {
            font: 'Times New Roman',
            size: 22, // 11pt
            bold: true,
            color: '1E293B',
          }),
        })
      );
      i++;
      continue;
    }

    if (rawLine.startsWith('#### ')) {
      docElements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_4,
          keepNext: true,
          alignment: AlignmentType.LEFT,
          spacing: { before: 140, after: 70 },
          children: parseInlineMarkdown(rawLine.slice(5).trim(), {
            font: 'Times New Roman',
            size: 21, // 10.5pt
            bold: true,
            color: '334155',
          }),
        })
      );
      i++;
      continue;
    }

    // C. BLOCKQUOTE (> ...)
    if (trimmed.startsWith('>')) {
      const quoteText = trimmed.replace(/^>\s*/, '');
      docElements.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: { left: 720 }, // 0.5 inch indent
          spacing: { after: 100, line: 276 },
          children: parseInlineMarkdown(quoteText, {
            font: 'Times New Roman',
            size: 21,
            italics: true,
            color: '334155',
          }),
        })
      );
      i++;
      continue;
    }

    // D. HORIZONTAL RULE (---, ***, ___)
    if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      docElements.push(
        new Paragraph({
          spacing: { before: 160, after: 160 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'E2E8F0' },
          },
          children: [],
        })
      );
      i++;
      continue;
    }

    // E. BULLET LIST (- , * , + )
    const bulletMatch = rawLine.match(/^(\s*)([\*\-\+])\s+(.*)$/);
    if (bulletMatch) {
      const indentSpaces = bulletMatch[1].length;
      const level = Math.min(Math.floor(indentSpaces / 2), 3);
      const listContent = bulletMatch[3];

      docElements.push(
        new Paragraph({
          bullet: { level },
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 70, line: 276 },
          children: parseInlineMarkdown(listContent, {
            font: 'Times New Roman',
            size: 22,
          }),
        })
      );
      i++;
      continue;
    }

    // F. ORDERED / LEGAL NUMBERED LIST (1. , a. , (1) , 1) , dst.)
    const legalNumberMatch = rawLine.match(
      /^(\s*)(\d+\.|\([0-9]+\)|[a-zA-Z]\.|\([a-zA-Z]\)|\d+\))\s+(.*)$/
    );
    if (legalNumberMatch) {
      const indentSpaces = legalNumberMatch[1].length;
      const level = Math.min(Math.floor(indentSpaces / 2), 3);
      const prefix = legalNumberMatch[2];
      const bodyText = legalNumberMatch[3];

      docElements.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: {
            left: 720 + level * 360,
            hanging: 360,
          },
          spacing: { after: 80, line: 276 },
          children: [
            new TextRun({
              text: prefix + '\t',
              bold: true,
              font: 'Times New Roman',
              size: 22,
              color: '0F172A',
            }),
            ...parseInlineMarkdown(bodyText, {
              font: 'Times New Roman',
              size: 22,
            }),
          ],
        })
      );
      i++;
      continue;
    }

    // G. TEKS HUKUM SPESIFIK (BAB, Pasal, Frasa Sakral)
    const isCenteredStatute =
      /^BAB\s+[IVXLCDM]+/i.test(trimmed) ||
      /^DENGAN RAHMAT TUHAN YANG MAHA ESA/i.test(trimmed) ||
      /^(BUPATI|GUBERNUR|WALIKOTA|DEWAN PERWAKILAN RAKYAT DAERAH)/i.test(trimmed) ||
      /^MEMUTUSKAN\s*:/i.test(trimmed) ||
      /^MENETAPKAN\s*:/i.test(trimmed);

    const isPasalTitle = /^Pasal\s+\d+/i.test(trimmed);

    if (isCenteredStatute) {
      docElements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 120 },
          children: parseInlineMarkdown(trimmed, {
            font: 'Times New Roman',
            size: 24, // 12pt
            bold: true,
            color: '0F172A',
          }),
        })
      );
      i++;
      continue;
    }

    if (isPasalTitle) {
      docElements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 180, after: 80 },
          children: parseInlineMarkdown(trimmed, {
            font: 'Times New Roman',
            size: 22,
            bold: true,
            color: '0F172A',
          }),
        })
      );
      i++;
      continue;
    }

    // H. PARAGRAF STANDAR (Justified, Times New Roman 11pt, 1.15 line spacing)
    const isMajorLegalHeader =
      trimmed.startsWith('Menimbang:') ||
      trimmed.startsWith('Mengingat:') ||
      trimmed.startsWith('Ketentuan Umum:') ||
      trimmed.startsWith('KETENTUAN SANKSI') ||
      trimmed.startsWith('KETENTUAN PERALIHAN') ||
      trimmed.startsWith('KETENTUAN PENUTUP');

    docElements.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: {
          before: isMajorLegalHeader ? 140 : 0,
          after: 100,
          line: 276, // 1.15 line spacing
        },
        children: parseInlineMarkdown(trimmed, {
          font: 'Times New Roman',
          size: 22,
          bold: isMajorLegalHeader,
        }),
      })
    );
    i++;
  }

  // 2. STRUKTUR DOKUMEN DENGAN RUNNING HEADER, FOOTER, & MARGIN RESMI
  const isLandscapeAudit = options.documentCategory === 'audit_report';
  const createPageNumberFooter = () =>
    new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 120 },
          children: [
            new TextRun({
              text: 'Halaman ',
              size: 18,
              font: 'Times New Roman',
              color: '64748B',
            }),
            new TextRun({
              children: [PageNumber.CURRENT],
              size: 18,
              font: 'Times New Roman',
              color: '64748B',
            }),
            new TextRun({
              text: ' dari ',
              size: 18,
              font: 'Times New Roman',
              color: '64748B',
            }),
            new TextRun({
              children: [PageNumber.TOTAL_PAGES],
              size: 18,
              font: 'Times New Roman',
              color: '64748B',
            }),
          ],
        }),
      ],
    });

  const runningHeaderParagraph = logoAsset
    ? new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { after: 100 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '0F172A' },
        },
        children: [
          new ImageRun({
            type: 'png',
            data: logoAsset.bytes,
            transformation: {
              width: 34, // ~9mm x 9mm sama seperti halaman 2+ PDF
              height: 34,
            },
          }),
          new TextRun({
            text: `  ${options.runningHeader || 'ADHI LEGISLATIVE ENGINE • TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING'}`,
            size: 16,
            bold: true,
            font: 'Times New Roman',
            color: '334155',
          }),
        ],
      })
    : new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text:
              options.runningHeader ||
              'JDIH KESEHATAN DAERAH • HARMONISASI UU NO. 17/2023 & PP NO. 28/2024',
            size: 16, // 8pt
            font: 'Times New Roman',
            color: '64748B',
          }),
        ],
      });

  const doc = new Document({
    sections: [
      {
        properties: {
          titlePage: Boolean(logoAsset),
          page: isLandscapeAudit
            ? {
                size: {
                  orientation: PageOrientation.LANDSCAPE,
                  width: 11906, // docx rotates width/height when orientation is landscape (A4: 210mm x 297mm)
                  height: 16838,
                },
                margin: {
                  top: 720,
                  bottom: 720,
                  left: 720,
                  right: 720,
                },
              }
            : {
                margin: {
                  top: 1417, // 2.5 cm
                  bottom: 1417, // 2.5 cm
                  left: 1701, // 3.0 cm (margin jilid resmi perundang-undangan)
                  right: 1134, // 2.0 cm
                },
              },
        },
        headers: {
          first: new Header({
            children: [new Paragraph({ spacing: { after: 0 }, children: [] })],
          }),
          default: new Header({
            children: [runningHeaderParagraph],
          }),
        },
        footers: {
          first: createPageNumberFooter(),
          default: createPageNumberFooter(),
        },
        children: docElements,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  await triggerBrowserDownload(blob, targetFilename);
}

/**
 * Ekspor ke file fisik .pdf (PDF)
 */
export async function exportToPdf(
  markdownContent: string,
  filename: string = 'Draft_Regulasi_Kesehatan_Daerah.pdf'
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 25;
  const marginRight = 20;
  const marginTop = 25;
  const marginBottom = 20;
  const usableWidth = pageWidth - marginLeft - marginRight;

  let yCursor = marginTop;

  // Header Dokumen Hukum
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(50, 50, 50);
  doc.text('ADHI LEGAL DRAFTING SYSTEM - SEKTOR KESEHATAN DAERAH', marginLeft, 15);
  doc.setFont('times', 'normal');
  doc.setFontSize(8);
  doc.text('Standar JDIH Berdasarkan UU No. 17/2023 & PP No. 28/2024', marginLeft, 19);

  // Garis batas kop naskah
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.4);
  doc.line(marginLeft, 21, pageWidth - marginRight, 21);

  const lines = markdownContent.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Baris kosong
    if (!trimmed) {
      yCursor += 4;
      if (yCursor > pageHeight - marginBottom) {
        doc.addPage();
        yCursor = marginTop;
      }
      continue;
    }

    // Heading 1 (# ...)
    if (rawLine.startsWith('# ')) {
      yCursor += 6;
      if (yCursor > pageHeight - marginBottom - 15) {
        doc.addPage();
        yCursor = marginTop;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42); // slate-900

      const clean = stripMarkdownSymbols(rawLine);
      const wrapped = doc.splitTextToSize(clean, usableWidth);
      for (const w of wrapped) {
        doc.text(w, marginLeft, yCursor);
        yCursor += 6;
      }
      yCursor += 2;
      continue;
    }

    // Heading 2 (## ...)
    if (rawLine.startsWith('## ')) {
      yCursor += 5;
      if (yCursor > pageHeight - marginBottom - 12) {
        doc.addPage();
        yCursor = marginTop;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(20, 40, 80);

      const clean = stripMarkdownSymbols(rawLine);
      const wrapped = doc.splitTextToSize(clean, usableWidth);
      for (const w of wrapped) {
        doc.text(w, marginLeft, yCursor);
        yCursor += 5.5;
      }
      yCursor += 2;
      continue;
    }

    // Heading 3 (### ...)
    if (rawLine.startsWith('### ')) {
      yCursor += 4;
      if (yCursor > pageHeight - marginBottom - 10) {
        doc.addPage();
        yCursor = marginTop;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(30, 30, 30);

      const clean = stripMarkdownSymbols(rawLine);
      const wrapped = doc.splitTextToSize(clean, usableWidth);
      for (const w of wrapped) {
        doc.text(w, marginLeft, yCursor);
        yCursor += 5;
      }
      continue;
    }

    // Teks biasa / Paragraf / Pasal
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(35, 35, 35);

    // Cek jika teks berhuruf tebal (misal "Pasal 1", "Menimbang:")
    if (rawLine.startsWith('**') || trimmed.startsWith('Pasal ') || trimmed.startsWith('BAB ')) {
      doc.setFont('times', 'bold');
    }

    const clean = stripMarkdownSymbols(rawLine);
    const wrapped = doc.splitTextToSize(clean, usableWidth);

    for (const w of wrapped) {
      if (yCursor > pageHeight - marginBottom) {
        doc.addPage();
        yCursor = marginTop;
      }
      doc.text(w, marginLeft, yCursor);
      yCursor += 4.8;
    }
  }

  // Tambahkan penomoran halaman resmi di bagian bawah
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(
      `ADHI LEGAL DRAFTING SYSTEM - Halaman ${p} dari ${totalPages}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export interface AuditPdfExportOptions {
  filename?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  footerLabel?: string;
  logoUrl?: string;
}

/**
 * Ekspor Laporan Kajian & Kritik Yuridis ke PDF siap cetak (dengan tabel terformat jspdf-autotable)
 */
export async function exportAuditReportToPdf(
  markdownContent: string,
  options: AuditPdfExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'Telaahan_Yuridis_Audit_Legal_Drafting.pdf';
  const headerTitle = options.headerTitle || 'TELAAHAN YURIDIS & AUDIT LEGAL DRAFTING';
  const headerSubtitle =
    options.headerSubtitle ||
    'Lampiran Telaahan Staf • Batu Uji: UU No. 12/2011 jo. UU 15/2019 & UU 13/2022 • Permendagri No. 80/2015 jo. 120/2018';
  const footerLabel = options.footerLabel || 'ADHI LEGISLATIVE ENGINE — Telaahan Yuridis & Audit Legal Drafting';

  // A4 Landscape gives crisp breathing room for 4-col and 5-col comparison matrices
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 14;
  const marginRight = 14;
  const marginTop = 20;
  const marginBottom = 11.5;
  const usableWidth = pageWidth - marginLeft - marginRight;

  const logoAsset = await loadLogoAsset(options.logoUrl);

  const drawPageHeader = (isFirstPage = false) => {
    if (isFirstPage && logoAsset) {
      // Logo Justitia 3cm x 3cm (30mm x 30mm) terpusat di atas tulisan kop
      const logoSizeMm = 30;
      const logoX = (pageWidth - logoSizeMm) / 2;
      const logoY = 6;
      try {
        doc.addImage(logoAsset.dataUrl, 'PNG', logoX, logoY, logoSizeMm, logoSizeMm);
      } catch {
        // Fallback tanpa gambar bila gagal decode
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(4, 120, 87);
      doc.text('ADHI LEGAL DRAFTING SYSTEM', pageWidth / 2, 40.5, { align: 'center' });
      doc.setFont('times', 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(15, 23, 42);
      doc.text(headerTitle, pageWidth / 2, 46, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(headerSubtitle, pageWidth / 2, 50.8, { align: 'center' });
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.75);
      doc.line(marginLeft, 54.2, pageWidth - marginRight, 54.2);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, 55.2, pageWidth - marginRight, 55.2);
      return;
    }

    let textStartX = marginLeft;
    if (logoAsset) {
      try {
        doc.addImage(logoAsset.dataUrl, 'PNG', marginLeft, 7.5, 9, 9);
        textStartX = marginLeft + 11.5;
      } catch {
        // Abaikan jika gagal decode
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(headerTitle, textStartX, 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(headerSubtitle, textStartX, 15.5);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);
    doc.line(marginLeft, 18, pageWidth - marginRight, 18);
  };

  drawPageHeader(true);
  let yCursor = logoAsset ? 60 : marginTop;

  const ensureSpace = (needed: number) => {
    if (yCursor + needed > pageHeight - marginBottom) {
      doc.addPage();
      drawPageHeader();
      yCursor = marginTop;
    }
  };

  const lines = markdownContent.split('\n');
  let i = 0;

  const isFollowedByTable = (fromIdx: number): boolean => {
    for (let k = fromIdx + 1; k < lines.length; k++) {
      const next = lines[k].trim();
      if (!next) continue;
      return next.startsWith('|') && next.endsWith('|');
    }
    return false;
  };

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      yCursor += 1.6;
      ensureSpace(3.5);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      ensureSpace(4);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, yCursor, pageWidth - marginRight, yCursor);
      yCursor += 3.2;
      i++;
      continue;
    }

    // Markdown pipe table -> render crisp autoTable with repeating header & risk badges
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      const validRows = tableLines.filter((l) => !/^[\|\s\-:]+$/.test(l));
      if (validRows.length > 0) {
        const rawParsed = validRows.map((r) =>
          r
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        );

        const colCount = rawParsed[0].length;
        const head = [
          rawParsed[0].map((c) => sanitizePdfText(stripMarkdownSymbols(c.replace(/<br\s*\/?>/gi, '\n')))),
        ];
        const body = rawParsed.slice(1).map((row) =>
          row.map((cell) => {
            const risk = detectExportRiskBadge(cell);
            return risk
              ? risk.label
              : sanitizePdfText(stripMarkdownSymbols(cell.replace(/<br\s*\/?>/gi, '\n')));
          })
        );

        const pctWeights = getColumnWeightPercentages(colCount);
        const columnStyles: Record<number, { cellWidth?: number; halign?: 'left' | 'center' }> = {};
        pctWeights.forEach((pct, idx) => {
          columnStyles[idx] = {
            cellWidth: (usableWidth * pct) / 100,
            ...(colCount === 5 && idx === 2 ? { halign: 'center' } : {}),
            ...(colCount === 3 && idx === 1 ? { halign: 'center' } : {}),
          };
        });

        ensureSpace(16);
        autoTable(doc, {
          startY: yCursor,
          head,
          body,
          showHead: 'everyPage',
          rowPageBreak: 'avoid',
          margin: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: colCount === 5 ? 7.1 : 7.7,
            cellPadding: 1.9,
            textColor: [30, 41, 59],
            lineColor: [148, 163, 184],
            lineWidth: 0.25,
            valign: 'top',
            overflow: 'linebreak',
          },
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7.2,
            halign: 'center',
            valign: 'middle',
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252],
          },
          columnStyles,
          didParseCell: (data) => {
            if (data.section === 'body') {
              const cellStr = String(data.cell.raw || '');
              const risk = detectExportRiskBadge(cellStr);
              if (risk) {
                data.cell.styles.fillColor = risk.pdfFill;
                data.cell.styles.textColor = risk.pdfText;
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.halign = 'center';
                data.cell.styles.valign = 'middle';
              }
              const rowFirstCell = String(data.row.raw && Array.isArray(data.row.raw) ? data.row.raw[0] : '');
              if (/SKOR\s+KEPATUHAN\s+TOTAL/i.test(rowFirstCell)) {
                data.cell.styles.fillColor = [236, 253, 245];
                data.cell.styles.textColor = [6, 95, 70];
                data.cell.styles.fontStyle = 'bold';
              }
            }
          },
          didDrawPage: () => {
            if (doc.getCurrentPageInfo().pageNumber > 1) {
              drawPageHeader(false);
            }
          },
        });

        const finalY = (doc as any).lastAutoTable?.finalY;
        yCursor = typeof finalY === 'number' ? finalY + 3.2 : yCursor + 10;
        continue;
      }
    }

    // Heading 1
    if (trimmed.startsWith('# ')) {
      ensureSpace(isFollowedByTable(i) ? 30 : 12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(5);
        doc.text(w, pageWidth / 2, yCursor, { align: 'center' });
        yCursor += 4.9;
      }
      yCursor += 2;
      i++;
      continue;
    }

    // Heading 2
    if (trimmed.startsWith('## ')) {
      yCursor += 1.8;
      ensureSpace(isFollowedByTable(i) ? 30 : 18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(4, 120, 87);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(4.6);
        doc.text(w, marginLeft, yCursor);
        yCursor += 4.3;
      }
      doc.setDrawColor(4, 120, 87);
      doc.setLineWidth(0.35);
      doc.line(marginLeft, yCursor - 1.1, pageWidth - marginRight, yCursor - 1.1);
      yCursor += 2;
      i++;
      continue;
    }

    // Heading 3 / 4
    if (trimmed.startsWith('### ') || trimmed.startsWith('#### ')) {
      yCursor += 1.5;
      ensureSpace(isFollowedByTable(i) ? 30 : 18);
      doc.setFont('times', 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(30, 41, 59);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(4.4);
        doc.text(w, marginLeft, yCursor);
        yCursor += 4.2;
      }
      yCursor += 0.8;
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const cleanQuote = sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^>\s*/, '')));
      if (!cleanQuote) {
        yCursor += 1.2;
        i++;
        continue;
      }
      const wrapped = doc.splitTextToSize(cleanQuote, usableWidth - 8);
      const boxHeight = wrapped.length * 4.0 + 2.8;
      ensureSpace(boxHeight + 1.5);
      doc.setFillColor(241, 245, 249);
      doc.rect(marginLeft, yCursor - 2.8, usableWidth, boxHeight, 'F');
      doc.setDrawColor(4, 120, 87);
      doc.setLineWidth(0.8);
      doc.line(marginLeft, yCursor - 2.8, marginLeft, yCursor - 2.8 + boxHeight);
      doc.setFont('times', 'italic');
      doc.setFontSize(8.9);
      doc.setTextColor(15, 23, 42);
      for (const w of wrapped) {
        doc.text(w, marginLeft + 4, yCursor);
        yCursor += 4.0;
      }
      yCursor += 1.8;
      i++;
      continue;
    }

    // Standard / List line
    const isBoldLine = trimmed.startsWith('**') && trimmed.endsWith('**');
    doc.setFont('times', isBoldLine ? 'bold' : 'normal');
    doc.setFontSize(9.0);
    doc.setTextColor(30, 41, 59);

    const isBullet = /^[\-\*\+]\s+/.test(trimmed);
    const cleanText = isBullet
      ? `•  ${sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^[\-\*\+]\s+/, '')))}`
      : sanitizePdfText(stripMarkdownSymbols(trimmed));

    const wrapped = doc.splitTextToSize(cleanText, isBullet ? usableWidth - 4 : usableWidth);
    for (const w of wrapped) {
      ensureSpace(4.1);
      doc.text(w, isBullet ? marginLeft + 3 : marginLeft, yCursor);
      yCursor += 3.9;
    }
    i++;
  }

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${footerLabel} — Halaman ${p} dari ${totalPages}`, pageWidth / 2, pageHeight - 7, {
      align: 'center',
    });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export interface LegalOpinionPdfExportOptions {
  filename?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  headerBasis?: string;
  footerLabel?: string;
  logoUrl?: string;
}

/**
 * Ekspor Pendapat Hukum (Legal Opinion) ke PDF A4 Portrait siap cetak dengan Kop Justitia resmi
 */
export async function exportLegalOpinionToPdf(
  markdownContent: string,
  options: LegalOpinionPdfExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'Pendapat_Hukum_Legal_Opinion.pdf';
  const headerTitle = options.headerTitle || 'PENDAPAT HUKUM (LEGAL OPINION)';
  const headerSubtitle =
    options.headerSubtitle || 'KONSULTASI YURIDIS & ANALISIS HUKUM • STRICT ANTI-HALLUCINATION';
  const headerBasis =
    options.headerBasis || 'Citation Grounded • Format Standar Profesi Hukum (IRAC)';
  const footerLabel = options.footerLabel || 'ADHI LEGAL DRAFTING SYSTEM — Pendapat Hukum (Legal Opinion)';

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 22;
  const marginRight = 18;
  const marginTop = 22;
  const marginBottom = 16;
  const usableWidth = pageWidth - marginLeft - marginRight;

  const logoAsset = await loadLogoAsset(options.logoUrl);

  const drawHeader = (isFirstPage = false) => {
    if (isFirstPage && logoAsset) {
      const logoSizeMm = 28;
      const logoX = (pageWidth - logoSizeMm) / 2;
      const logoY = 8;
      try {
        doc.addImage(logoAsset.dataUrl, 'PNG', logoX, logoY, logoSizeMm, logoSizeMm);
      } catch {
        // Fallback tanpa logo
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(4, 120, 87);
      doc.text('ADHI LEGAL DRAFTING SYSTEM', pageWidth / 2, 40, { align: 'center' });
      doc.setFont('times', 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(15, 23, 42);
      doc.text(headerTitle, pageWidth / 2, 46, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(headerSubtitle, pageWidth / 2, 50.8, { align: 'center' });
      doc.setFont('times', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(headerBasis, pageWidth / 2, 55, { align: 'center' });
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.75);
      doc.line(marginLeft, 58.2, pageWidth - marginRight, 58.2);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, 59.3, pageWidth - marginRight, 59.3);
      return;
    }

    let textStartX = marginLeft;
    if (logoAsset) {
      try {
        doc.addImage(logoAsset.dataUrl, 'PNG', marginLeft, 7.5, 9, 9);
        textStartX = marginLeft + 11.5;
      } catch {
        // Fallback tanpa logo
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(headerTitle, textStartX, 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(headerSubtitle, textStartX, 15.2);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.45);
    doc.line(marginLeft, 17.8, pageWidth - marginRight, 17.8);
  };

  drawHeader(true);
  let yCursor = logoAsset ? 65 : marginTop;

  const ensureSpace = (needed: number) => {
    if (yCursor + needed > pageHeight - marginBottom) {
      doc.addPage();
      drawHeader(false);
      yCursor = marginTop;
    }
  };

  const lines = markdownContent.split('\n');
  const isFollowedByTable = (fromIdx: number): boolean => {
    for (let k = fromIdx + 1; k < lines.length; k++) {
      const next = lines[k].trim();
      if (!next) continue;
      return next.startsWith('|') && next.endsWith('|');
    }
    return false;
  };

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      yCursor += 2.0;
      ensureSpace(4);
      i++;
      continue;
    }

    if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      ensureSpace(4);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, yCursor, pageWidth - marginRight, yCursor);
      yCursor += 3.5;
      i++;
      continue;
    }

    // Tabel Markdown -> autoTable Portrait rapi
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const validRows = tableLines.filter((l) => !/^[\|\s\-:]+$/.test(l));
      if (validRows.length > 0) {
        const rawParsed = validRows.map((r) =>
          r
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        );
        const colCount = rawParsed[0].length || 1;
        const head = [
          rawParsed[0].map((c) => sanitizePdfText(stripMarkdownSymbols(c.replace(/<br\s*\/?>/gi, '\n')))),
        ];
        const body = rawParsed.slice(1).map((row) =>
          row.map((cell) => {
            const risk = detectExportRiskBadge(cell);
            return risk
              ? risk.label
              : sanitizePdfText(stripMarkdownSymbols(cell.replace(/<br\s*\/?>/gi, '\n')));
          })
        );
        const pctWeights =
          colCount === 2 ? [30, 70] : colCount === 3 ? [28, 16, 56] : colCount === 4 ? [22, 16, 32, 30] : getColumnWeightPercentages(colCount);
        const columnStyles: Record<number, { cellWidth?: number; halign?: 'left' | 'center' }> = {};
        pctWeights.forEach((pct, idx) => {
          columnStyles[idx] = { cellWidth: (usableWidth * pct) / 100 };
        });

        ensureSpace(16);
        autoTable(doc, {
          startY: yCursor,
          head,
          body,
          showHead: 'everyPage',
          rowPageBreak: 'avoid',
          margin: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 8.1,
            cellPadding: 2.2,
            textColor: [30, 41, 59],
            lineColor: [148, 163, 184],
            lineWidth: 0.25,
            valign: 'top',
            overflow: 'linebreak',
          },
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8.0,
            halign: 'center',
            valign: 'middle',
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252],
          },
          columnStyles,
          didParseCell: (data) => {
            if (data.section === 'body') {
              const risk = detectExportRiskBadge(String(data.cell.raw || ''));
              if (risk) {
                data.cell.styles.fillColor = risk.pdfFill;
                data.cell.styles.textColor = risk.pdfText;
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.halign = 'center';
                data.cell.styles.valign = 'middle';
              }
            }
          },
          didDrawPage: () => {
            if (doc.getCurrentPageInfo().pageNumber > 1) {
              drawHeader(false);
            }
          },
        });
        const finalY = (doc as any).lastAutoTable?.finalY;
        yCursor = typeof finalY === 'number' ? finalY + 4 : yCursor + 10;
        continue;
      }
    }

    // Heading 1
    if (trimmed.startsWith('# ')) {
      ensureSpace(isFollowedByTable(i) ? 30 : 14);
      doc.setFont('times', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(15, 23, 42);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(5.5);
        doc.text(w, pageWidth / 2, yCursor, { align: 'center' });
        yCursor += 5.4;
      }
      yCursor += 2.5;
      i++;
      continue;
    }

    // Heading 2
    if (trimmed.startsWith('## ')) {
      yCursor += 2.4;
      ensureSpace(isFollowedByTable(i) ? 30 : 18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(4, 120, 87);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(5);
        doc.text(w, marginLeft, yCursor);
        yCursor += 4.8;
      }
      doc.setDrawColor(4, 120, 87);
      doc.setLineWidth(0.35);
      doc.line(marginLeft, yCursor - 1.2, pageWidth - marginRight, yCursor - 1.2);
      yCursor += 2.4;
      i++;
      continue;
    }

    // Heading 3 / 4
    if (trimmed.startsWith('### ') || trimmed.startsWith('#### ')) {
      yCursor += 1.6;
      ensureSpace(isFollowedByTable(i) ? 28 : 16);
      doc.setFont('times', 'bold');
      doc.setFontSize(10.2);
      doc.setTextColor(30, 41, 59);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
      for (const w of wrapped) {
        ensureSpace(4.8);
        doc.text(w, marginLeft, yCursor);
        yCursor += 4.6;
      }
      yCursor += 1.0;
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const cleanQuote = sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^>\s*/, '')));
      if (!cleanQuote) {
        yCursor += 1.2;
        i++;
        continue;
      }
      const wrapped = doc.splitTextToSize(cleanQuote, usableWidth - 8);
      const boxHeight = wrapped.length * 4.4 + 3.0;
      ensureSpace(boxHeight + 1.5);
      doc.setFillColor(241, 245, 249);
      doc.rect(marginLeft, yCursor - 2.9, usableWidth, boxHeight, 'F');
      doc.setDrawColor(4, 120, 87);
      doc.setLineWidth(0.8);
      doc.line(marginLeft, yCursor - 2.9, marginLeft, yCursor - 2.9 + boxHeight);
      doc.setFont('times', 'italic');
      doc.setFontSize(9.4);
      doc.setTextColor(15, 23, 42);
      for (const w of wrapped) {
        doc.text(w, marginLeft + 4, yCursor);
        yCursor += 4.4;
      }
      yCursor += 2.0;
      i++;
      continue;
    }

    // Standard / Bullet / Numbered line
    const isBoldLine = trimmed.startsWith('**') && trimmed.endsWith('**');
    const isBullet = /^[\-\*\+]\s+/.test(trimmed);
    const numberedMatch = trimmed.match(/^(\d+\.|[a-z]\.)\s+(.*)$/i);
    doc.setFont('times', isBoldLine ? 'bold' : 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(30, 41, 59);

    const cleanText = isBullet
      ? `•  ${sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^[\-\*\+]\s+/, '')))}`
      : numberedMatch
      ? `${numberedMatch[1]} ${sanitizePdfText(stripMarkdownSymbols(numberedMatch[2]))}`
      : sanitizePdfText(stripMarkdownSymbols(trimmed));

    const indent = isBullet || numberedMatch ? 4 : 0;
    const wrapped = doc.splitTextToSize(cleanText, usableWidth - indent);
    for (const w of wrapped) {
      ensureSpace(4.6);
      doc.text(w, marginLeft + indent, yCursor);
      yCursor += 4.5;
    }
    i++;
  }

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${footerLabel} — Halaman ${p} dari ${totalPages}`, pageWidth / 2, pageHeight - 9, {
      align: 'center',
    });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export interface TelaahanStafExportOptions {
  filename?: string;
  fontFamily?: 'arial' | 'times';
  logoUrl?: string;
  footerLabel?: string;
}

interface ParsedTelaahanStafParts {
  identityRows: Array<{ label: string; value: string }>;
  bodyLines: string[];
  signatureLines: string[];
  appendixLines: string[];
}

function parseTelaahanStafMarkdown(markdown: string): ParsedTelaahanStafParts {
  const normalized = (markdown || '').replace(/\r\n/g, '\n');

  // Ekstrak blok tanda tangan bila dibungkus <!-- TTD_START --> ... <!-- TTD_END -->
  let signatureLines: string[] = [];
  let withoutSig = normalized;
  const sigMatch = normalized.match(/<!--\s*TTD_START\s*-->([\s\S]*?)<!--\s*TTD_END\s*-->/i);
  if (sigMatch) {
    signatureLines = sigMatch[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l, idx, arr) => {
        if (l.startsWith('[Ruang Tanda Tangan]')) return false;
        // Pertahankan baris kosong tunggal untuk spasi tanda tangan
        if (!l && idx > 0 && !arr[idx - 1]) return false;
        return true;
      });
    withoutSig =
      normalized.slice(0, sigMatch.index).trimEnd() +
      '\n\n' +
      normalized.slice((sigMatch.index ?? 0) + sigMatch[0].length).trimStart();
  }

  // Pisahkan LAMPIRAN REFERENSI SITASI agar dicetak di halaman terpisah
  let mainPart = withoutSig;
  let appendixLines: string[] = [];
  const appendixMatch = withoutSig.match(
    /(?:\n---\s*\n+)?^\s*#{1,3}\s*LAMPIRAN\s+REFERENSI\s+SITASI\b/im
  );
  if (appendixMatch && appendixMatch.index !== undefined) {
    mainPart = withoutSig.slice(0, appendixMatch.index).trimEnd();
    appendixLines = withoutSig
      .slice(appendixMatch.index)
      .replace(/^\s*---\s*/, '')
      .trim()
      .split('\n');
  }

  // Ekstrak tabel identitas 2 kolom (Kepada Yth., Dari, Tanggal, Nomor, Sifat, Lampiran, Hal)
  const rawMainLines = mainPart.split('\n');
  const identityRows: Array<{ label: string; value: string }> = [];
  const bodyLines: string[] = [];
  let identityParsed = false;

  for (let i = 0; i < rawMainLines.length; i++) {
    const trimmed = rawMainLines[i].trim();

    // Lewati judul # TELAAHAN STAF karena dirender khusus rata tengah tebal
    if (/^#\s+TELAAHAN\s+STAF\s*$/i.test(trimmed)) {
      continue;
    }

    if (!identityParsed && trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableBlock: string[] = [];
      while (
        i < rawMainLines.length &&
        rawMainLines[i].trim().startsWith('|') &&
        rawMainLines[i].trim().endsWith('|')
      ) {
        tableBlock.push(rawMainLines[i].trim());
        i++;
      }
      i--; // compensate loop increment

      const validRows = tableBlock.filter((l) => !/^[\|\s\-:]+$/.test(l));
      const candidatePairs: Array<{ label: string; value: string }> = [];
      for (const r of validRows) {
        const cols = r
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim());
        if (cols.length >= 2) {
          const lbl = stripMarkdownSymbols(cols[0]);
          const val = stripMarkdownSymbols(cols[1]).replace(/^:\s*/, '').trim();
          if (!lbl && !val) continue;
          if (/^(kepada|dari|tanggal|nomor|sifat|lampiran|hal)/i.test(lbl)) {
            candidatePairs.push({ label: lbl, value: val || '[...]' });
          }
        }
      }
      if (candidatePairs.length >= 3) {
        identityRows.push(...candidatePairs);
        identityParsed = true;
        // Lewati satu garis --- tepat setelah tabel identitas
        if (i + 1 < rawMainLines.length && /^(\-{3,}|\*{3,}|_{3,})$/.test(rawMainLines[i + 1].trim())) {
          i++;
        } else if (
          i + 2 < rawMainLines.length &&
          !rawMainLines[i + 1].trim() &&
          /^(\-{3,}|\*{3,}|_{3,})$/.test(rawMainLines[i + 2].trim())
        ) {
          i += 2;
        }
        continue;
      }
      bodyLines.push(...tableBlock);
      continue;
    }

    bodyLines.push(rawMainLines[i]);
  }

  return { identityRows, bodyLines, signatureLines, appendixLines };
}

/**
 * Ekspor naskah TELAAHAN STAF resmi ke Microsoft Word (.docx)
 * Standar Permendagri No. 1 Tahun 2023 & Perbup Badung No. 71 Tahun 2024:
 * - Margin dinas A4 Portrait: Atas 2,5 cm, Bawah 2,5 cm, Kiri 3,0 cm, Kanan 2,0 cm
 * - Judul TELAAHAN STAF kapital tebal rata tengah
 * - Tabel identitas tanpa garis (rata titik dua)
 * - Sistematika 6 bagian utama + blok tanda tangan rata kanan
 * - Page break otomatis sebelum Lampiran Referensi Sitasi
 */
export async function exportTelaahanStafToDocx(
  markdownContent: string,
  options: TelaahanStafExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'Telaahan_Staf_ADHI.docx';
  const targetFilename = filename.endsWith('.docx') ? filename : `${filename}.docx`;
  const fontName = options.fontFamily === 'times' ? 'Times New Roman' : 'Arial';
  const bodySize = options.fontFamily === 'times' ? 23 : 21; // 11.5pt Times / 10.5pt Arial
  const parsed = parseTelaahanStafMarkdown(markdownContent);
  const logoAsset = await loadLogoAsset(options.logoUrl);

  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

  const elements: (Paragraph | Table)[] = [];

  if (logoAsset) {
    elements.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 80 },
        children: [
          new ImageRun({
            type: 'png',
            data: logoAsset.bytes,
            transformation: { width: 82, height: 82 },
          }),
        ],
      })
    );
  }

  // Judul Resmi: TELAAHAN STAF (Huruf kapital, tebal, rata tengah)
  elements.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 200 },
      children: [
        new TextRun({
          text: 'TELAAHAN STAF',
          bold: true,
          font: fontName,
          size: 28, // 14pt
          color: '0F172A',
        }),
      ],
    })
  );

  // Blok Identitas Naskah (Tabel Tanpa Garis, rata titik dua)
  if (parsed.identityRows.length > 0) {
    const idTotalWidth = 9070;
    const colLabelW = 2100;
    const colColonW = 280;
    const colValueW = idTotalWidth - colLabelW - colColonW;
    elements.push(
      new Table({
        width: { size: idTotalWidth, type: WidthType.DXA },
        columnWidths: [colLabelW, colColonW, colValueW],
        layout: TableLayoutType.FIXED,
        borders: {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
        },
        rows: parsed.identityRows.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: colLabelW, type: WidthType.DXA },
                  borders: noBorders,
                  margins: { top: 35, bottom: 35, left: 0, right: 40 },
                  children: [
                    new Paragraph({
                      spacing: { after: 0, line: 240 },
                      children: [
                        new TextRun({
                          text: row.label,
                          bold: true,
                          font: fontName,
                          size: bodySize,
                          color: '0F172A',
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: colColonW, type: WidthType.DXA },
                  borders: noBorders,
                  margins: { top: 35, bottom: 35, left: 0, right: 40 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { after: 0, line: 240 },
                      children: [
                        new TextRun({
                          text: ':',
                          bold: true,
                          font: fontName,
                          size: bodySize,
                          color: '0F172A',
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: colValueW, type: WidthType.DXA },
                  borders: noBorders,
                  margins: { top: 35, bottom: 35, left: 20, right: 0 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.JUSTIFIED,
                      spacing: { after: 0, line: 240 },
                      children: [
                        new TextRun({
                          text: row.value,
                          font: fontName,
                          size: bodySize,
                          color: '0F172A',
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        ),
      })
    );
    // Garis pemisah tipis bawah blok identitas
    elements.push(
      new Paragraph({
        spacing: { before: 120, after: 200 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 12, color: '0F172A' },
        },
        children: [new TextRun({ text: '' })],
      })
    );
  }

  const pushMarkdownLinesToDocx = (linesArr: string[], isAppendix = false) => {
    let idx = 0;
    while (idx < linesArr.length) {
      const rawLine = linesArr[idx];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        elements.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
        idx++;
        continue;
      }

      // Pipe table di dalam Analisis
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const tblLines: string[] = [];
        while (idx < linesArr.length && linesArr[idx].trim().startsWith('|') && linesArr[idx].trim().endsWith('|')) {
          tblLines.push(linesArr[idx].trim());
          idx++;
        }
        const validRows = tblLines.filter((l) => !/^[\|\s\-:]+$/.test(l));
        if (validRows.length > 0) {
          const totalW = 9070;
          const colCount = validRows[0].split('|').slice(1, -1).length || 1;
          const pct = getColumnWeightPercentages(colCount);
          const colWidths = pct.map((p) => Math.round((totalW * p) / 100));
          elements.push(
            new Table({
              width: { size: totalW, type: WidthType.DXA },
              columnWidths: colWidths,
              layout: TableLayoutType.FIXED,
              rows: validRows.map((rt, rIdx) => {
                const cells = rt.split('|').slice(1, -1).map((c) => c.trim());
                const isHdr = rIdx === 0;
                return new TableRow({
                  tableHeader: isHdr,
                  cantSplit: true,
                  children: cells.map((cellTxt, cIdx) => {
                    const risk = !isHdr ? detectExportRiskBadge(cellTxt) : null;
                    return new TableCell({
                      width: { size: colWidths[cIdx] || Math.floor(totalW / colCount), type: WidthType.DXA },
                      shading: { fill: isHdr ? '0F172A' : risk ? risk.docxFill : rIdx % 2 === 0 ? 'F8FAFC' : 'FFFFFF' },
                      margins: { top: 70, bottom: 70, left: 90, right: 90 },
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                        bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                        left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                        right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                      },
                      children: [
                        new Paragraph({
                          alignment: isHdr || risk ? AlignmentType.CENTER : AlignmentType.LEFT,
                          spacing: { after: 0, line: 230 },
                          children: parseInlineMarkdown(risk ? risk.label : cellTxt.replace(/<br\s*\/?>/gi, ' '), {
                            font: fontName,
                            size: isHdr ? 18 : 18,
                            bold: isHdr || Boolean(risk),
                            color: isHdr ? 'FFFFFF' : risk ? risk.docxText : '0F172A',
                          }),
                        }),
                      ],
                    });
                  }),
                });
              }),
            })
          );
          elements.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
          continue;
        }
      }

      if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        elements.push(
          new Paragraph({
            spacing: { before: 120, after: 120 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' } },
            children: [],
          })
        );
        idx++;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        const headingTxt = trimmed.slice(3).trim();
        elements.push(
          new Paragraph({
            keepNext: true,
            pageBreakBefore: isAppendix && /LAMPIRAN\s+REFERENSI\s+SITASI/i.test(headingTxt),
            spacing: { before: 180, after: 80 },
            children: parseInlineMarkdown(headingTxt, {
              font: fontName,
              size: bodySize + 1,
              bold: true,
              color: '0F172A',
            }),
          })
        );
        idx++;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        elements.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: 130, after: 60 },
            children: parseInlineMarkdown(trimmed.slice(4).trim(), {
              font: fontName,
              size: bodySize,
              bold: true,
              color: '1E293B',
            }),
          })
        );
        idx++;
        continue;
      }

      if (trimmed.startsWith('>')) {
        elements.push(
          new Paragraph({
            indent: { left: 480 },
            spacing: { before: 80, after: 90, line: 250 },
            shading: { fill: 'FFFBEB' },
            border: {
              top: { style: BorderStyle.SINGLE, size: 4, color: 'FCD34D' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'FCD34D' },
              left: { style: BorderStyle.SINGLE, size: 12, color: 'D97706' },
              right: { style: BorderStyle.SINGLE, size: 4, color: 'FCD34D' },
            },
            children: parseInlineMarkdown(trimmed.replace(/^>\s*/, ''), {
              font: fontName,
              size: bodySize - 2,
              color: '78350F',
            }),
          })
        );
        idx++;
        continue;
      }

      const numberedMatch = trimmed.match(/^(\d+\.|[a-zA-Z]\.)\s+(.*)$/);
      if (numberedMatch) {
        elements.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: 540, hanging: 320 },
            spacing: { after: 70, line: 264 },
            children: [
              new TextRun({
                text: `${numberedMatch[1]}\t`,
                font: fontName,
                size: isAppendix ? bodySize - 2 : bodySize,
                bold: true,
                color: '0F172A',
              }),
              ...parseInlineMarkdown(numberedMatch[2], {
                font: fontName,
                size: isAppendix ? bodySize - 2 : bodySize,
                color: '0F172A',
              }),
            ],
          })
        );
        idx++;
        continue;
      }

      if (/^[\-\*\+]\s+/.test(trimmed)) {
        elements.push(
          new Paragraph({
            bullet: { level: 0 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 60, line: 260 },
            children: parseInlineMarkdown(trimmed.replace(/^[\-\*\+]\s+/, ''), {
              font: fontName,
              size: isAppendix ? bodySize - 2 : bodySize,
              color: '0F172A',
            }),
          })
        );
        idx++;
        continue;
      }

      elements.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 90, line: 264 },
          children: parseInlineMarkdown(trimmed, {
            font: fontName,
            size: isAppendix ? bodySize - 2 : bodySize,
            color: '0F172A',
          }),
        })
      );
      idx++;
    }
  };

  pushMarkdownLinesToDocx(parsed.bodyLines, false);

  // Blok Penandatanganan rata kanan (kolom kanan 48%)
  if (parsed.signatureLines.length > 0) {
    elements.push(new Paragraph({ spacing: { before: 220, after: 40 }, children: [] }));
    const sigLeftW = 4600;
    const sigRightW = 4470;
    const sigParagraphs: Paragraph[] = [];
    let gapInserted = false;

    parsed.signatureLines.forEach((line, idx) => {
      if (!line) {
        if (!gapInserted) {
          sigParagraphs.push(new Paragraph({ spacing: { before: 420, after: 280 }, children: [] }));
          gapInserted = true;
        }
        return;
      }
      sigParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 30, line: 240 },
          keepNext: idx < parsed.signatureLines.length - 1,
          children: parseInlineMarkdown(line, {
            font: fontName,
            size: bodySize,
            color: '0F172A',
          }),
        })
      );
    });

    elements.push(
      new Table({
        width: { size: 9070, type: WidthType.DXA },
        columnWidths: [sigLeftW, sigRightW],
        layout: TableLayoutType.FIXED,
        borders: {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: sigLeftW, type: WidthType.DXA },
                borders: noBorders,
                children: [new Paragraph({ children: [] })],
              }),
              new TableCell({
                width: { size: sigRightW, type: WidthType.DXA },
                borders: noBorders,
                children: sigParagraphs,
              }),
            ],
          }),
        ],
      })
    );
  }

  // Lampiran Referensi Sitasi (halaman terpisah agar tidak tercampur saat dicetak untuk ditandatangani)
  if (parsed.appendixLines.length > 0) {
    pushMarkdownLinesToDocx(parsed.appendixLines, true);
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1417, // 2.5 cm
              bottom: 1417, // 2.5 cm
              left: 1701, // 3.0 cm
              right: 1134, // 2.0 cm
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${options.footerLabel || 'Telaahan Staf — Permendagri No. 1/2023 & Perbup Badung No. 71/2024'} · Halaman `,
                    font: fontName,
                    size: 16,
                    color: '64748B',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], font: fontName, size: 16, color: '64748B' }),
                  new TextRun({ text: ' dari ', font: fontName, size: 16, color: '64748B' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: fontName, size: 16, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children: elements,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  await triggerBrowserDownload(blob, targetFilename);
}

/**
 * Ekspor naskah TELAAHAN STAF resmi ke PDF A4 Portrait siap cetak & tanda tangan
 * Margin dinas: Kiri 30mm, Kanan 20mm, Atas 25mm, Bawah 22mm.
 */
export async function exportTelaahanStafToPdf(
  markdownContent: string,
  options: TelaahanStafExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'Telaahan_Staf_ADHI.pdf';
  const targetFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const pdfFont: 'helvetica' | 'times' = options.fontFamily === 'times' ? 'times' : 'helvetica';
  const parsed = parseTelaahanStafMarkdown(markdownContent);
  const logoAsset = await loadLogoAsset(options.logoUrl);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 30;
  const marginRight = 20;
  const marginTop = 24;
  const marginBottom = 20;
  const usableWidth = pageWidth - marginLeft - marginRight;

  let yCursor = marginTop;

  const ensureSpace = (needed: number) => {
    if (yCursor + needed > pageHeight - marginBottom) {
      doc.addPage();
      yCursor = marginTop;
    }
  };

  if (logoAsset) {
    try {
      const sz = 24;
      doc.addImage(logoAsset.dataUrl, 'PNG', (pageWidth - sz) / 2, 12, sz, sz);
      yCursor = 42;
    } catch {
      yCursor = marginTop;
    }
  }

  // Judul TELAAHAN STAF rata tengah kapital tebal
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text('TELAAHAN STAF', pageWidth / 2, yCursor, { align: 'center' });
  yCursor += 8;

  // Tabel Identitas Naskah tanpa garis
  if (parsed.identityRows.length > 0) {
    autoTable(doc, {
      startY: yCursor,
      body: parsed.identityRows.map((r) => [
        sanitizePdfText(r.label),
        ':',
        sanitizePdfText(r.value),
      ]),
      theme: 'plain',
      margin: { left: marginLeft, right: marginRight },
      styles: {
        font: pdfFont,
        fontSize: 10,
        cellPadding: { top: 1.0, bottom: 1.0, left: 0, right: 1.0 },
        textColor: [15, 23, 42],
        valign: 'top',
      },
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 4, fontStyle: 'bold', halign: 'center' },
        2: { cellWidth: usableWidth - 38 },
      },
    });
    const finalIdY = (doc as any).lastAutoTable?.finalY;
    yCursor = (typeof finalIdY === 'number' ? finalIdY : yCursor + 20) + 3;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.line(marginLeft, yCursor, pageWidth - marginRight, yCursor);
    yCursor += 6;
  }

  const renderLines = (linesArr: string[], isAppendix = false) => {
    const baseSize = isAppendix ? 9.0 : pdfFont === 'times' ? 10.6 : 9.8;
    const lineStep = isAppendix ? 4.3 : 4.8;
    let idx = 0;

    while (idx < linesArr.length) {
      const trimmed = linesArr[idx].trim();
      if (!trimmed) {
        yCursor += 2.2;
        ensureSpace(4);
        idx++;
        continue;
      }

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const tblLines: string[] = [];
        while (idx < linesArr.length && linesArr[idx].trim().startsWith('|') && linesArr[idx].trim().endsWith('|')) {
          tblLines.push(linesArr[idx].trim());
          idx++;
        }
        const validRows = tblLines.filter((l) => !/^[\|\s\-:]+$/.test(l));
        if (validRows.length > 0) {
          const parsedTbl = validRows.map((r) => r.split('|').slice(1, -1).map((c) => c.trim()));
          ensureSpace(16);
          autoTable(doc, {
            startY: yCursor,
            head: [parsedTbl[0].map((c) => sanitizePdfText(stripMarkdownSymbols(c)))],
            body: parsedTbl.slice(1).map((row) =>
              row.map((cell) => {
                const risk = detectExportRiskBadge(cell);
                return risk ? risk.label : sanitizePdfText(stripMarkdownSymbols(cell.replace(/<br\s*\/?>/gi, '\n')));
              })
            ),
            showHead: 'everyPage',
            rowPageBreak: 'avoid',
            margin: { left: marginLeft, right: marginRight, top: marginTop, bottom: marginBottom },
            theme: 'grid',
            styles: {
              font: pdfFont,
              fontSize: 8.2,
              cellPadding: 2.0,
              textColor: [30, 41, 59],
              lineColor: [148, 163, 184],
              lineWidth: 0.25,
              valign: 'top',
            },
            headStyles: {
              fillColor: [15, 23, 42],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              halign: 'center',
            },
            didParseCell: (data) => {
              if (data.section === 'body') {
                const risk = detectExportRiskBadge(String(data.cell.raw || ''));
                if (risk) {
                  data.cell.styles.fillColor = risk.pdfFill;
                  data.cell.styles.textColor = risk.pdfText;
                  data.cell.styles.fontStyle = 'bold';
                  data.cell.styles.halign = 'center';
                }
              }
            },
          });
          const endY = (doc as any).lastAutoTable?.finalY;
          yCursor = typeof endY === 'number' ? endY + 4 : yCursor + 10;
          continue;
        }
      }

      if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        ensureSpace(4);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(marginLeft, yCursor, pageWidth - marginRight, yCursor);
        yCursor += 3.5;
        idx++;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        yCursor += 2.2;
        ensureSpace(16);
        doc.setFont(pdfFont, 'bold');
        doc.setFontSize(baseSize + 0.8);
        doc.setTextColor(15, 23, 42);
        const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
        for (const w of wrapped) {
          doc.text(w, marginLeft, yCursor);
          yCursor += lineStep + 0.3;
        }
        yCursor += 0.8;
        idx++;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        yCursor += 1.4;
        ensureSpace(12);
        doc.setFont(pdfFont, 'bold');
        doc.setFontSize(baseSize);
        doc.setTextColor(30, 41, 59);
        const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(trimmed)), usableWidth);
        for (const w of wrapped) {
          doc.text(w, marginLeft, yCursor);
          yCursor += lineStep;
        }
        idx++;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const cleanQ = sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^>\s*/, '')));
        if (cleanQ) {
          const wrapped = doc.splitTextToSize(cleanQ, usableWidth - 8);
          const boxH = wrapped.length * 4.2 + 3.0;
          ensureSpace(boxH + 2);
          doc.setFillColor(255, 251, 235);
          doc.rect(marginLeft, yCursor - 2.8, usableWidth, boxH, 'F');
          doc.setDrawColor(217, 119, 6);
          doc.setLineWidth(0.75);
          doc.line(marginLeft, yCursor - 2.8, marginLeft, yCursor - 2.8 + boxH);
          doc.setFont(pdfFont, 'normal');
          doc.setFontSize(baseSize - 0.8);
          doc.setTextColor(120, 53, 15);
          for (const w of wrapped) {
            doc.text(w, marginLeft + 4, yCursor);
            yCursor += 4.2;
          }
          yCursor += 2.2;
        }
        idx++;
        continue;
      }

      const numberedMatch = trimmed.match(/^(\d+\.|[a-zA-Z]\.)\s+(.*)$/);
      const isBullet = /^[\-\*\+]\s+/.test(trimmed);
      doc.setFont(pdfFont, 'normal');
      doc.setFontSize(baseSize);
      doc.setTextColor(15, 23, 42);

      const indent = numberedMatch || isBullet ? 5 : 0;
      const contentStr = isBullet
        ? `• ${sanitizePdfText(stripMarkdownSymbols(trimmed.replace(/^[\-\*\+]\s+/, '')))}`
        : numberedMatch
        ? `${numberedMatch[1]} ${sanitizePdfText(stripMarkdownSymbols(numberedMatch[2]))}`
        : sanitizePdfText(stripMarkdownSymbols(trimmed));

      const wrapped = doc.splitTextToSize(contentStr, usableWidth - indent);
      for (const w of wrapped) {
        ensureSpace(lineStep + 1);
        doc.text(w, marginLeft + indent, yCursor);
        yCursor += lineStep;
      }
      idx++;
    }
  };

  renderLines(parsed.bodyLines, false);

  // Blok Penandatanganan rata kanan (tidak terpotong antar halaman)
  if (parsed.signatureLines.length > 0) {
    const sigX = marginLeft + usableWidth * 0.52;
    const sigW = usableWidth * 0.48;
    const estimatedH = 38;
    ensureSpace(estimatedH);
    yCursor += 10;

    let gapAdded = false;
    for (const rawSigLine of parsed.signatureLines) {
      if (!rawSigLine) {
        if (!gapAdded) {
          yCursor += 16; // ruang tanda tangan basah/TTE
          gapAdded = true;
        }
        continue;
      }
      const isBold = rawSigLine.startsWith('**') && rawSigLine.endsWith('**');
      doc.setFont(pdfFont, isBold ? 'bold' : 'normal');
      doc.setFontSize(pdfFont === 'times' ? 10.5 : 9.8);
      doc.setTextColor(15, 23, 42);
      const wrapped = doc.splitTextToSize(sanitizePdfText(stripMarkdownSymbols(rawSigLine)), sigW);
      for (const w of wrapped) {
        doc.text(w, sigX, yCursor);
        yCursor += 4.6;
      }
    }
  }

  // Page Break otomatis sebelum Lampiran Referensi Sitasi
  if (parsed.appendixLines.length > 0) {
    doc.addPage();
    yCursor = marginTop;
    doc.setFont(pdfFont, 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Catatan: Halaman ini dipisahkan otomatis dari naskah penandatanganan resmi.',
      marginLeft,
      yCursor
    );
    yCursor += 6;
    renderLines(parsed.appendixLines, true);
  }

  // Penomoran halaman footer
  const totalPages = doc.getNumberOfPages();
  const label = options.footerLabel || 'Telaahan Staf — Permendagri No. 1/2023 & Perbup Badung No. 71/2024';
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont(pdfFont, 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${label} — Halaman ${p} dari ${totalPages}`, pageWidth / 2, pageHeight - 9, {
      align: 'center',
    });
  }

  doc.save(targetFilename);
}
