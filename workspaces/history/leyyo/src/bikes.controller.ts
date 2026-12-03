import { Inject, Input, Output } from '@leyyo/core';
import { Delete, Get, Patch, Post } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { BikeChangesDto, BikeIdDto, NewBikeDto } from './bike.dto.ts';
import { BikeRepo } from './bike.repo.ts';

/** The bikes of the shop; every route asks for a signed-in user. */
@Controller({ path: '/bikes' })
export class BikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** A new bike. */
  @Post()
  @Input(NewBikeDto)
  @Output('unknown')
  add(input: NewBikeDto): Promise<unknown> {
    const { model, price, frameNo, ownerEmail } = input;
    return this._bikes.insert({ model, price, frameNo, ownerEmail });
  }

  /** One bike, with the system fields of its record. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output('unknown')
  one(input: BikeIdDto): Promise<unknown> {
    return this._bikes.get(input.id);
  }

  /** Changes fields of a bike. */
  @Patch('/:id')
  @Input(BikeChangesDto)
  @Output('unknown')
  change(input: BikeChangesDto): Promise<unknown> {
    const { id, ...changes } = input;
    return this._bikes.update(id, changes);
  }

  /** Deletes a bike: the trash of the entity, its default. */
  @Delete('/:id')
  @Input(BikeIdDto)
  @Output('string')
  remove(input: BikeIdDto): Promise<string> {
    return this._bikes.trash(input.id);
  }
}
