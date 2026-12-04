import { PartialType } from '@nestjs/mapped-types';
import { CreateSensorDto } from './create-sensor.dto.ts';

/** The changed fields of a sensor. */
export class UpdateSensorDto extends PartialType(CreateSensorDto) {}
