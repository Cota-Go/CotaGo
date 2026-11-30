export interface AuthenticationProvider {
  verifyUser(token: string): Promise<{ privyUserId: string }>;
}
