import { Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import './labeled-part.dto.ts';
import { PartShelf } from './part-shelf.ts';
import { PartDto, type Part } from './part.dto.ts';

/**
 * The catalog of parts: a short list, the whole catalog in one answer, the same with a `response`
 * pipe on a field, and the same as a stream.
 */
@Controller({ path: '/parts' })
@Public()
export class PartsController {
  @Inject(PartShelf)
  private accessor _shelf!: PartShelf;

  /** The first three parts: the normal request of the scenarios. */
  @Get('/top')
  @Output('velo.shop.Part[]')
  top(): Part[] {
    return this._shelf.all().slice(0, 3);
  }

  /** The whole catalog as one JSON answer, about 11 MB. */
  @Get()
  @Output('velo.shop.Part[]')
  list(): Part[] {
    return this._shelf.all();
  }

  /** The whole catalog in one answer through `LabeledPartDto`: every `sku` in lower case. */
  @Get('/labeled')
  @Output('velo.shop.LabeledPart[]')
  labeled(): Part[] {
    return this._shelf.all();
  }

  /** The whole catalog as a stream, one part per line (NDJSON), written as the client reads. */
  @Get('/feed')
  @Output(PartDto)
  feed(): AsyncIterable<Part> {
    return this._read();
  }

  private async *_read(): AsyncGenerator<Part> {
    for (const part of this._shelf.all()) {
      yield await Promise.resolve(part);
    }
  }
}
