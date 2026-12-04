import { PartialType } from '@nestjs/mapped-types';
import { CreatePedalDto } from './create-pedal.dto.ts';

/** The changed fields of a pedal. */
export class UpdatePedalDto extends PartialType(CreatePedalDto) {}
