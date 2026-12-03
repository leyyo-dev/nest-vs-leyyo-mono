import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from '../customers/database.ts';
import { Customer } from './customer.entity.ts';
import { CustomersController } from './customers.controller.ts';
import { CustomersService } from './customers.service.ts';

/** The web shop on TypeORM, as the database chapter of the NestJS documentation sets it up. */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: DATABASE.host,
      port: DATABASE.port,
      username: DATABASE.user,
      password: DATABASE.password,
      database: DATABASE.database,
      schema: DATABASE.schema,
      entities: [Customer],
      // The suite creates the table both sides and both ORMs write to.
      synchronize: false,
    }),
    TypeOrmModule.forFeature([Customer]),
  ],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class ShopModule {}
