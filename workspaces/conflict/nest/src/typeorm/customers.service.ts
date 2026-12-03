import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { NewCustomerDto } from '../customers/new-customer.dto.ts';
import { Customer } from './customer.entity.ts';

/** The customers in PostgreSQL through TypeORM; the unique constraints of the table guard. */
@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly customers: Repository<Customer>,
  ) {}

  /** Stores a customer. */
  create(dto: NewCustomerDto): Promise<Customer> {
    return this.customers.save(this.customers.create(dto));
  }

  /** Changes the email of a customer. */
  async setEmail(id: number, email: string): Promise<Customer | null> {
    await this.customers.update(id, { email });
    return this.customers.findOneBy({ id });
  }
}
