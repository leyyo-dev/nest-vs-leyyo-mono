import { plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';

/** What the shop needs from the environment, as the "Custom validate function" of the docs. */
class EnvironmentVariables {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  SHOP_PORT?: number;

  @IsOptional()
  @IsBoolean()
  SHOP_IS_PREVIEW?: boolean;

  @IsOptional()
  @IsInt()
  SHOP_PAGE_SIZE?: number;

  @IsOptional()
  @IsIn(['EUR', 'TRY'])
  SHOP_CURRENCY?: 'EUR' | 'TRY';

  @IsUrl()
  SHOP_SUPPLIER_URL: string;

  @IsOptional()
  @IsInt()
  SHOP_CACHE_TTL_MS?: number;

  @IsString()
  SHOP_DB_PASSWORD: string;

  @Matches(/-key$/)
  SHOP_SUPPLIER_KEY: string;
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
