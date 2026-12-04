import { PartialType } from '@nestjs/mapped-types';
import { CreateJerseyDto } from './create-jersey.dto.ts';

/** The changed fields of a jersey. */
export class UpdateJerseyDto extends PartialType(CreateJerseyDto) {}
