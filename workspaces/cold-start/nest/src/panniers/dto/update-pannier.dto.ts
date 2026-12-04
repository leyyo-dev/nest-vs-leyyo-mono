import { PartialType } from '@nestjs/mapped-types';
import { CreatePannierDto } from './create-pannier.dto.ts';

/** The changed fields of a pannier. */
export class UpdatePannierDto extends PartialType(CreatePannierDto) {}
