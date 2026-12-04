import { PartialType } from '@nestjs/mapped-types';
import { CreateCrankDto } from './create-crank.dto.ts';

/** The changed fields of a crank. */
export class UpdateCrankDto extends PartialType(CreateCrankDto) {}
