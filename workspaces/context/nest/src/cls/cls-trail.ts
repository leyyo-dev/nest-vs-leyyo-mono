import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { TrailLog } from '../shop/trail-log.ts';
import type { ShopStore } from './shop-store.ts';

/** Notes a hop with what the CLS store of the running call holds; a singleton. */
@Injectable()
export class ClsTrail {
  constructor(
    private readonly trail: TrailLog,
    private readonly cls: ClsService<ShopStore>,
  ) {}

  /** Nothing is handed to it but the name of the hop. */
  note(hop: string): void {
    this.trail.add(hop, {
      correlationId: this.cls.getId(),
      caller: this.cls.get('caller'),
      language: this.cls.get('language'),
    });
  }
}
