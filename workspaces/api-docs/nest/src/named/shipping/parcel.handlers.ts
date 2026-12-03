import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { ParcelSent } from './parcel-sent.dto.ts';

/** Reads the events of the parcels. */
@Controller()
export class ParcelHandlers {
  private readonly _logger = new Logger(ParcelHandlers.name);

  /** Handles a sent parcel. */
  @EventPattern('shop.parcel-sent')
  sent(@Payload() data: ParcelSent): void {
    this._logger.log(`shop.parcel-sent: ${data.parcelId}`);
  }
}
