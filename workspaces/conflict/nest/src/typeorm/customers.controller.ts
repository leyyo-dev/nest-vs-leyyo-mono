import { Body, Controller, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { CustomerEmailDto } from '../customers/customer-email.dto.ts';
import { NewCustomerDto } from '../customers/new-customer.dto.ts';
import { Customer } from './customer.entity.ts';
import { CustomersService } from './customers.service.ts';

/** The customers over HTTP. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  /** A new customer. */
  @Post()
  create(@Body() dto: NewCustomerDto): Promise<Customer> {
    return this.customers.create(dto);
  }

  /** A new email of a customer. */
  @Patch(':id')
  setEmail(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CustomerEmailDto,
  ): Promise<Customer | null> {
    return this.customers.setEmail(id, dto.email);
  }
}
