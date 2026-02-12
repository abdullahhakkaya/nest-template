import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ActiveUserGuard } from '../../../src/security/guards/active-user.guard';
import { UserStatus } from '../../../src/database/entities/user.entity';

describe('Token version and MFA flow stubs', () => {
  it('active user guard rejects mismatched token version', async () => {
    const usersRepository = {
      findOne: jest.fn().mockResolvedValue({
        id: 'u1',
        status: UserStatus.ACTIVE,
        tokenVersion: 3,
      }),
    };

    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;

    const guard = new ActiveUserGuard(usersRepository as any, reflector);

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ auth: { sub: 'u1', tv: 1, iat: Date.now() / 1000 } }),
      }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as any;

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
