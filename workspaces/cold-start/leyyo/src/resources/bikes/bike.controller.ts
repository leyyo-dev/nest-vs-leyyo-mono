import { Fqn, inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Delete, Get, HttpList, PageQuery, Patch, Post, Throws } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../shop/namespace.ts';
import { BikeIdDto } from './bike-id.dto.ts';
import { BikePatchDto } from './bike-patch.dto.ts';
import { BikeDto } from './bike.dto.ts';
import type { BikeRecord } from './bike.record.ts';
import { BikeService } from './bike.service.ts';
import { NewBikeDto } from './new-bike.dto.ts';

/** The HTTP API of the bikes: `/bikes`. */
@Controller({ path: '/bikes' })
@Fqn(FQN)
@Public()
export class BikeController {
  private readonly _bikes = inject(BikeService);

  /** The bikes, a page of them. */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BikeDto))
  list(input: PageQuery): HttpList<BikeRecord> {
    const rows = this._bikes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length });
  }

  /** One bike. */
  @Get('/:bikeId')
  @Input(BikeIdDto)
  @Output(BikeDto)
  @Throws(NotFoundError)
  one(input: BikeIdDto): BikeRecord {
    return this._bikes.one(input.bikeId);
  }

  /** Adds a bike. */
  @Post()
  @Input(NewBikeDto)
  @Output(BikeDto)
  create(input: NewBikeDto): BikeRecord {
    return this._bikes.create(input);
  }

  /** Changes the given fields of a bike. */
  @Patch('/:bikeId')
  @Input(BikePatchDto)
  @Output(BikeDto)
  @Throws(NotFoundError)
  update(input: BikePatchDto): BikeRecord {
    return this._bikes.update(input);
  }

  /** Removes a bike. */
  @Delete('/:bikeId')
  @Input(BikeIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BikeIdDto): void {
    this._bikes.remove(input.bikeId);
  }
}
