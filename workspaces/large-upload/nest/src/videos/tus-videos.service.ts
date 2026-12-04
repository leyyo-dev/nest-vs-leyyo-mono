import { Injectable, UnsupportedMediaTypeException } from '@nestjs/common';
import { FileStore } from '@tus/file-store';
import { Server, type Upload } from '@tus/server';
import { CLIP_LIMIT_BYTES, VIDEO_TYPE } from './video-options.ts';
import type { VideoReceipt } from './video-shelf.service.ts';

/** The folder of the videos sent in chunks, and of their `.json` records (`SHOP_TUS_DIR`). */
const TUS_DIR = process.env['SHOP_TUS_DIR'] ?? 'tus';
const REFUSED = 'Only MP4 videos and PNG posters are taken';
/** The largest video uploaded in chunks: 2 GiB. */
const VIDEO_LIMIT_BYTES = 2 * 1024 * 1024 * 1024;

/** The tus servers of the shop: one path per size limit, both on the file store of tus. */
@Injectable()
export class TusVideosService {
  /** Ride videos of up to 2 GiB. */
  readonly videos = this.serverOf('/videos/tus', VIDEO_LIMIT_BYTES);
  /** Clips of at most 16 MiB. */
  readonly clips = this.serverOf('/videos/clip-tus', CLIP_LIMIT_BYTES);

  private serverOf(path: string, maxSize: number): Server {
    return new Server({
      path,
      maxSize,
      relativeLocation: true,
      datastore: new FileStore({ directory: TUS_DIR }),
      // The declared type is all a creation knows; tus has no check of the content.
      onUploadCreate: (_req, upload) => {
        if (!VIDEO_TYPE.test(upload.metadata?.['filetype'] ?? '')) {
          // tus answers a refused creation from the `status_code` and `body` of what was thrown.
          throw Object.assign(new UnsupportedMediaTypeException(REFUSED), {
            status_code: 415,
            body: REFUSED,
          });
        }
        return Promise.resolve({});
      },
      // The answer of the last chunk is the receipt, as the form routes answer it.
      onUploadFinish: (_req, upload) =>
        Promise.resolve({
          status_code: 200,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.receiptOf(upload)),
        }),
    });
  }

  private receiptOf(upload: Upload): VideoReceipt {
    return {
      storedName: upload.id,
      type: upload.metadata?.['filetype'] ?? '',
      size: upload.size ?? 0,
      isOnDisk: true,
      title: upload.metadata?.['title'] ?? '',
    };
  }
}
