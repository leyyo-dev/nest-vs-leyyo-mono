import { Fqn, Input, NotFoundError, Output } from '@leyyo/core';
import { contract, Delete, Get, HttpApi, HttpList, Patch, Post, Throws } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';
import { RentalIdDto } from './rental-id.dto.ts';
import { RentalPatchDto } from './rental-patch.dto.ts';
import { RentalQuery } from './rental-query.ts';
import { RentalDto } from './rental.dto.ts';
import { NewRentalDto } from './new-rental.dto.ts';

/** The HTTP API of the rentals: `/rentals`. */
@HttpApi('/rentals')
@Fqn(FQN)
export class RentalApi {
  /** The rentals, a page of them. */
  @Get()
  @Input(RentalQuery)
  @Output(HttpList.type(RentalDto))
  list(input: RentalQuery): Promise<HttpList<RentalDto>> {
    return contract(input);
  }

  /** One rental. */
  @Get('/:rentalId')
  @Input(RentalIdDto)
  @Output(RentalDto)
  @Throws(NotFoundError)
  one(input: RentalIdDto): Promise<RentalDto> {
    return contract(input);
  }

  /** Adds a rental. */
  @Post()
  @Input(NewRentalDto)
  @Output(RentalDto)
  create(input: NewRentalDto): Promise<RentalDto> {
    return contract(input);
  }

  /** Changes the given fields of a rental. */
  @Patch('/:rentalId')
  @Input(RentalPatchDto)
  @Output(RentalDto)
  @Throws(NotFoundError)
  update(input: RentalPatchDto): Promise<RentalDto> {
    return contract(input);
  }

  /** Removes a rental. */
  @Delete('/:rentalId')
  @Input(RentalIdDto)
  @Output('undefined')
  @Throws(NotFoundError)
  remove(input: RentalIdDto): Promise<void> {
    return contract(input);
  }
}
