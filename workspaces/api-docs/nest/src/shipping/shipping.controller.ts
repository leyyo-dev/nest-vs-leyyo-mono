import { Body, Controller, Post } from '@nestjs/common';
import { ApiCreatedResponse } from '@nestjs/swagger';
import { Address } from './address.dto.ts';

/** The shipping addresses of the shop's customers. */
@Controller('shipping')
export class ShippingController {
  /** Keeps a shipping address and answers it. */
  @Post('addresses')
  @ApiCreatedResponse({ type: Address })
  keep(@Body() input: Address): Address {
    return input;
  }
}
