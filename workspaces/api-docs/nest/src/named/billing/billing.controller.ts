import { Body, Controller, Post } from '@nestjs/common';
import { ApiCreatedResponse } from '@nestjs/swagger';
import { Address } from './address.dto.ts';

/** The billing addresses of the shop's customers. */
@Controller('billing')
export class BillingController {
  /** Keeps a billing address and answers it. */
  @Post('addresses')
  @ApiCreatedResponse({ type: Address })
  keep(@Body() input: Address): Address {
    return input;
  }
}
