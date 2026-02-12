import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { Repository } from 'typeorm';
import { UserEntity, UserStatus } from '../../database/entities/user.entity';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class ActiveUserGuard implements CanActivate {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const auth = req.auth;

    if (!auth?.sub || typeof auth.tv !== 'number') {
      throw new UnauthorizedException('Authentication required.');
    }

    const user = await this.usersRepository.findOne({ where: { id: auth.sub } });

    if (!user) {
      throw new UnauthorizedException('Authentication required.');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('You do not have access to this resource.');
    }

    if (user.tokenVersion !== auth.tv) {
      throw new UnauthorizedException('Authentication required.');
    }

    if (
      user.globalLogoutAt &&
      typeof auth.iat === 'number' &&
      auth.iat * 1000 <= user.globalLogoutAt.getTime()
    ) {
      throw new UnauthorizedException('Authentication required.');
    }

    req.user = user;
    return true;
  }
}
