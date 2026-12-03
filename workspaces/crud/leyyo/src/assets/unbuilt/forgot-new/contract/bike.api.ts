import { Fqn, Input, NotFoundError, Output } from '@leyyo/core';
import { contract, Delete, Get, HttpApi, HttpList, Patch, Post, Throws } from '@leyyo/common-http';
import { FQN } from '../../../../shop/namespace.ts';
import { BikeIdDto } from './bike-id.dto.ts';
import { BikePatchDto } from './bike-patch.dto.ts';
import { BikeQuery } from './bike-query.ts';
import { BikeDto } from './bike.dto.ts';
import { NewBikeDto } from './new-bike.dto.ts';

/** The HTTP API of the bikes: `/bikes`. */
@HttpApi('/bikes')
@Fqn(FQN)
export class BikeApi {
  /** The bikes, a page of them. */
  @Get()
  @Input(BikeQuery)
  @Output(HttpList.type(BikeDto))
  list(input: BikeQuery): Promise<HttpList<BikeDto>> {
    return contract(input);
  }

  /** One bike. */
  @Get('/:bikeId')
  @Input(BikeIdDto)
  @Output(BikeDto)
  @Throws(NotFoundError)
  one(input: BikeIdDto): Promise<BikeDto> {
    return contract(input);
  }

  /** Adds a bike. */
  @Post()
  @Input(NewBikeDto)
  @Output(BikeDto)
  create(input: NewBikeDto): Promise<BikeDto> {
    return contract(input);
  }

  /** Changes the given fields of a bike. */
  @Patch('/:bikeId')
  @Input(BikePatchDto)
  @Output(BikeDto)
  @Throws(NotFoundError)
  update(input: BikePatchDto): Promise<BikeDto> {
    return contract(input);
  }

  /** Removes a bike. */
  @Delete('/:bikeId')
  @Input(BikeIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: BikeIdDto): Promise<void> {
    return contract(input);
  }
}
