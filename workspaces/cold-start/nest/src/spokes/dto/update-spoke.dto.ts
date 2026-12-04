import { PartialType } from '@nestjs/mapped-types';
import { CreateSpokeDto } from './create-spoke.dto.ts';

/** The changed fields of a spoke. */
export class UpdateSpokeDto extends PartialType(CreateSpokeDto) {}
