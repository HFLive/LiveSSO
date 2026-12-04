export function credentialPassword(userId: string, accounts: readonly { accountId: string; password: string | null }[]) {
  const account = accounts.find(({ accountId }) => accountId === userId) ?? accounts[0];
  return account?.password;
}
