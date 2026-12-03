import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomerSeedService } from './customer-seed.service.ts';
import { CustomerEntity } from './customer.entity.ts';
import { CustomersController } from './customers.controller.ts';

/**
 * The customer list of the shop on `nestjs-paginate` and TypeORM, over SQLite in memory (sql.js):
 * no file, no server. `logging` writes every statement, so the suite sees what a list costs.
 */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqljs',
      entities: [CustomerEntity],
      synchronize: true,
      logging: ['query'],
    }),
    TypeOrmModule.forFeature([CustomerEntity]),
  ],
  controllers: [CustomersController],
  providers: [CustomerSeedService],
})
export class AppModule {}
