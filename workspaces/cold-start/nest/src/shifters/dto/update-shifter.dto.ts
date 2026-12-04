import { PartialType } from '@nestjs/mapped-types';
import { CreateShifterDto } from './create-shifter.dto.ts';

/** The changed fields of a shifter. */
export class UpdateShifterDto extends PartialType(CreateShifterDto) {}
