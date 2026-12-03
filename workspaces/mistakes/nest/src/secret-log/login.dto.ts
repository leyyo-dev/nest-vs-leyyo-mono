import { IsString } from 'class-validator';

/** The body of `POST /logins`. */
export class LoginDto {
  @IsString()
  user: string;

  @IsString()
  password: string;
}
