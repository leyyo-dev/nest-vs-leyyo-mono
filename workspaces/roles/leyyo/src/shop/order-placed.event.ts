import { defineLocalEvent } from '@leyyo/app-events';

/** An order was placed; the event says which, not who placed it. */
export const ORDER_PLACED = defineLocalEvent<{ id: string }>('velo.shop.order-placed');
