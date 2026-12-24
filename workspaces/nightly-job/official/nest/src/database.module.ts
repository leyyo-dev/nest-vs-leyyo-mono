import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from './database.ts';

/** The connection on TypeORM, as the database chapter of the NestJS documentation sets it up. */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: DATABASE.host,
      port: DATABASE.port,
      username: DATABASE.user,
      password: DATABASE.password,
      database: DATABASE.database,
      synchronize: false,
    }),
  ],
})
export class DatabaseModule {}
