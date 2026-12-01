import type { SocialProvider } from './alternate-auth';

export const smsEnabled = process.env.EXPO_PUBLIC_PRIVY_ENABLE_SMS === 'true';

const supportedSocialProviders: SocialProvider[] = ['google', 'apple', 'twitter'];
export const socialProviders = (process.env.EXPO_PUBLIC_PRIVY_SOCIAL_PROVIDERS ?? '')
  .split(',')
  .map((item) => item.trim().toLowerCase())
  .filter((item): item is SocialProvider => supportedSocialProviders.includes(item as SocialProvider));
