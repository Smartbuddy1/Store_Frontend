import logoUrl from '../assets/new_logo.png';

export function loadPdfLogo() {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = logoUrl;
  });
}

function formatTimestamp(date) {
  const pad = value => String(value).padStart(2, '0');
  const day = [pad(date.getDate()), pad(date.getMonth() + 1), date.getFullYear()].join('-');
  const hours = date.getHours();
  return `${day} ${pad(hours % 12 || 12)}:${pad(date.getMinutes())} ${hours >= 12 ? 'PM' : 'AM'}`;
}

// Run once after all tables and signature pages exist, including pages shared by two tables.
export function finishPdf(doc, logo, drawHeader) {
  const total = doc.getNumberOfPages();
  const generatedAt = formatTimestamp(new Date());
  const margin = 14;

  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();
    drawHeader?.();

    if (logo) {
      const w = 110;
      const h = w * logo.height / logo.width;
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.05 }));
      doc.addImage(logo, 'PNG', (width - w) / 2, (height - h) / 2, w, h, 'aarya-logo');
      doc.restoreGraphicsState();
    }

    const y = height - 15;
    const right = width - margin;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(margin, y, right, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text('AARYA INNOVTECH PVT. LTD. CIN: U29305MH2019PTC327551 | +91 9359604384 | https://aaryainnovtech.com/', margin, y + 5);
    doc.text('Nashik Office: Flat No.4A, Sayali Darshan A-Wing, Makhamalabad Road, Nashik-422003.', margin, y + 9);
    doc.text(`Page ${page} of ${total}`, right, y + 5, { align: 'right' });
    doc.text(`Generated on: ${generatedAt}`, right, y + 9, { align: 'right' });
  }
}
