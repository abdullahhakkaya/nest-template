import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { JwtSecurityService } from '../jwt/jwt-security.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtSecurityService: JwtSecurityService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(req);

    if (!token) {
      throw new UnauthorizedException('Authentication required.');
    }

    try {
      req.auth = this.jwtSecurityService.verifyAccessToken(token);
      return true;
    } catch {
      throw new UnauthorizedException('Authentication required.');
    }
  }

  private extractBearerToken(req: Request): string | null {
    const header = req.header('authorization');

    if (!header) {
      return null;
    }

    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return null;
    }

    return token;
  }
}
