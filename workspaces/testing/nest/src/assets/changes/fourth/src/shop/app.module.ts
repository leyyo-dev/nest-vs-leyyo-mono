import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { Clock } from './clock.ts';
import { MailSender } from './mail-sender.ts';
import { OrderRepository } from './order.repository.ts';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';
import { StockClient } from './stock-client.ts';

/** Who signs the tokens of the shop, and whom they are for. */
export const TOKEN_ISSUER = 'https://id.velo.example';
export const TOKEN_AUDIENCE = 'velo-shop';

/** The shop: its orders behind the JWT guard; the key is `JWT_SECRET` of the environment. */
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: process.env['JWT_SECRET'] ?? '',
        signOptions: { expiresIn: '5m', issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE },
        verifyOptions: { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE },
      }),
    }),
  ],
  controllers: [OrdersController],
  providers: [OrderService, OrderRepository, MailSender, Clock, StockClient],
})
export class AppModule {}
