import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller, UploadStorage } from '@leyyo/server';
import { PhotoFormDto } from './photo-form.dto.ts';
import { PhotoReceiptDto, type PhotoReceipt } from './photo-receipt.dto.ts';
import { PhotoShelf } from './photo-shelf.ts';
import { ThumbnailFormDto } from './thumbnail-form.dto.ts';

/** Photos of bikes, uploaded as a multipart form; each route keeps the file elsewhere meanwhile. */
@Controller({ path: '/photos' })
@Public()
export class PhotosController {
  @Inject(PhotoShelf)
  private accessor _shelf!: PhotoShelf;

  /** The default: the file is in memory until the handler writes it. */
  @Post('/memory')
  @Input(PhotoFormDto)
  @Output(PhotoReceiptDto)
  memory(input: PhotoFormDto): Promise<PhotoReceipt> {
    return this._shelf.keep(input);
  }

  /** The file is written to a temp file as it is read; the handler moves it. */
  @Post('/disk')
  @UploadStorage('temp')
  @Input(PhotoFormDto)
  @Output(PhotoReceiptDto)
  disk(input: PhotoFormDto): Promise<PhotoReceipt> {
    return this._shelf.keep(input);
  }

  /** The file stays in memory up to 1 MiB and goes to a temp file past it. */
  @Post('/spill')
  @UploadStorage({ spillBytes: 1_048_576 })
  @Input(PhotoFormDto)
  @Output(PhotoReceiptDto)
  spill(input: PhotoFormDto): Promise<PhotoReceipt> {
    return this._shelf.keep(input);
  }

  /** The developer keeps the file under the name the client sent. */
  @Post('/client-name')
  @UploadStorage('temp')
  @Input(PhotoFormDto)
  @Output(PhotoReceiptDto)
  clientName(input: PhotoFormDto): Promise<PhotoReceipt> {
    return this._shelf.keep(input, input.photo.name);
  }

  /** A thumbnail: the field has a size limit of its own, below the form's. */
  @Post('/thumbnail')
  @UploadStorage('temp')
  @Input(ThumbnailFormDto)
  @Output(PhotoReceiptDto)
  thumbnail(input: ThumbnailFormDto): Promise<PhotoReceipt> {
    return this._shelf.keep(input);
  }
}
