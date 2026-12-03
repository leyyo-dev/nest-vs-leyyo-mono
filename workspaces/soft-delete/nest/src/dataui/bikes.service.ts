import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TypeOrmCrudService } from '@dataui/crud-typeorm';
import { Repository } from 'typeorm';
import { Bike } from '../bikes/bike.entity.ts';

/** The bikes for `@Crud`, on the package's TypeORM service. */
@Injectable()
export class BikesService extends TypeOrmCrudService<Bike> {
  constructor(@InjectRepository(Bike) repo: Repository<Bike>) {
    super(repo);
  }
}
