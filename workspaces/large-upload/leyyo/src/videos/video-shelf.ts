import { randomUUID } from 'node:crypto';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { config, Injectable } from '@leyyo/core';
import { fileProber } from '@leyyo/file-probe';
import type { UploadedFile } from '@leyyo/server';
import { ShopConfig } from '../shop/shop.config.ts';
import { VideoContent } from './video-content.ts';
import type { VideoForm } from './video-form.dto.ts';
import type { VideoReceipt } from './video-receipt.dto.ts';

/** The video folder of the shop. */
@Injectable()
export class VideoShelf {
  /** Keeps the video of a form in the video folder under a random name. */
  async keep(form: VideoForm, type: string = form.video.type): Promise<VideoReceipt> {
    const file = form.video as UploadedFile;
    const isOnDisk = file.path !== undefined;
    const storedName = randomUUID();
    await file.moveTo(join(config.get(ShopConfig).videoDir, storedName));
    return { storedName, type, size: file.size, isOnDisk, title: form.title };
  }

  /**
   * Checks the content of a video in a temp file against `VideoContent`, by its magic bytes
   * (`@leyyo/file-probe`), then keeps it under the type its content shows.
   */
  async keepChecked(form: VideoForm): Promise<VideoReceipt> {
    const file = form.video as UploadedFile;
    const head = new Uint8Array(Math.min(file.size, fileProber.headBytes));
    if (file.path !== undefined) {
      const handle = await open(file.path);
      try {
        await handle.read(head, 0, head.length, 0);
      } finally {
        await handle.close();
      }
    }
    const content = await fileProber.check<VideoContent>(VideoContent, {
      head,
      sizeBytes: file.size,
    });
    return this.keep(form, fileProber.storedType(file.type, content.mediaType));
  }
}
