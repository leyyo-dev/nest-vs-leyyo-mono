import { config, ConflictError, Injectable, OnConfigChange } from '@leyyo/core';
import { LimitsConfig } from './limits.config.ts';

/** The limits of this process now, and every change its listeners were called with. */
export interface Limits {
  readonly maxItems: number;
  readonly maxWeightKg: number;
  readonly maxParcels: number;
  readonly region: string;
  readonly heard: readonly string[];
}

/** The limits the shop works with, and what its listeners heard of their changes. */
@Injectable()
export class LimitsService {
  private readonly _heard: string[] = [];

  /** The values now, and every change a listener was called with. */
  state(): Limits {
    const { maxItems, maxWeightKg, maxParcels, region } = config.get(LimitsConfig);
    return { maxItems, maxWeightKg, maxParcels, region, heard: [...this._heard] };
  }

  /** Takes the new limit of items. */
  @OnConfigChange(LimitsConfig, 'maxItems')
  resize(next: number, previous: number): void {
    this._heard.push(`maxItems ${String(previous)} -> ${String(next)}`);
  }

  /** Fails for every change: the scales of the warehouse cannot be set while running. */
  @OnConfigChange(LimitsConfig, 'maxWeightKg')
  weigh(next: number, previous: number): void {
    this._heard.push(`maxWeightKg ${String(previous)} -> ${String(next)}`);
    throw new ConflictError({ entity: 'scales', id: String(next) });
  }

  /** Never ends within the time a listener has. */
  @OnConfigChange(LimitsConfig, 'maxParcels')
  async repack(next: number, previous: number): Promise<void> {
    this._heard.push(`maxParcels ${String(previous)} -> ${String(next)}`);
    await new Promise((resolve) => {
      setTimeout(resolve, 60_000).unref();
    });
  }
}
