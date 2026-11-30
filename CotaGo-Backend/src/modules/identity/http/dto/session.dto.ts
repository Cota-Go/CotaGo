export type SessionResponseDto = {
  user: { id: string };
  wallet: { address: string };
};

export function parseBearerToken(header: string | null): string | null {
  return /^Bearer ([^\s]+)$/i.exec(header ?? "")?.[1] ?? null;
}
