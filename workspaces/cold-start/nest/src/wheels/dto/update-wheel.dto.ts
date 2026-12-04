import { PartialType } from '@nestjs/mapped-types';
import { CreateWheelDto } from './create-wheel.dto.ts';

/** The changed fields of a wheel. */
export class UpdateWheelDto extends PartialType(CreateWheelDto) {}
