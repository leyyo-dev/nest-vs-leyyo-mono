import { PartialType } from '@nestjs/mapped-types';
import { CreateBottleDto } from './create-bottle.dto.ts';

/** The changed fields of a bottle. */
export class UpdateBottleDto extends PartialType(CreateBottleDto) {}
