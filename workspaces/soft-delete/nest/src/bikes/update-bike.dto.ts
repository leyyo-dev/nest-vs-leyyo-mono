import { PartialType } from '@nestjs/mapped-types';
import { CreateBikeDto } from './create-bike.dto.ts';

/** `PATCH /bikes/:id`. */
export class UpdateBikeDto extends PartialType(CreateBikeDto) {}
