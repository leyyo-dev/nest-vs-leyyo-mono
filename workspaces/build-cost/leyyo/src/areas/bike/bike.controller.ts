import { Fqn, Inject } from '@leyyo/core';
import { HttpList } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../../leyyo/namespace.ts';
import type { BikeIdDto } from './bike-id.dto.ts';
import type { BikePatchDto } from './bike-patch.dto.ts';
import type { BikeQuery } from './bike-query.ts';
import { BikeApi } from './bike.api.ts';
import type { BikeRecord } from './bike.record.ts';
import { BikeService } from './bike.service.ts';
import type { NewBikeDto } from './new-bike.dto.ts';

/** Serves `BikeApi`, open to everyone. */
@Controller()
@Public()
@Fqn(FQN)
export class BikeController extends BikeApi {
  @Inject(BikeService)
  private accessor _bikes!: BikeService;

  /** `list` of `BikeApi`. */
  override list(input: BikeQuery): Promise<HttpList<BikeRecord>> {
    const rows = this._bikes.list();
    const items = rows.slice(input.offset, input.offset + input.limit);
    return Promise.resolve(
      HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length }),
    );
  }

  /** `one` of `BikeApi`. */
  override one(input: BikeIdDto): Promise<BikeRecord> {
    return Promise.resolve(this._bikes.one(input.bikeId));
  }

  /** `create` of `BikeApi`. */
  override create(input: NewBikeDto): Promise<BikeRecord> {
    return Promise.resolve(this._bikes.create(input));
  }

  /** `update` of `BikeApi`. */
  override update(input: BikePatchDto): Promise<BikeRecord> {
    return Promise.resolve(this._bikes.update(input));
  }

  /** `remove` of `BikeApi`. */
  override remove(input: BikeIdDto): Promise<void> {
    this._bikes.remove(input.bikeId);
    return Promise.resolve();
  }
}
