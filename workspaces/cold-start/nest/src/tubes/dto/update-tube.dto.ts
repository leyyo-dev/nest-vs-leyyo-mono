import { PartialType } from '@nestjs/mapped-types';
import { CreateTubeDto } from './create-tube.dto.ts';

/** The changed fields of a tube. */
export class UpdateTubeDto extends PartialType(CreateTubeDto) {}
