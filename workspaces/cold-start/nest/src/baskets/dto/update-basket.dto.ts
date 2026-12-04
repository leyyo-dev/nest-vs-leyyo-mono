import { PartialType } from '@nestjs/mapped-types';
import { CreateBasketDto } from './create-basket.dto.ts';

/** The changed fields of a basket. */
export class UpdateBasketDto extends PartialType(CreateBasketDto) {}
