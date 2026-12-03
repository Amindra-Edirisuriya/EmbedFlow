import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        // Don't retry client errors (4xx); retry network/5xx once.
        if (axios.isAxiosError(error) && error.response && error.response.status < 500) return false;
        return count < 1;
      },
    },
  },
});
