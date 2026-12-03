import { Injectable, type OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { customersOfShop } from '../shop/customer-store.ts';
import { CustomerEntity } from './customer.entity.ts';

/** Fills the in-memory database with the 25 customers of the shop at start. */
@Injectable()
export class CustomerSeedService implements OnModuleInit {
  constructor(
    @InjectRepository(CustomerEntity)
    private readonly customers: Repository<CustomerEntity>,
  ) {}

  /** Inserts the customers. */
  async onModuleInit(): Promise<void> {
    await this.customers.insert(customersOfShop());
  }
}
