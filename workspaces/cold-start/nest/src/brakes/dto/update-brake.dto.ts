import { PartialType } from '@nestjs/mapped-types';
import { CreateBrakeDto } from './create-brake.dto.ts';

/** The changed fields of a brake. */
export class UpdateBrakeDto extends PartialType(CreateBrakeDto) {}
