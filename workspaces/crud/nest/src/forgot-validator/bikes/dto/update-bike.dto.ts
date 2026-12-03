import { PartialType } from '@nestjs/swagger';
import { CreateBikeDto } from './create-bike.dto.ts';

/** The changed fields of a bike. */
export class UpdateBikeDto extends PartialType(CreateBikeDto) {}
