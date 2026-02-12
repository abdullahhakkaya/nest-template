import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { UserRole } from '../../database/entities/user.entity';

@Injectable()
export class AdminMfaPolicyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    if (req.user?.role === UserRole.ADMIN && !req.user.mfaEnabled) {
      throw new ForbiddenException('You do not have access to this resource.');
    }

    return true;
  }
}
