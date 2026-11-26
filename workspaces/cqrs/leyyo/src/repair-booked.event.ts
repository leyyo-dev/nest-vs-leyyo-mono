import { defineLocalEvent } from '@leyyo/app-events';

/** What a booked repair tells the listeners. */
export interface RepairBooked {
  readonly repairId: string;
  readonly bikeId: string;
}

/** A repair was booked in the workshop. */
export const REPAIR_BOOKED = defineLocalEvent<RepairBooked>('velo.shop.repair-booked');
