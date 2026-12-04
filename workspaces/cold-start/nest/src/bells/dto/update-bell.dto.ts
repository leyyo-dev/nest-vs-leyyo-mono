import { PartialType } from '@nestjs/mapped-types';
import { CreateBellDto } from './create-bell.dto.ts';

/** The changed fields of a bell. */
export class UpdateBellDto extends PartialType(CreateBellDto) {}
