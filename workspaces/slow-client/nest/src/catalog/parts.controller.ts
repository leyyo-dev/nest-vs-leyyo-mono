import { Readable } from 'node:stream';
import {
  ClassSerializerInterceptor,
  Controller,
  Get,
  StreamableFile,
  UseInterceptors,
} from '@nestjs/common';
import { LabeledPart } from './labeled-part.ts';
import { PartShelfService } from './part-shelf.service.ts';
import type { Part } from './part.ts';

/**
 * The catalog of parts: a short list, the whole catalog in one answer, the same serialized by
 * class-transformer, and the same as a stream.
 */
@Controller('parts')
export class PartsController {
  constructor(private readonly shelf: PartShelfService) {}

  /** The first three parts: the normal request of the scenarios. */
  @Get('top')
  top(): Part[] {
    return this.shelf.all().slice(0, 3);
  }

  /** The whole catalog as one JSON answer, about 11 MB. */
  @Get()
  list(): Part[] {
    return this.shelf.all();
  }

  /** The whole catalog in one answer as `LabeledPart` instances: every `sku` in lower case. */
  @Get('labeled')
  @UseInterceptors(ClassSerializerInterceptor)
  labeled(): LabeledPart[] {
    return this.shelf.labeled();
  }

  /** The whole catalog as a stream, one part per line (NDJSON), written as the client reads. */
  @Get('feed')
  feed(): StreamableFile {
    return new StreamableFile(Readable.from(this.lines()), { type: 'application/x-ndjson' });
  }

  private *lines(): Generator<string> {
    for (const part of this.shelf.all()) {
      yield `${JSON.stringify(part)}\n`;
    }
  }
}
