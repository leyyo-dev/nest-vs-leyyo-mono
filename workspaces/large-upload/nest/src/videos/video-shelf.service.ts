import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import type { VideoFormDto } from './video-form.dto.ts';
import { VIDEO_DIR } from './video-options.ts';

/** What the shop kept of a video. */
export interface VideoReceipt {
  /** The name of the file in its folder. */
  storedName: string;
  type: string;
  size: number;
  /** Whether the handler got the file on disk. */
  isOnDisk: boolean;
  title: string;
}

/** The video folder of the shop. */
@Injectable()
export class VideoShelfService {
  /** Writes a video that multer kept in memory into the video folder under a random name. */
  async keep(video: Express.Multer.File, form: VideoFormDto): Promise<VideoReceipt> {
    const storedName = randomUUID();
    await writeFile(join(VIDEO_DIR, storedName), video.buffer, { mode: 0o600 });
    return { ...this.receiptOf(video, form), storedName };
  }

  /** The receipt of a video that multer wrote into the video folder itself. */
  receiptOf(video: Express.Multer.File, form: VideoFormDto): VideoReceipt {
    return {
      storedName: video.filename,
      type: video.mimetype,
      size: video.size,
      // multer's disk storage sets `path`, its memory storage `buffer`.
      isOnDisk: typeof video.path === 'string',
      title: form.title,
    };
  }
}
