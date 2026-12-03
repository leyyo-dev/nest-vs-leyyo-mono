import { ConflictError, InjectLogger, Input, NoInput, Output, type Logger } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerExistsError } from './customer-exists.error.ts';
import { STORED_CUSTOMER } from './customer-row.ts';
import { CustomerBatchDto, CustomerDto, SavedDto, type Saved } from './customer.dto.ts';
import { EmailTakenError } from './email-taken.error.ts';
import { SignupFailedError } from './signup-failed.error.ts';
import { SignupRefusedError } from './signup-refused.error.ts';
import { StoreWriteError } from './store-write.error.ts';

/** The customers of the web shop: every route puts the record somewhere a reader may see it. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController {
  @InjectLogger()
  private accessor _log!: Logger;

  /** Place 1: the record as the fields of a log line. */
  @Post('/log')
  @Input(CustomerDto)
  @Output(SavedDto)
  log(input: CustomerDto): Saved {
    this._log.info('customer saved', input);
    return { id: input.id };
  }

  /** Place 4: the record inside another object. */
  @Post('/log-nested')
  @Input(CustomerDto)
  @Output(SavedDto)
  logNested(input: CustomerDto): Saved {
    this._log.info('customer saved', { source: 'signup', customer: input });
    return { id: input.id };
  }

  /** Place 4: a list of records. */
  @Post('/log-list')
  @Input(CustomerBatchDto)
  @Output(SavedDto)
  logList(input: CustomerBatchDto): Saved {
    this._log.info('customers imported', { customers: input.customers });
    return { id: String(input.customers.length) };
  }

  /** The values copied out of the record, under their own names and under other names. */
  @Post('/log-copy')
  @Input(CustomerDto)
  @Output(SavedDto)
  logCopy(input: CustomerDto): Saved {
    this._log.info('customer saved', {
      email: input.email,
      contact: input.phone,
      reference: input.taxNo,
    });
    return { id: input.id };
  }

  /** A row of the store, which never was a DTO. */
  @Post('/log-row')
  @NoInput()
  @Output(SavedDto)
  logRow(): Saved {
    this._log.info('customer found', STORED_CUSTOMER);
    return { id: STORED_CUSTOMER.id };
  }

  /** Place 5: the values inside the text of the line. */
  @Post('/log-text')
  @Input(CustomerDto)
  @Output(SavedDto)
  logText(input: CustomerDto): Saved {
    this._log.info(`customer ${input.email} saved, phone ${input.phone}, tax ${input.taxNo}`);
    return { id: input.id };
  }

  /** Place 2: a 409 with the field in its params and, by its template, in its message. */
  @Post('/fail-field')
  @Input(CustomerDto)
  @Output(SavedDto)
  failField(input: CustomerDto): Saved {
    throw new EmailTakenError(input.email);
  }

  /** Place 2: a 409 with the record in its params. */
  @Post('/fail-record')
  @Input(CustomerDto)
  @Output(SavedDto)
  failRecord(input: CustomerDto): Saved {
    throw new CustomerExistsError(input);
  }

  /** Place 5: a 409 whose message was written with the values in it. */
  @Post('/fail-text')
  @Input(CustomerDto)
  @Output(SavedDto)
  failText(input: CustomerDto): Saved {
    throw new ConflictError(`Email ${input.email} with tax number ${input.taxNo} is taken`);
  }

  /** Place 2: a 500 with the record and a field in its params. */
  @Post('/fail-500')
  @Input(CustomerDto)
  @Output(SavedDto)
  failInternal(input: CustomerDto): Saved {
    throw new StoreWriteError({ customer: input, reference: input.taxNo });
  }

  /** Place 3: a 500 that wraps an error that wraps the error whose params hold the value. */
  @Post('/fail-chain')
  @Input(CustomerDto)
  @Output(SavedDto)
  failChain(input: CustomerDto): Saved {
    throw SignupFailedError.from(this._storeFailure(input));
  }

  /** Place 3 with a 409 on top, so the caller sees the outer error. */
  @Post('/fail-chain-409')
  @Input(CustomerDto)
  @Output(SavedDto)
  failChainShown(input: CustomerDto): Saved {
    throw SignupRefusedError.from(this._storeFailure(input));
  }

  /** The store's error around the error of the email, with the record next to it. */
  private _storeFailure(input: CustomerDto): StoreWriteError {
    return StoreWriteError.from(new EmailTakenError(input.email), { customer: input });
  }
}
