import { PartialType } from '@nestjs/mapped-types';
import { CreateChargerDto } from './create-charger.dto.ts';

/** The changed fields of a charger. */
export class UpdateChargerDto extends PartialType(CreateChargerDto) {}
