import {
  PASSWORD_POLICY_REGEX,
  isValidPasswordPolicy,
} from '../../../src/security/password/password-policy';

describe('password policy', () => {
  it('accepts a valid password', () => {
    expect(isValidPasswordPolicy('StrongPass1!')).toBe(true);
    expect(PASSWORD_POLICY_REGEX.test('StrongPass1!')).toBe(true);
  });

  it('rejects invalid passwords', () => {
    expect(isValidPasswordPolicy('Short1!')).toBe(false);
    expect(isValidPasswordPolicy('NoSpecial123')).toBe(false);
    expect(isValidPasswordPolicy('nospecial1!')).toBe(false);
    expect(isValidPasswordPolicy('NOLOWER1!')).toBe(false);
    expect(isValidPasswordPolicy('Has Space1!')).toBe(false);
    expect(isValidPasswordPolicy('A1!aaaa')).toBe(false);
  });
});
