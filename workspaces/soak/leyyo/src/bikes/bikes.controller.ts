import { Inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Get, HttpList, httpListFilter, PageQuery, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeShelf } from './bike-shelf.ts';
import { BikeDto, BikeIdInput, NewBikeDto, type Bike } from './bike.dto.ts';

/** The bikes over HTTP: a list, a read and a validated write. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikeShelf)
  private accessor _shelf!: BikeShelf;

  /** A page of the bikes (`limit`, `offset`). */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(BikeDto))
  list(input: PageQuery): HttpList<Bike> {
    return httpListFilter.page(this._shelf.all(), input);
  }

  /** One bike; 404 when the shelf has none with the id. */
  @Get('/:bikeId')
  @Input(BikeIdInput)
  @Output(BikeDto)
  read(input: BikeIdInput): Bike {
    const bike = this._shelf.find(input.bikeId);
    if (bike === undefined) {
      throw new NotFoundError({ entity: 'bike', id: input.bikeId });
    }
    return bike;
  }

  /** Puts a bike on the shelf; 422 when a field breaks its rule. */
  @Post()
  @Input(NewBikeDto)
  @Output(BikeDto)
  add(input: NewBikeDto): Bike {
    return this._shelf.add(input);
  }
}
