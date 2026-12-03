import type { PartDto } from './part.dto.ts';

/** The fields both order DTOs have. */
export interface OrderFields {
  readonly bikeId: string;
  readonly tags?: string[];
  readonly options?: Record<string, unknown>;
  readonly part?: PartDto;
}

/** A placed order: what the shop counted of it. */
export interface PlacedOrder {
  readonly bikeId: string;
  readonly tagCount: number;
  readonly optionCount: number;
  readonly partDepth: number;
}
