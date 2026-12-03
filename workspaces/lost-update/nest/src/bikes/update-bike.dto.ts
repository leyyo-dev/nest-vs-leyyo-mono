import { PartialType } from '@nestjs/mapped-types';
import { BikeDto } from './bike.dto.ts';

/** `PATCH /bikes/:id`: the fields the client changed. */
export class UpdateBikeDto extends PartialType(BikeDto) {}
