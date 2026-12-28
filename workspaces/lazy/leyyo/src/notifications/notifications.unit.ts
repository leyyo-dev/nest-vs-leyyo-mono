import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The notifications area: its service and Nodemailer are imported by the first request that asks for them.
defineUnit(FQN.of('NotificationsUnit'), {
  entries: { 'velo.shop.NotificationsService': () => import('./notifications.service.ts') },
});
