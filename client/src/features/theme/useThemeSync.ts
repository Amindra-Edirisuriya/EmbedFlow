import { useCallback } from 'react';
import { useAuth } from '@/features/auth/context';
import { authService } from '@/services/auth.service';
import type { ThemePreference } from '@/types';
import { useTheme } from './context';

/** Changes the theme locally and saves it to the user's server-side preferences. */
export function useThemeSync() {
  const theme = useTheme();
  const { user, setUser } = useAuth();
  const apply = useCallback(
    (pref: ThemePreference) => {
      theme.setPreference(pref);
      if (user && user.preferences.theme !== pref) {
        authService
          .updatePreferences({ theme: pref })
          .then(setUser)
          .catch(() => undefined); // local preference still applies if the save fails
      }
    },
    [theme, user, setUser],
  );
  const toggle = useCallback(() => apply(theme.resolved === 'dark' ? 'light' : 'dark'), [apply, theme.resolved]);
  return { ...theme, setPreference: apply, toggle };
}
