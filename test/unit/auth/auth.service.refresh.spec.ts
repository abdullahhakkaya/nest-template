import { ConfigService } from '@nestjs/config';
import { AppErrorCode } from '../../../src/common/errors/app-error';
import { AuthService } from '../../../src/auth/services/auth.service';

function createService(overrides?: Record<string, any>): AuthService {
  const config = {
    get: jest.fn((key: string, def?: unknown) => {
      if (key === 'security.refreshTokenTtlDays') return 30;
      return def;
    }),
    getOrThrow: jest.fn(() => 'client-id'),
  } as unknown as ConfigService;

  const defaults = {
    passwordService: {},
    jwtService: {},
    dummyWorkHelper: { run: jest.fn() },
    recaptchaService: { verifySoft: jest.fn() },
    mailQueueService: {
      enqueueEmailVerify: jest.fn(),
      enqueuePasswordReset: jest.fn(),
      enqueueNewEmailVerify: jest.fn(),
      enqueueOldEmailChangeNotification: jest.fn(),
    },
    mfaService: {},
    googleOauthAdapter: { verifyIdToken: jest.fn() },
    auditLogService: { log: jest.fn() },
    userRepository: { findOne: jest.fn(), increment: jest.fn(), update: jest.fn() },
    userTokenRepository: { findOne: jest.fn(), save: jest.fn(), create: jest.fn() },
    userSessionRepository: { findOne: jest.fn(), update: jest.fn(), save: jest.fn(), create: jest.fn() },
    mfaTotpRepository: { findOne: jest.fn(), update: jest.fn(), save: jest.fn() },
    recoveryRepository: { findOne: jest.fn(), save: jest.fn() },
    passwordHistoryRepository: { insert: jest.fn() },
    oauthAccountRepository: { findOne: jest.fn(), save: jest.fn(), create: jest.fn() },
    dataSource: { transaction: jest.fn(async (cb: any) => cb({ update: jest.fn(), increment: jest.fn() })) },
  };

  const dep = { ...defaults, ...(overrides ?? {}) };

  return new AuthService(
    config,
    dep.passwordService as any,
    dep.jwtService as any,
    dep.dummyWorkHelper as any,
    dep.recaptchaService as any,
    dep.mailQueueService as any,
    dep.mfaService as any,
    dep.googleOauthAdapter as any,
    dep.auditLogService as any,
    dep.userRepository as any,
    dep.userTokenRepository as any,
    dep.userSessionRepository as any,
    dep.mfaTotpRepository as any,
    dep.recoveryRepository as any,
    dep.passwordHistoryRepository as any,
    dep.oauthAccountRepository as any,
    dep.dataSource as any,
  );
}

describe('AuthService refresh reuse', () => {
  it('returns invalid credentials on rotated token reuse', async () => {
    const userSessionRepository = {
      findOne: jest.fn().mockResolvedValue({
        id: 's1',
        userId: 'u1',
        familyId: 'f1',
        rotatedAt: new Date(),
      }),
    };

    const dataSource = {
      transaction: jest.fn(async (cb: any) =>
        cb({ update: jest.fn(), increment: jest.fn() }),
      ),
    };

    const auditLogService = { log: jest.fn() };

    const service = createService({ userSessionRepository, dataSource, auditLogService });

    await expect(service.refresh('rt', {})).rejects.toMatchObject({
      code: AppErrorCode.INVALID_CREDENTIALS,
    });

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(auditLogService.log).toHaveBeenCalled();
  });
});
