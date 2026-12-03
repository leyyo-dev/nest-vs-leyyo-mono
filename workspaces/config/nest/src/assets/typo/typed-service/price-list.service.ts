import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../zod/env.schema.ts';

/** Reads the page size through the typed `ConfigService` of the docs, with the key misspelled. */
@Injectable()
export class PriceListService {
  constructor(private readonly configService: ConfigService<Env, true>) {}

  pageSize(): number {
    return this.configService.get('SHOP_PAGE_SZIE', { infer: true });
  }
}
