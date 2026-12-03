import { Controller } from '@nestjs/common';
import { Crud, type CrudController } from '@nestjsx/crud';
import { BikesService } from './bikes.service.ts';
import { crudOf } from './crud-options.ts';
import { BikeDto, NewBikeDto } from '../bikes/bike.dto.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The bikes of the shop on `@nestjsx/crud`. */
@Crud(crudOf(BikeDto, NewBikeDto))
@Controller('bikes')
export class BikesController implements CrudController<StoredRecord> {
  constructor(readonly service: BikesService) {}
}
