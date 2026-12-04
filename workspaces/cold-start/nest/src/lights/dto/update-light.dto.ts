import { PartialType } from '@nestjs/mapped-types';
import { CreateLightDto } from './create-light.dto.ts';

/** The changed fields of a light. */
export class UpdateLightDto extends PartialType(CreateLightDto) {}
