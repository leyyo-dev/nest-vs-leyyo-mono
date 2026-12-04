import { PartialType } from '@nestjs/mapped-types';
import { CreateBikeDto } from './create-bike.dto.ts';

/** The changed fields of a bike. */
export class UpdateBikeDto extends PartialType(CreateBikeDto) {}
