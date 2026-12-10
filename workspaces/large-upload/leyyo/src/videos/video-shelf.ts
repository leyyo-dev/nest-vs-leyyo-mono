import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { config, Injectable } from '@leyyo/core';
import type { UploadedFile } from '@leyyo/server';
import { ShopConfig } from '../shop/shop.config.ts';
import type { VideoForm } from './video-form.dto.ts';
import type { VideoReceipt } from './video-receipt.dto.ts';

/** The video folder of the shop. */
@Injectable()
export class VideoShelf {
  /** Keeps the video of a form in the video folder under a random name. */
  async keep(form: VideoForm): Promise<VideoReceipt> {
    const file = form.video as UploadedFile;
    const isOnDisk = file.path !== undefined;
    const storedName = randomUUID();
    await file.moveTo(join(config.get(ShopConfig).videoDir, storedName));
    return { storedName, type: file.type, size: file.size, isOnDisk, title: form.title };
  }
}
