import { PartialType } from '@nestjs/mapped-types';
import { CreateCassetteDto } from './create-cassette.dto.ts';

/** The changed fields of a cassette. */
export class UpdateCassetteDto extends PartialType(CreateCassetteDto) {}
