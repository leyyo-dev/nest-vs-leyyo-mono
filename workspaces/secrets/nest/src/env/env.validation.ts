import { plainToInstance } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min, validateSync } from 'class-validator';

/** What the store needs from the environment, as the "Custom validate function" of the docs. */
class EnvironmentVariables {
  @IsOptional()
  @IsString()
  STORE_HOST?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  STORE_POOL_SIZE?: number;

  @IsString()
  STORE_DB_PASSWORD: string;

  @IsString()
  STORE_API_KEY: string;
}

/** Checks the environment at the start; `ConfigModule` calls it. */
export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    // eslint-disable-next-line no-restricted-syntax -- the validate function as the NestJS docs write it
    throw new Error(errors.toString());
  }
  return validatedConfig;
}
