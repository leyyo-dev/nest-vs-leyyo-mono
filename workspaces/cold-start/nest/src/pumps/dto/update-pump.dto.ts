import { PartialType } from '@nestjs/mapped-types';
import { CreatePumpDto } from './create-pump.dto.ts';

/** The changed fields of a pump. */
export class UpdatePumpDto extends PartialType(CreatePumpDto) {}
