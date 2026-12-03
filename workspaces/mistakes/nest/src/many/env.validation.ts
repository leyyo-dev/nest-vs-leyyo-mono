import { plainToInstance } from 'class-transformer';
import { IsInt, IsString, Max, Min, validateSync } from 'class-validator';

/** What the shop needs from its environment, as the "Custom validate function" of the docs. */
class EnvironmentVariables {
  @IsString()
  SHOP_CURRENCY: string;

  @IsInt()
  @Min(1)
  SHOP_MAX_ITEMS: number;

  @IsInt()
  @Min(1)
  @Max(65535)
  SHOP_STOCK_PORT: number;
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
