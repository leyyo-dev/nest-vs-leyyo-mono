import { Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { DATABASE } from '../customers/database.ts';
import { PrismaClient } from './dist/client.ts';

/** The Prisma client as a provider, as the Prisma recipe of the NestJS documentation writes it. */
@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const { schema, ...pool } = DATABASE;
    super({ adapter: new PrismaPg(pool, { schema }) });
  }
}
