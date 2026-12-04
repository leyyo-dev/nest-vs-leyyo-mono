import { PartialType } from '@nestjs/mapped-types';
import { CreateTrailerDto } from './create-trailer.dto.ts';

/** The changed fields of a trailer. */
export class UpdateTrailerDto extends PartialType(CreateTrailerDto) {}
