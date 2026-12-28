import { Fqn, Injectable } from '@leyyo/core';
import { gzipSync, strToU8 } from 'fflate';
import { FQN } from '../leyyo/namespace.ts';

/** Backups of the rentals, compressed with fflate. */
@Fqn(FQN)
@Injectable()
export class BackupsService {
  /** The rentals of a day, gzipped in memory. */
  pack(): string {
    const packed = gzipSync(strToU8(JSON.stringify({ rentals: [1, 2, 3] })));
    return `${String(packed.byteLength)} bytes of gzip`;
  }
}
