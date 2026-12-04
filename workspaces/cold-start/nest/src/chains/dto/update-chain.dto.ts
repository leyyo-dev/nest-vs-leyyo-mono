import { PartialType } from '@nestjs/mapped-types';
import { CreateChainDto } from './create-chain.dto.ts';

/** The changed fields of a chain. */
export class UpdateChainDto extends PartialType(CreateChainDto) {}
