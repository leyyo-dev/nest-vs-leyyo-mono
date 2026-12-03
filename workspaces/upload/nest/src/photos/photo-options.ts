import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { diskStorage } from 'multer';

/** The folder of the photos the shop keeps (`SHOP_PHOTO_DIR`). */
export const PHOTO_DIR = process.env['SHOP_PHOTO_DIR'] ?? 'photos';

/** The media types a photo may have. */
export const PHOTO_TYPE = /^image\/(png|jpeg)$/;

/** One photo of at most 32 MiB and at most ten text fields. */
const LIMITS = { fileSize: 32 * 1024 * 1024, files: 1, fields: 10 };

/** multer's default storage: the file is a `Buffer` in memory. */
export const IN_MEMORY: MulterOptions = { limits: LIMITS };

/** multer's disk storage: the file is written into the photo folder under a random name. */
export const ON_DISK: MulterOptions = {
  storage: diskStorage({ destination: PHOTO_DIR }),
  limits: LIMITS,
  /** Takes a file by the media type its part declares. */
  fileFilter: (_req, file, callback) => {
    if (PHOTO_TYPE.test(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new UnsupportedMediaTypeException('Only PNG and JPEG photos are taken'), false);
  },
};

/** The disk storage with the name the client sent, as multer's README shows `filename`. */
export const ON_DISK_CLIENT_NAME: MulterOptions = {
  storage: diskStorage({
    destination: PHOTO_DIR,
    filename: (_req, file, callback) => {
      callback(null, file.originalname);
    },
  }),
  limits: LIMITS,
};

/** The disk storage alone: the route checks the file with `ParseFilePipe`. */
export const ON_DISK_UNCHECKED: MulterOptions = {
  storage: diskStorage({ destination: PHOTO_DIR }),
  limits: LIMITS,
};
