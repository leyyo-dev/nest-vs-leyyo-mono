import { PartialType } from '@nestjs/mapped-types';
import { CreateToolDto } from './create-tool.dto.ts';

/** The changed fields of a tool. */
export class UpdateToolDto extends PartialType(CreateToolDto) {}
