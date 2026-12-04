import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { diskStorage } from 'multer';

/** The folder of the videos the shop keeps (`SHOP_VIDEO_DIR`). */
export const VIDEO_DIR = process.env['SHOP_VIDEO_DIR'] ?? 'videos';
/** The media types a ride video (or its poster) may have. */
export const VIDEO_TYPE = /^(video\/mp4|image\/png)$/;
/** The largest clip: 16 MiB. */
export const CLIP_LIMIT_BYTES = 16 * 1024 * 1024;

/** One video of at most 2 GiB and at most ten text fields. */
const LIMITS = { fileSize: 2 * 1024 * 1024 * 1024, files: 1, fields: 10 };
const CLIP_LIMITS = { ...LIMITS, fileSize: CLIP_LIMIT_BYTES };

/** Takes a file by the media type its part declares. */
const fileFilter: MulterOptions['fileFilter'] = (_req, file, callback) => {
  if (VIDEO_TYPE.test(file.mimetype)) {
    callback(null, true);
    return;
  }
  callback(new UnsupportedMediaTypeException('Only MP4 videos and PNG posters are taken'), false);
};

/** multer's default storage: the file is a `Buffer` in memory. */
export const IN_MEMORY: MulterOptions = { limits: LIMITS };

/** multer's disk storage: the file is written into the video folder under a random name. */
export const ON_DISK: MulterOptions = {
  storage: diskStorage({ destination: VIDEO_DIR }),
  limits: LIMITS,
  fileFilter,
};

/** A clip in memory: the stream is cut at 16 MiB. */
export const CLIP_IN_MEMORY: MulterOptions = { limits: CLIP_LIMITS };

/** A clip on disk: the stream is cut at 16 MiB. */
export const CLIP_ON_DISK: MulterOptions = {
  storage: diskStorage({ destination: VIDEO_DIR }),
  limits: CLIP_LIMITS,
  fileFilter,
};
