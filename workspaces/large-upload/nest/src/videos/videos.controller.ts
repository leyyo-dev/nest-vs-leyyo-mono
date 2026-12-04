import {
  Body,
  Controller,
  FileTypeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VideoFormDto } from './video-form.dto.ts';
import { CLIP_IN_MEMORY, CLIP_ON_DISK, IN_MEMORY, ON_DISK, VIDEO_TYPE } from './video-options.ts';
import { VideoShelfService, type VideoReceipt } from './video-shelf.service.ts';

/** The check of the memory routes: `FileTypeValidator` reads the magic numbers of the buffer. */
const checked = (): ParseFilePipe =>
  new ParseFilePipe({ validators: [new FileTypeValidator({ fileType: VIDEO_TYPE })] });

/** Ride videos, uploaded as one multipart form; each route keeps the file elsewhere meanwhile. */
@Controller('videos')
export class VideosController {
  constructor(private readonly shelf: VideoShelfService) {}

  /** The default of `FileInterceptor`: multer's memory storage, checked by `ParseFilePipe`. */
  @Post('memory')
  @UseInterceptors(FileInterceptor('video', IN_MEMORY))
  memory(
    @UploadedFile(checked()) video: Express.Multer.File,
    @Body() form: VideoFormDto,
  ): Promise<VideoReceipt> {
    return this.shelf.keep(video, form);
  }

  /** multer's disk storage with a file filter. */
  @Post('disk')
  @UseInterceptors(FileInterceptor('video', ON_DISK))
  disk(@UploadedFile() video: Express.Multer.File, @Body() form: VideoFormDto): VideoReceipt {
    return this.shelf.receiptOf(video, form);
  }

  /** A clip of at most 16 MiB on the memory storage. */
  @Post('clip-memory')
  @UseInterceptors(FileInterceptor('video', CLIP_IN_MEMORY))
  clipMemory(
    @UploadedFile(checked()) video: Express.Multer.File,
    @Body() form: VideoFormDto,
  ): Promise<VideoReceipt> {
    return this.shelf.keep(video, form);
  }

  /** A clip of at most 16 MiB on the disk storage. */
  @Post('clip')
  @UseInterceptors(FileInterceptor('video', CLIP_ON_DISK))
  clip(@UploadedFile() video: Express.Multer.File, @Body() form: VideoFormDto): VideoReceipt {
    return this.shelf.receiptOf(video, form);
  }
}
