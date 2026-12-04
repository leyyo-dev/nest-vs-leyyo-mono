import { PartialType } from '@nestjs/mapped-types';
import { CreateMotorDto } from './create-motor.dto.ts';

/** The changed fields of a motor. */
export class UpdateMotorDto extends PartialType(CreateMotorDto) {}
