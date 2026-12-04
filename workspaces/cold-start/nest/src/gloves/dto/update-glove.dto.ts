import { PartialType } from '@nestjs/mapped-types';
import { CreateGloveDto } from './create-glove.dto.ts';

/** The changed fields of a glove. */
export class UpdateGloveDto extends PartialType(CreateGloveDto) {}
