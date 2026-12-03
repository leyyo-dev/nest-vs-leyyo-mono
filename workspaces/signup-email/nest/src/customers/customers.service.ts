import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Outbox } from '@nestjs/outbox';
import { DataSource, type EntityManager } from 'typeorm';
import { Customer } from './customer.entity.ts';
import type { NewCustomerDto } from './new-customer.dto.ts';

/** Makes customers; the welcome e-mail is an outbox message written with the customer. */
@Injectable()
export class CustomersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly outbox: Outbox<EntityManager>,
  ) {}

  /** Writes the customer and the message in one transaction, then wakes the relay. */
  async add(input: NewCustomerDto): Promise<Customer> {
    const customer = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(Customer, {
        id: randomUUID(),
        email: input.email,
        name: input.name,
        language: input.language,
      });
      await this.outbox.add(manager, {
        topic: 'customer.signed-up',
        key: saved.id,
        payload: saved,
      });
      return saved;
    });
    this.outbox.notify();
    return customer;
  }
}
