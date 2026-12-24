import {
  Body,
  Controller,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PhotoFormDto } from './photo-form.dto.ts';
import {
  IN_MEMORY,
  ON_DISK,
  ON_DISK_CLIENT_NAME,
  ON_DISK_UNCHECKED,
  PHOTO_TYPE,
} from './photo-options.ts';
import { PhotoShelfService, type PhotoReceipt } from './photo-shelf.service.ts';

/** The largest thumbnail: 4 MiB. */
const THUMBNAIL_LIMIT_BYTES = 4 * 1024 * 1024;

/** Photos of bikes, uploaded as a multipart form; each route keeps the file elsewhere meanwhile. */
@Controller('photos')
export class PhotosController {
  constructor(private readonly shelf: PhotoShelfService) {}

  /** The default of `FileInterceptor`: multer's memory storage, checked by `ParseFilePipe`. */
  @Post('memory')
  @UseInterceptors(FileInterceptor('photo', IN_MEMORY))
  memory(
    @UploadedFile(
      new ParseFilePipe({ validators: [new FileTypeValidator({ fileType: PHOTO_TYPE })] }),
    )
    photo: Express.Multer.File,
    @Body() form: PhotoFormDto,
  ): Promise<PhotoReceipt> {
    return this.shelf.keep(photo, form);
  }

  /** multer's disk storage with a file filter. */
  @Post('disk')
  @UseInterceptors(FileInterceptor('photo', ON_DISK))
  disk(@UploadedFile() photo: Express.Multer.File, @Body() form: PhotoFormDto): PhotoReceipt {
    return this.shelf.receiptOf(photo, form);
  }

  /** The same disk storage with the one-line `new ParseFilePipe()` of the docs: the file is required. */
  @Post('disk-required')
  @UseInterceptors(FileInterceptor('photo', ON_DISK))
  diskRequired(
    @UploadedFile(new ParseFilePipe()) photo: Express.Multer.File,
    @Body() form: PhotoFormDto,
  ): PhotoReceipt {
    return this.shelf.receiptOf(photo, form);
  }

  /** The developer keeps the file under the name the client sent. */
  @Post('client-name')
  @UseInterceptors(FileInterceptor('photo', ON_DISK_CLIENT_NAME))
  clientName(@UploadedFile() photo: Express.Multer.File, @Body() form: PhotoFormDto): PhotoReceipt {
    return this.shelf.receiptOf(photo, form);
  }

  /** A thumbnail on disk storage, checked by the validators of the documentation. */
  @Post('thumbnail')
  @UseInterceptors(FileInterceptor('photo', ON_DISK_UNCHECKED))
  thumbnail(
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: THUMBNAIL_LIMIT_BYTES })],
      }),
    )
    photo: Express.Multer.File,
    @Body() form: PhotoFormDto,
  ): PhotoReceipt {
    return this.shelf.receiptOf(photo, form);
  }

  /** The same with the file type validator of the documentation next to the disk storage. */
  @Post('thumbnail-typed')
  @UseInterceptors(FileInterceptor('photo', ON_DISK_UNCHECKED))
  thumbnailTyped(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: THUMBNAIL_LIMIT_BYTES }),
          new FileTypeValidator({ fileType: PHOTO_TYPE }),
        ],
      }),
    )
    photo: Express.Multer.File,
    @Body() form: PhotoFormDto,
  ): PhotoReceipt {
    return this.shelf.receiptOf(photo, form);
  }
}
