import { Injectable, OnBootstrap } from '@leyyo/core';
import { wsServer } from '@leyyo/websocket';
import { orderEvents } from './order-events.ts';
import { WsSetup } from './ws-setup.service.ts';

/**
 * The documented way to send what a source emits: one listener of the process hands every order
 * to the room `orders` (`wsServer.toRoom`); a client joins the room with `orders.feed`, and the
 * server takes it out of the room when it leaves.
 */
@Injectable()
export class OrderFeed {
  /** Listens to the source once, for every client. */
  @OnBootstrap({ after: [WsSetup] })
  listen(): void {
    orderEvents.on('order', (order) => {
      void wsServer.toRoom('orders', 'order', order);
    });
  }
}
