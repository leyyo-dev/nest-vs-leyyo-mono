import { PartialType } from '@nestjs/mapped-types';
import { CreateHubDto } from './create-hub.dto.ts';

/** The changed fields of a hub. */
export class UpdateHubDto extends PartialType(CreateHubDto) {}
