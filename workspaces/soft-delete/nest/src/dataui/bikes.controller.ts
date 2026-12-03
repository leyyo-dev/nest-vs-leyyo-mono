import { Controller } from '@nestjs/common';
import { Crud, type CrudController } from '@dataui/crud';
import { Bike } from '../bikes/bike.entity.ts';
import { CreateBikeDto } from '../bikes/create-bike.dto.ts';
import { UpdateBikeDto } from '../bikes/update-bike.dto.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes on `@dataui/crud` with its soft delete: `DELETE` sets `deletedAt`, `recover` clears it. */
@Crud({
  model: { type: Bike },
  dto: { create: CreateBikeDto, update: UpdateBikeDto },
  query: { softDelete: true },
})
@Controller('bikes')
export class BikesController implements CrudController<Bike> {
  constructor(readonly service: BikesService) {}
}
