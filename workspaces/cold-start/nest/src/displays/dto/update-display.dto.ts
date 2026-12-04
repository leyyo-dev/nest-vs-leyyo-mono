import { PartialType } from '@nestjs/mapped-types';
import { CreateDisplayDto } from './create-display.dto.ts';

/** The changed fields of a display. */
export class UpdateDisplayDto extends PartialType(CreateDisplayDto) {}
