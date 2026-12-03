import { ConflictException } from '@nestjs/common';

/** A customer with this email exists; the email is in its body and in its message. */
export class EmailTakenException extends ConflictException {
  constructor(email: string) {
    super({ message: `Email ${email} is taken`, email });
  }
}
