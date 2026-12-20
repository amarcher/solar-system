import { createContext, useContext } from 'react';
export type Request = { story: string } | { link: () => string | undefined };
export const Access = createContext<(request?: Request) => void>(() => {});
export function useJournal() {
  return useContext(Access);
}
