import { PartialType } from '@nestjs/mapped-types';
import { CreateMirrorDto } from './create-mirror.dto.ts';

/** The changed fields of a mirror. */
export class UpdateMirrorDto extends PartialType(CreateMirrorDto) {}
