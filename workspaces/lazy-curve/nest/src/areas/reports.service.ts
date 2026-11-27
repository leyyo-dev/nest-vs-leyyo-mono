import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

/** The monthly rentals report, as a PDF made with PDFKit. */
@Injectable()
export class ReportsService {
  /** The report of `month` (`2026-11`), built in memory. */
  async monthly(month: string): Promise<string> {
    const doc = new PDFDocument();
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    const done = new Promise<void>((resolve) =>
      doc.on('end', () => {
        resolve();
      }),
    );
    doc.text(`Velo rentals, ${month}`);
    doc.end();
    await done;
    return `report of ${month}: ${String(Buffer.concat(chunks).length)} bytes of PDF`;
  }
}
