import { Injectable } from '@nestjs/common';
import { PAID_CENTS } from '../../shop/order-data.ts';
import { InventoryService } from './inventory.service.ts';

/** The payments of the web shop; a payment counts once the bike of the order is held back. */
@Injectable()
export class PaymentsService {
  constructor(private readonly inventory: InventoryService) {}

  /** Whether everything of an order is paid and its bike held back. */
  isPaid(orderId: string): boolean {
    const held = this.inventory.heldCentsOf(orderId);
    return held > 0 && (PAID_CENTS[orderId] ?? 0) >= held;
  }
}
