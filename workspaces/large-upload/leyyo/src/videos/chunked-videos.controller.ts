import { Output } from '@leyyo/core';
import { ChunkedUpload, type ChunkedFile } from '@leyyo/file-chunked';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CLIP_LIMIT_BYTES } from './clip-form.dto.ts';
import { VideoContent } from './video-content.ts';
import { VideoReceiptDto, type VideoReceipt } from './video-receipt.dto.ts';
import { VideoStart } from './video-start.ts';

/** The largest chunk of an upload, the body of one PATCH: 8 MiB. */
export const CHUNK_BYTES = 8 * 1024 * 1024;
/** The largest video uploaded in chunks: 2 GiB. */
const VIDEO_LIMIT_BYTES = 2 * 1024 * 1024 * 1024;
const RULES = { declared: VideoStart, content: VideoContent };

/** What the shop kept of a finished chunked upload: the object of the bucket. */
const receiptOf = (file: ChunkedFile): VideoReceipt => ({
  storedName: file.key ?? file.uploadId,
  type: file.mediaType,
  size: file.sizeBytes,
  isOnDisk: true,
  title: file.metadata['title'] ?? file.name ?? file.uploadId,
});

/** Ride videos uploaded in chunks by the tus protocol; the finished file is in the bucket. */
@Controller({ path: '/videos' })
@Public()
export class ChunkedVideosController {
  /** A ride video of up to 2 GiB, in chunks of at most 8 MiB. */
  @ChunkedUpload({
    path: '/chunked',
    chunkSizeBytes: CHUNK_BYTES,
    maxSizeBytes: VIDEO_LIMIT_BYTES,
    rules: RULES,
  })
  @Output(VideoReceiptDto)
  uploaded(file: ChunkedFile): VideoReceipt {
    return receiptOf(file);
  }

  /** A clip of at most 16 MiB, in chunks. */
  @ChunkedUpload({
    path: '/clip-chunked',
    chunkSizeBytes: CHUNK_BYTES,
    maxSizeBytes: CLIP_LIMIT_BYTES,
    rules: RULES,
  })
  @Output(VideoReceiptDto)
  clipUploaded(file: ChunkedFile): VideoReceipt {
    return receiptOf(file);
  }
}
