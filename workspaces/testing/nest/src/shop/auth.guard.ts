import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

/** Who is calling, as the verified token says. */
export interface TokenUser {
  readonly sub: string;
  readonly roles: readonly string[];
}

/** The part of the Express request the guard reads and writes. */
interface TokenRequest {
  readonly headers: { readonly authorization?: string };
  user?: TokenUser;
}

/** The guard of the "Authentication" page of the documentation: a bearer token, verified. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  /** Lets a call with a verified token through and keeps who it is on the request. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TokenRequest>();
    const token = this.extractTokenFromHeader(request);
    if (token === undefined) {
      throw new UnauthorizedException();
    }
    try {
      request.user = await this.jwtService.verifyAsync<TokenUser>(token);
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }

  private extractTokenFromHeader(request: TokenRequest): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
