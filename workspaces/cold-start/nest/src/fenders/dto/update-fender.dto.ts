import { PartialType } from '@nestjs/mapped-types';
import { CreateFenderDto } from './create-fender.dto.ts';

/** The changed fields of a fender. */
export class UpdateFenderDto extends PartialType(CreateFenderDto) {}
