import { HttpException, HttpStatus } from '@nestjs/common';

/** The branch counts its stock, which nobody reads meanwhile. A 423. */
export class StockFrozenException extends HttpException {
  constructor(branch: string) {
    super(
      {
        statusCode: HttpStatus.LOCKED,
        error: 'Locked',
        message: `The stock of branch ${branch} is being counted`,
        branch,
      },
      HttpStatus.LOCKED,
    );
  }
}
