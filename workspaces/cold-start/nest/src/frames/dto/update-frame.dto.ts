import { PartialType } from '@nestjs/mapped-types';
import { CreateFrameDto } from './create-frame.dto.ts';

/** The changed fields of a frame. */
export class UpdateFrameDto extends PartialType(CreateFrameDto) {}
