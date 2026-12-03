/** Returns a refetchInterval for TanStack Query that polls only while a job is active. */
export const pollWhile =
  <T>(isActive: (data: T | undefined) => boolean, ms = 1500) =>
  (query: { state: { data: T | undefined } }) =>
    isActive(query.state.data) ? ms : false;
