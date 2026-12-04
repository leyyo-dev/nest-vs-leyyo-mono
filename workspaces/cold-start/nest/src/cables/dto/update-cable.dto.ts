import { PartialType } from '@nestjs/mapped-types';
import { CreateCableDto } from './create-cable.dto.ts';

/** The changed fields of a cable. */
export class UpdateCableDto extends PartialType(CreateCableDto) {}
