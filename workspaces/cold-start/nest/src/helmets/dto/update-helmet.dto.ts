import { PartialType } from '@nestjs/mapped-types';
import { CreateHelmetDto } from './create-helmet.dto.ts';

/** The changed fields of a helmet. */
export class UpdateHelmetDto extends PartialType(CreateHelmetDto) {}
