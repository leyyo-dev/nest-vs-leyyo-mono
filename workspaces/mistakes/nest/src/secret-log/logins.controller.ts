import { Body, Controller, Logger, Post } from '@nestjs/common';
import { LoginDto } from './login.dto.ts';

/** The logins of the web shop; the mistake: a debugging line that logs what came in was left in. */
@Controller('logins')
export class LoginsController {
  private readonly logger = new Logger(LoginsController.name);

  /** Logs a customer in; the input goes to the log as an object. */
  @Post()
  login(@Body() login: LoginDto): { user: string } {
    this.logger.log({ msg: 'login', user: login.user, password: login.password });
    return { user: login.user };
  }

  /** The same with the secret written into the text of the line. */
  @Post('text')
  loginText(@Body() login: LoginDto): { user: string } {
    this.logger.log(`login of ${login.user} with ${login.password}`);
    return { user: login.user };
  }
}
