import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { RecaptchaService } from '../../../src/security/recaptcha/recaptcha.service';
import { RecaptchaGuard } from '../../../src/security/guards/recaptcha.guard';

describe('RecaptchaGuard', () => {
  it('allows valid recaptcha verification', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('login'),
    } as unknown as Reflector;

    const recaptchaService = {
      verifySoft: jest.fn().mockResolvedValue(true),
    } as unknown as RecaptchaService;

    const request = {
      path: '/auth/login',
      header: jest.fn().mockReturnValue('token'),
      clientIp: '127.0.0.1',
    } as unknown as Request;

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as unknown as ExecutionContext;

    const guard = new RecaptchaGuard(reflector, recaptchaService as unknown as RecaptchaService);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects invalid recaptcha verification', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('login'),
    } as unknown as Reflector;

    const recaptchaService = {
      verifySoft: jest.fn().mockResolvedValue(false),
    } as unknown as RecaptchaService;

    const request = {
      path: '/auth/login',
      header: jest.fn().mockReturnValue('token'),
      clientIp: '127.0.0.1',
      auditMeta: {},
    } as unknown as Request;

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as unknown as ExecutionContext;

    const guard = new RecaptchaGuard(reflector, recaptchaService);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
