import { PartialType } from '@nestjs/mapped-types';
import { CreateSaddleDto } from './create-saddle.dto.ts';

/** The changed fields of a saddle. */
export class UpdateSaddleDto extends PartialType(CreateSaddleDto) {}
