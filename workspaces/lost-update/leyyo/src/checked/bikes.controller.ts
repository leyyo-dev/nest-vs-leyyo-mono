import { Inject, Input, Output } from '@leyyo/core';
import { Delete, Put } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeRow } from '../bikes/bike.dto.ts';
import { BikeRepo } from '../bikes/bike.repo.ts';
import { CheckedBikeDeleteDto, CheckedBikePutDto } from './checked-bike.dto.ts';
import { StaleBikeError } from './stale-bike.error.ts';

/** The bikes with an optimistic check written by hand: a write names the version it read. */
@Controller({ path: '/checked/bikes' })
@Public()
export class CheckedBikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** The whole bike, written only while it is at the version of the client. */
  @Put('/:id')
  @Input(CheckedBikePutDto)
  @Output('velo.shop.BikeRow')
  async replace(input: CheckedBikePutDto): Promise<BikeRow> {
    const written = await this._bikes.replaceAt(input.id, input.version, input);
    return written ?? (await this._stale(input.id, input.version));
  }

  /** Deletes a bike only while it is at the version of the client. */
  @Delete('/:id')
  @Input(CheckedBikeDeleteDto)
  @Output('undefined')
  async remove(input: CheckedBikeDeleteDto): Promise<void> {
    if (!(await this._bikes.remove(input.id, input.version))) {
      await this._stale(input.id, input.version);
    }
  }

  /** Refuses the write with the version the bike is at now. */
  private async _stale(id: number, version: number): Promise<never> {
    const current = await this._bikes.find(id);
    throw new StaleBikeError({ id, version, current: current?.version ?? null });
  }
}
