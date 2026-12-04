import { PartialType } from '@nestjs/mapped-types';
import { CreateTireDto } from './create-tire.dto.ts';

/** The changed fields of a tire. */
export class UpdateTireDto extends PartialType(CreateTireDto) {}
