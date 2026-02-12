import { ConfigService } from '@nestjs/config';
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
    mfaService: {
      decryptSecret: jest.fn().mockReturnValue('secret'),
      verifyCode: jest.fn().mockReturnValue(true),
    },
    googleOauthAdapter: { verifyIdToken: jest.fn() },
    auditLogService: { log: jest.fn() },
    userRepository: { findOne: jest.fn(), increment: jest.fn(), update: jest.fn() },
    userTokenRepository: { findOne: jest.fn(), save: jest.fn(), create: jest.fn() },
    userSessionRepository: { findOne: jest.fn(), update: jest.fn(), save: jest.fn(), create: jest.fn() },
    mfaTotpRepository: { findOne: jest.fn().mockResolvedValue({
      userId: 'u1',
      secretCiphertext: Buffer.from('a'),
      secretIv: Buffer.from('b'),
      secretTag: Buffer.from('c'),
      status: 'PENDING',
    }) },
    recoveryRepository: { findOne: jest.fn(), save: jest.fn() },
    passwordHistoryRepository: { insert: jest.fn() },
    oauthAccountRepository: { findOne: jest.fn(), save: jest.fn(), create: jest.fn() },
    dataSource: {
      transaction: jest.fn(async (cb: any) => {
        const manager = {
          update: jest.fn(),
          increment: jest.fn(),
          delete: jest.fn(),
          insert: jest.fn(),
        };
        await cb(manager);
        return manager;
      }),
    },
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

describe('AuthService MFA flows', () => {
  it('activate mfa creates recovery codes in transaction', async () => {
    const dataSource = {
      transaction: jest.fn(async (cb: any) => {
        const manager = {
          update: jest.fn(),
          increment: jest.fn(),
          delete: jest.fn(),
          insert: jest.fn(),
        };
        await cb(manager);
        return manager;
      }),
    };

    const service = createService({ dataSource });

    await expect(service.activateMfa('u1', { code: '123456' })).resolves.toBeUndefined();
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });

  it('disable mfa succeeds for valid code/recovery', async () => {
    const service = createService();

    await expect(
      service.disableMfa('u1', { codeOrRecovery: '123456' }),
    ).resolves.toBeUndefined();
  });
});
