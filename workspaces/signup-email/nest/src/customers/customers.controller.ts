import { Body, Controller, Post } from '@nestjs/common';
import { CustomersService } from './customers.service.ts';
import { NewCustomerDto } from './new-customer.dto.ts';

/** The sign-up of the shop. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  /** Makes the customer; the welcome e-mail follows from the outbox. */
  @Post()
  async add(@Body() body: NewCustomerDto): Promise<{ id: string }> {
    const customer = await this.customers.add(body);
    return { id: customer.id };
  }
}
