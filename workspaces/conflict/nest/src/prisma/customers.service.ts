import { Injectable } from '@nestjs/common';
import type { NewCustomerDto } from '../customers/new-customer.dto.ts';
import type { Customer } from './dist/client.ts';
import { PrismaService } from './prisma.service.ts';

/** The customers in PostgreSQL through Prisma; the unique constraints of the table guard. */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Stores a customer. */
  create(dto: NewCustomerDto): Promise<Customer> {
    return this.prisma.customer.create({ data: dto });
  }

  /** Changes the email of a customer. */
  setEmail(id: number, email: string): Promise<Customer> {
    return this.prisma.customer.update({ where: { id }, data: { email } });
  }
}
