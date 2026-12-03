import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { VersionedBikeDto } from '../bikes/versioned-bike.dto.ts';
import { VersionedBike } from '../versioned/versioned-bike.entity.ts';

/** The bikes with an optimistic check written by hand: a write names the version it read. */
@Injectable()
export class CheckedBikesService {
  constructor(
    @InjectRepository(VersionedBike)
    private readonly bikes: Repository<VersionedBike>,
  ) {}

  /** Writes the whole bike only while it is at the version of the client. */
  async replace(id: number, dto: VersionedBikeDto): Promise<VersionedBike | null> {
    const { version, ...fields } = dto;
    const result = await this.bikes.update({ id, version }, fields);
    if (result.affected === 0) {
      await this.stale(id, version);
    }
    return this.bikes.findOneBy({ id });
  }

  /** Deletes a bike only while it is at the version of the client. */
  async remove(id: number, version: number): Promise<void> {
    const result = await this.bikes.delete({ id, version });
    if (result.affected === 0) {
      await this.stale(id, version);
    }
  }

  /** Refuses the write with the version the bike is at now. */
  private async stale(id: number, version: number): Promise<never> {
    const current = await this.bikes.findOneBy({ id });
    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      message: `The bike ${String(id)} is at version ${String(current?.version ?? null)}, not ${String(version)}`,
      current: current?.version ?? null,
    });
  }
}
