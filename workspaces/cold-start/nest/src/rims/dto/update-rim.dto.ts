import { PartialType } from '@nestjs/mapped-types';
import { CreateRimDto } from './create-rim.dto.ts';

/** The changed fields of a rim. */
export class UpdateRimDto extends PartialType(CreateRimDto) {}
