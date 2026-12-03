import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import type { PhotoFormDto } from './photo-form.dto.ts';
import { PHOTO_DIR } from './photo-options.ts';

/** What the shop kept of a photo. */
export interface PhotoReceipt {
  /** The name of the file in the photo folder. */
  storedName: string;
  /** The file name the client sent. */
  clientName: string;
  type: string;
  size: number;
  /** Whether the handler got the file on disk. */
  isOnDisk: boolean;
  caption: string;
  position: number;
}

/** The photo folder of the shop. */
@Injectable()
export class PhotoShelfService {
  /** Writes a photo that multer kept in memory into the photo folder under a random name. */
  async keep(photo: Express.Multer.File, form: PhotoFormDto): Promise<PhotoReceipt> {
    const storedName = randomUUID();
    await writeFile(join(PHOTO_DIR, storedName), photo.buffer, { mode: 0o600 });
    return { ...this.receiptOf(photo, form), storedName };
  }

  /** The receipt of a photo that multer wrote into the photo folder itself. */
  receiptOf(photo: Express.Multer.File, form: PhotoFormDto): PhotoReceipt {
    return {
      storedName: photo.filename,
      clientName: photo.originalname,
      type: photo.mimetype,
      size: photo.size,
      // multer's disk storage sets `path`, its memory storage `buffer`.
      isOnDisk: typeof photo.path === 'string',
      caption: form.caption,
      position: form.position,
    };
  }
}
