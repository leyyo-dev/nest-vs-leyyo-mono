import { Injectable } from '@nestjs/common';
import { gzipSync, strToU8 } from 'fflate';

/** Backups of the rentals, compressed with fflate. */
@Injectable()
export class BackupsService {
  /** The rentals of a day, gzipped in memory. */
  pack(): string {
    const packed = gzipSync(strToU8(JSON.stringify({ rentals: [1, 2, 3] })));
    return `${String(packed.byteLength)} bytes of gzip`;
  }
}
