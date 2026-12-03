import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { BikesService } from './bikes.service.ts';

/** The work of the application nobody called: it takes a bike into the stock and reprices it. */
@Injectable()
export class StockJob implements OnApplicationBootstrap {
  /** The bike the job wrote; `GET /later/job-bike` answers it. */
  bikeId: number | undefined;

  constructor(private readonly bikes: BikesService) {}

  /** Writes a bike and changes its price, with no user. */
  async onApplicationBootstrap(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS writes a DTO as an object literal of its class
    const bike = await this.bikes.create({
      model: 'Stock Count',
      price: 100,
      frameNo: `job-${String(process.pid)}`,
      ownerEmail: 'stock@velo.example',
    });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS writes a DTO as an object literal of its class
    await this.bikes.change(bike.id, { price: 90 });
    this.bikeId = bike.id;
  }
}
