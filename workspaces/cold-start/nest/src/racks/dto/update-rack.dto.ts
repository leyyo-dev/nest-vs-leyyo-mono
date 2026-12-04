import { PartialType } from '@nestjs/mapped-types';
import { CreateRackDto } from './create-rack.dto.ts';

/** The changed fields of a rack. */
export class UpdateRackDto extends PartialType(CreateRackDto) {}
