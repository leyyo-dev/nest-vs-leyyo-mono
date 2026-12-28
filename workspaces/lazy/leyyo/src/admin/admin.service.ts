import { Fqn, Injectable } from '@leyyo/core';
import ExcelJS from 'exceljs';
import { FQN } from '../leyyo/namespace.ts';

/** The back office: exports with ExcelJS. */
@Fqn(FQN)
@Injectable()
export class AdminService {
  /** The bikes as an xlsx workbook, built in memory. */
  async bikes(): Promise<string> {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Bikes');
    sheet.addRow(['id', 'model']);
    sheet.addRow([1, 'Velo City']);
    const buffer = await book.xlsx.writeBuffer();
    return `${String(buffer.byteLength)} bytes of xlsx`;
  }
}
