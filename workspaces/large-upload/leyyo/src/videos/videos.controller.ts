import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller, UploadStorage } from '@leyyo/server';
import { ClipFormDto } from './clip-form.dto.ts';
import { VideoFormDto } from './video-form.dto.ts';
import { VideoReceiptDto, type VideoReceipt } from './video-receipt.dto.ts';
import { VideoShelf } from './video-shelf.ts';

/** Ride videos, uploaded as one multipart form; each route keeps the file elsewhere meanwhile. */
@Controller({ path: '/videos' })
@Public()
export class VideosController {
  @Inject(VideoShelf)
  private accessor _shelf!: VideoShelf;

  /** The default: the file is in memory until the handler writes it. */
  @Post('/memory')
  @Input(VideoFormDto)
  @Output(VideoReceiptDto)
  memory(input: VideoFormDto): Promise<VideoReceipt> {
    return this._shelf.keep(input);
  }

  /** The file is written to a temp file as it is read; the handler moves it. */
  @Post('/temp')
  @UploadStorage('temp')
  @Input(VideoFormDto)
  @Output(VideoReceiptDto)
  temp(input: VideoFormDto): Promise<VideoReceipt> {
    return this._shelf.keep(input);
  }

  /** The file stays in memory up to 1 MiB and goes to a temp file past it. */
  @Post('/spill')
  @UploadStorage({ spillBytes: 1_048_576 })
  @Input(VideoFormDto)
  @Output(VideoReceiptDto)
  spill(input: VideoFormDto): Promise<VideoReceipt> {
    return this._shelf.keep(input);
  }

  /** A clip: the field has a size limit of 16 MiB, far below a ride video. */
  @Post('/clip')
  @UploadStorage('temp')
  @Input(ClipFormDto)
  @Output(VideoReceiptDto)
  clip(input: ClipFormDto): Promise<VideoReceipt> {
    return this._shelf.keep(input);
  }

  /** The handler reads the magic bytes of the temp file before it keeps it. */
  @Post('/checked')
  @UploadStorage('temp')
  @Input(VideoFormDto)
  @Output(VideoReceiptDto)
  checked(input: VideoFormDto): Promise<VideoReceipt> {
    return this._shelf.keepChecked(input);
  }
}
