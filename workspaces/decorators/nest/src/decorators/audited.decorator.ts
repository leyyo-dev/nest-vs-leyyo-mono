import { DiscoveryService } from '@nestjs/core';

/** Marks a class whose calls the shop audits. */
export const Audited = DiscoveryService.createDecorator();
