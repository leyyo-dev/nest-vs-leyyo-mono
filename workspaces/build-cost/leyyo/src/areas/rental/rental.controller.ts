import { Fqn, Inject } from '@leyyo/core';
import { HttpList } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../leyyo/namespace.ts';
import type { RentalIdDto } from './rental-id.dto.ts';
import type { RentalPatchDto } from './rental-patch.dto.ts';
import type { RentalQuery } from './rental-query.ts';
import { RentalApi } from './rental.api.ts';
import type { RentalRecord } from './rental.record.ts';
import { RentalService } from './rental.service.ts';
import type { NewRentalDto } from './new-rental.dto.ts';

/** Serves `RentalApi`, open to everyone. */
@Controller()
@Public()
@Fqn(FQN)
export class RentalController extends RentalApi {
  @Inject(RentalService)
  private accessor _rentals!: RentalService;

  /** `list` of `RentalApi`. */
  override list(input: RentalQuery): Promise<HttpList<RentalRecord>> {
    const rows = this._rentals.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return Promise.resolve(
      HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length }),
    );
  }

  /** `one` of `RentalApi`. */
  override one(input: RentalIdDto): Promise<RentalRecord> {
    return Promise.resolve(this._rentals.one(input.rentalId));
  }

  /** `create` of `RentalApi`. */
  override create(input: NewRentalDto): Promise<RentalRecord> {
    return Promise.resolve(this._rentals.create(input));
  }

  /** `update` of `RentalApi`. */
  override update(input: RentalPatchDto): Promise<RentalRecord> {
    return Promise.resolve(this._rentals.update(input));
  }

  /** `remove` of `RentalApi`. */
  override remove(input: RentalIdDto): Promise<void> {
    this._rentals.remove(input.rentalId);
    return Promise.resolve();
  }
}
