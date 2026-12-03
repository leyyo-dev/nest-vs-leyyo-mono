import { Inject, Input, Output } from '@leyyo/core';
import { Patch, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerEmailDto, NewCustomerDto, type Customer } from '../customers/customer.dto.ts';
import { CustomerRepo } from '../customers/customer.repo.ts';

/** The customers over HTTP, with no code for a taken value: the error of the write is the answer. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController {
  @Inject(CustomerRepo)
  private accessor _customers!: CustomerRepo;

  /** A new customer. */
  @Post()
  @Input(NewCustomerDto)
  @Output('velo.shop.Customer | undefined')
  add(input: NewCustomerDto): Promise<Customer | undefined> {
    return this._customers.insert(input);
  }

  /** A new email of a customer. */
  @Patch('/:id')
  @Input(CustomerEmailDto)
  @Output('velo.shop.Customer | undefined')
  setEmail(input: CustomerEmailDto): Promise<Customer | undefined> {
    return this._customers.setEmail(input.id, input.email);
  }
}
