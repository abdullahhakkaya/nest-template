import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { AppError, AppErrorCode } from '../../common/errors/app-error';
import { DUMMY_PASSWORD, setDummyHash } from './password.constants';

@Injectable()
export class PasswordService implements OnModuleInit {
  private readonly pepper: string;
  private dummyHash = '';

  constructor(private readonly configService: ConfigService) {
    this.pepper = this.configService.getOrThrow<string>('security.pepper');
  }

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hashRaw(DUMMY_PASSWORD);
    setDummyHash(this.dummyHash);
  }

  async hash(password: string): Promise<string> {
    return this.hashRaw(password);
  }

  async verify(password: string, hash: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, this.withPepper(password));
    } catch {
      return false;
    }
  }

  async verifyDummy(): Promise<void> {
    if (!this.dummyHash) {
      throw new AppError(
        AppErrorCode.INTERNAL,
        'Dummy hash not initialized',
        500,
      );
    }

    try {
      await argon2.verify(this.dummyHash, this.withPepper(DUMMY_PASSWORD));
    } catch {
      // Intentionally ignore result to keep deterministic timing behavior.
    }
  }

  getDummyHash(): string {
    return this.dummyHash;
  }

  private hashRaw(password: string): Promise<string> {
    return argon2.hash(this.withPepper(password), {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  private withPepper(password: string): string {
    return `${password}${this.pepper}`;
  }
}
