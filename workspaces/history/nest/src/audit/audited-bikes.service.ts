import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BikesService } from '../shop/bikes.service.ts';
import { AuditedBike } from './audited-bike.entity.ts';

/** The service of the shop on the audited entity; its methods are the same. */
@Injectable()
export class AuditedBikesService extends BikesService {
  constructor(@InjectRepository(AuditedBike) bikes: Repository<AuditedBike>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the audited entity has the columns of the bike
    super(bikes);
  }
}
