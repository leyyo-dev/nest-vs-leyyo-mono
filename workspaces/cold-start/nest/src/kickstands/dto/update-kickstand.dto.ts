import { PartialType } from '@nestjs/mapped-types';
import { CreateKickstandDto } from './create-kickstand.dto.ts';

/** The changed fields of a kickstand. */
export class UpdateKickstandDto extends PartialType(CreateKickstandDto) {}
