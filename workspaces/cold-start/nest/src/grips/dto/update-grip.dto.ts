import { PartialType } from '@nestjs/mapped-types';
import { CreateGripDto } from './create-grip.dto.ts';

/** The changed fields of a grip. */
export class UpdateGripDto extends PartialType(CreateGripDto) {}
