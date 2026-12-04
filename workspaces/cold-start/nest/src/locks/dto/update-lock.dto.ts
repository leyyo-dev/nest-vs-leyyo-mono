import { PartialType } from '@nestjs/mapped-types';
import { CreateLockDto } from './create-lock.dto.ts';

/** The changed fields of a lock. */
export class UpdateLockDto extends PartialType(CreateLockDto) {}
