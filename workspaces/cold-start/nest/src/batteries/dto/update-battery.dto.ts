import { PartialType } from '@nestjs/mapped-types';
import { CreateBatteryDto } from './create-battery.dto.ts';

/** The changed fields of a battery. */
export class UpdateBatteryDto extends PartialType(CreateBatteryDto) {}
