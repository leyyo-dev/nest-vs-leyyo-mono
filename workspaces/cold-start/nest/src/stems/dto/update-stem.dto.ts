import { PartialType } from '@nestjs/mapped-types';
import { CreateStemDto } from './create-stem.dto.ts';

/** The changed fields of a stem. */
export class UpdateStemDto extends PartialType(CreateStemDto) {}
