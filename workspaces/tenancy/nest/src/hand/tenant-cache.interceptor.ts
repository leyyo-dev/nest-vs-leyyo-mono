import { CacheInterceptor } from '@nestjs/cache-manager';
import { Injectable, type ExecutionContext } from '@nestjs/common';

/** The cache interceptor with the tenant in its key, as "Adjust tracking" of the documentation. */
@Injectable()
export class TenantCacheInterceptor extends CacheInterceptor {
  protected override trackBy(context: ExecutionContext): string | undefined {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string> }>();
    const key = super.trackBy(context);
    return typeof key === 'string' ? `${request.headers['tenant-id'] ?? ''}:${key}` : undefined;
  }
}
