import { UserProfile } from '../store/useChatStore';

export const getFirstName = (user: UserProfile | null | undefined): string => {
  if (!user) return '';

  const name = user.name?.trim();
  if (name) {
    const firstName = name.split(' ')[0];
    return `${firstName.charAt(0).toUpperCase()}${firstName.slice(1)}`;
  }

  const email = user.email?.trim();
  if (email) {
    const raw = email.split('@')[0];
    return `${raw.charAt(0).toUpperCase()}${raw.slice(1)}`;
  }

  return 'User';
};
