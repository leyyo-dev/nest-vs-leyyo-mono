import { PartialType } from '@nestjs/mapped-types';
import { CreateForkDto } from './create-fork.dto.ts';

/** The changed fields of a fork. */
export class UpdateForkDto extends PartialType(CreateForkDto) {}
