import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { config, Injectable } from '@leyyo/core';
import type { UploadedFile } from '@leyyo/server';
import { ShopConfig } from '../shop/shop.config.ts';
import type { PhotoForm } from './photo-form.dto.ts';
import type { PhotoReceipt } from './photo-receipt.dto.ts';

/** The photo folder of the shop. */
@Injectable()
export class PhotoShelf {
  /**
   * Keeps the photo of a form in the photo folder.
   * @param form - The form as the route read it.
   * @param storedName - The name of the file in the folder; a random one by default.
   */
  async keep(form: PhotoForm, storedName: string = randomUUID()): Promise<PhotoReceipt> {
    const file = form.photo as UploadedFile;
    const isOnDisk = file.path !== undefined;
    await file.moveTo(join(config.get(ShopConfig).photoDir, storedName));
    return {
      storedName,
      clientName: file.name,
      type: file.type,
      size: file.size,
      isOnDisk,
      caption: form.caption,
      position: form.position,
    };
  }
}
