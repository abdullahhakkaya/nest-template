describe.skip('Auth API Contract E2E (requires postgres + redis + worker)', () => {
  it('register/login/refresh/logout lifecycle', () => {
    // TODO: start from clean DB and assert full cookie + token contract.
  });

  it('refresh reuse detection revokes family and invalidates token version', () => {
    // TODO: assert REFRESH_REUSE_DETECTED flow and cookie clearing.
  });

  it('enumeration-safe forgot/send always 200 with min duration', () => {
    // TODO: assert identical response and timing bounds.
  });

  it('email verify + reset token confirmation flows', () => {
    // TODO: assert token hashing storage and token invalidation paths.
  });

  it('mfa totp setup/activate/disable including recovery codes', () => {
    // TODO: assert exactly 10 recovery codes and logout-all behavior.
  });

  it('google oauth flow with nonce/id_token validation', () => {
    // TODO: assert invalid token path returns generic credential failure.
  });
});
