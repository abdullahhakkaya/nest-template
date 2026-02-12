import { Injectable } from '@nestjs/common';
import { PasswordService } from '../password/password.service';

@Injectable()
export class DummyWorkHelper {
  constructor(private readonly passwordService: PasswordService) {}

  async run(): Promise<void> {
    await this.passwordService.verifyDummy();
  }
}
