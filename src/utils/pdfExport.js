import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { finishPdf, loadPdfLogo } from './pdfBranding';

export const exportToPDF = async (title, tableColumn, tableRows, filename, multipleTables = null) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const img = await loadPdfLogo();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const logoMaxWidth = 32;
  const logoMaxHeight = 20;
  const logoScale = img?.width && img.height
    ? Math.min(logoMaxWidth / img.width, logoMaxHeight / img.height)
    : 0;
  const logoWidth = logoScale ? img.width * logoScale : 0;
  const logoHeight = logoScale ? img.height * logoScale : 0;
  const titleWidth = pageWidth - (margin * 2) - (logoWidth ? logoWidth + 8 : 0);
  const titleY = 20;

  doc.setFont('helvetica', 'bold');
  const normalizedTitle = String(title || 'Report').replace(/\s+/g, ' ').trim().toUpperCase();
  let titleFontSize = 17;
  let titleLines;
  do {
    doc.setFontSize(titleFontSize);
    titleLines = doc.splitTextToSize(normalizedTitle, titleWidth);
    if (titleLines.length <= 2 || titleFontSize <= 10) break;
    titleFontSize -= 1;
  } while (titleFontSize >= 10);
  const titleLineHeight = Math.max(4.5, titleFontSize * 0.42);
  const ruleY = Math.max(36, titleY + (titleLines.length - 1) * titleLineHeight + 7);
  const tableStartY = ruleY + 7;

  const drawHeader = () => {
    doc.setTextColor(16, 185, 129);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(titleFontSize);
    doc.text(titleLines, margin, titleY, { lineHeightFactor: 1.15, maxWidth: titleWidth });

    if (logoWidth) {
      const logoY = 12 + (logoMaxHeight - logoHeight) / 2;
      doc.addImage(img, 'PNG', pageWidth - margin - logoWidth, logoY, logoWidth, logoHeight, 'aarya-logo');
    }

    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.5);
    doc.line(margin, ruleY, pageWidth - margin, ruleY);
  };

  const tableStyles = {
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: tableColumn.length >= 8 ? 7 : 8.5,
      cellPadding: tableColumn.length >= 8 ? 1.8 : 2.2,
      overflow: 'linebreak',
      valign: 'middle',
      lineColor: [200, 200, 200],
      lineWidth: 0.2
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: 255,
      fontStyle: 'bold',
      overflow: 'linebreak'
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { top: tableStartY, bottom: 30, left: margin, right: margin },
    horizontalPageBreak: tableColumn.length >= 8,
    horizontalPageBreakRepeat: tableColumn.length >= 8 ? [0] : undefined,
    horizontalPageBreakBehaviour: 'afterAllRows'
  };

  if (multipleTables?.length) {
    let currentY = tableStartY;
    multipleTables.forEach((table, index) => {
      if (index > 0) currentY = doc.lastAutoTable.finalY + 12;
      const subtitle = String(table.subtitle || '');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      const subtitleLines = doc.splitTextToSize(subtitle, pageWidth - (margin * 2));
      const subtitleHeight = subtitleLines.length * 6;
      if (currentY + subtitleHeight + 20 > pageHeight - 30) {
        doc.addPage();
        currentY = tableStartY;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(subtitle.includes('LOW') ? 234 : 220, subtitle.includes('LOW') ? 179 : 38, subtitle.includes('LOW') ? 8 : 38);
      doc.text(subtitleLines, margin, currentY);
      doc.autoTable({
        head: [tableColumn],
        body: table.rows || [],
        startY: currentY + subtitleHeight + 3,
        ...tableStyles
      });
    });
  } else {
    doc.autoTable({
      head: [tableColumn],
      body: tableRows || [],
      startY: tableStartY,
      ...tableStyles
    });
  }

  const finalY = doc.lastAutoTable?.finalY || tableStartY;
  if (finalY + 30 > pageHeight - 30) {
    doc.addPage();
  }
  const signatureY = doc.internal.pageSize.getHeight() - 30;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.5);
  doc.line(20, signatureY, 70, signatureY);
  doc.text('System Administrator', 45, signatureY + 5, { align: 'center' });
  doc.line(pageWidth - 70, signatureY, pageWidth - 20, signatureY);
  doc.text('Authorized Signatory', pageWidth - 45, signatureY + 5, { align: 'center' });

  finishPdf(doc, img, drawHeader);
  doc.save(filename);
};
