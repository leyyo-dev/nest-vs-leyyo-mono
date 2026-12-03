import { Body, ConflictException, Controller, Logger, Post } from '@nestjs/common';
import { CustomerExistsException } from './customer-exists.exception.ts';
import { STORED_CUSTOMER } from './customer-row.ts';
import { CustomerBatchDto, CustomerDto } from './customer.dto.ts';
import { EmailTakenException } from './email-taken.exception.ts';
import { SignupFailedError } from './signup-failed.error.ts';
import { StoreWriteError } from './store-write.error.ts';

/** The customers of the web shop: every route puts the record somewhere a reader may see it. */
@Controller('customers')
export class CustomersController {
  private readonly logger = new Logger(CustomersController.name);

  /** Place 1: the record as a log line. */
  @Post('log')
  log(@Body() customer: CustomerDto): { id: string } {
    this.logger.log(customer);
    return { id: customer.id };
  }

  /** Place 4: the record inside another object. */
  @Post('log-nested')
  logNested(@Body() customer: CustomerDto): { id: string } {
    this.logger.log({ msg: 'customer saved', source: 'signup', customer });
    return { id: customer.id };
  }

  /** Place 4: a list of records. */
  @Post('log-list')
  logList(@Body() batch: CustomerBatchDto): { id: string } {
    this.logger.log({ msg: 'customers imported', customers: batch.customers });
    return { id: String(batch.customers.length) };
  }

  /** The values copied out of the record, under their own names and under other names. */
  @Post('log-copy')
  logCopy(@Body() customer: CustomerDto): { id: string } {
    this.logger.log({
      msg: 'customer saved',
      email: customer.email,
      contact: customer.phone,
      reference: customer.taxNo,
    });
    return { id: customer.id };
  }

  /** A row of the store, which never was a DTO. */
  @Post('log-row')
  logRow(): { id: string } {
    this.logger.log({ msg: 'customer found', ...STORED_CUSTOMER });
    return { id: STORED_CUSTOMER.id };
  }

  /** Place 5: the values inside the text of the line. */
  @Post('log-text')
  logText(@Body() customer: CustomerDto): { id: string } {
    this.logger.log(
      `customer ${customer.email} saved, phone ${customer.phone}, tax ${customer.taxNo}`,
    );
    return { id: customer.id };
  }

  /** Place 2: a 409 with the field in its body and in its message. */
  @Post('fail-field')
  failField(@Body() customer: CustomerDto): { id: string } {
    throw new EmailTakenException(customer.email);
  }

  /** Place 2: a 409 with the record in its body. */
  @Post('fail-record')
  failRecord(@Body() customer: CustomerDto): { id: string } {
    throw new CustomerExistsException(customer);
  }

  /** Place 5: a 409 whose message was written with the values in it. */
  @Post('fail-text')
  failText(@Body() customer: CustomerDto): { id: string } {
    throw new ConflictException(
      `Email ${customer.email} with tax number ${customer.taxNo} is taken`,
    );
  }

  /** Place 2: a 500 with the record and a field in its params. */
  @Post('fail-500')
  failInternal(@Body() customer: CustomerDto): { id: string } {
    throw new StoreWriteError({ customer, reference: customer.taxNo });
  }

  /** Place 3: a 500 that wraps an error that wraps the exception whose body holds the value. */
  @Post('fail-chain')
  failChain(@Body() customer: CustomerDto): { id: string } {
    throw new SignupFailedError({ cause: this.storeFailure(customer) });
  }

  /** Place 3 with a 409 on top, so the caller sees the outer exception. */
  @Post('fail-chain-409')
  failChainShown(@Body() customer: CustomerDto): { id: string } {
    throw new ConflictException('Signup refused', { cause: this.storeFailure(customer) });
  }

  /** The store's error around the exception of the email, with the record next to it. */
  private storeFailure(customer: CustomerDto): StoreWriteError {
    return new StoreWriteError({ customer }, { cause: new EmailTakenException(customer.email) });
  }
}
