import { DummyWorkHelper } from '../../../src/security/dummy/dummy-work.helper';
import { PasswordService } from '../../../src/security/password/password.service';

describe('DummyWorkHelper', () => {
  it('runs dummy verify work', async () => {
    const passwordService = {
      verifyDummy: jest.fn().mockResolvedValue(undefined),
    } as unknown as PasswordService;

    const helper = new DummyWorkHelper(passwordService);

    await helper.run();

    expect(passwordService.verifyDummy).toHaveBeenCalledTimes(1);
  });
});
