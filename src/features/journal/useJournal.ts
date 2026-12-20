import { createContext, useContext } from 'react';
import type { Bookmark } from '../../journey/bookmark';
export type Request = { chapter: Bookmark } | { story: string } | { link: () => string | undefined };
export const Access = createContext<(request?: Request) => void>(() => {});
export function useJournal() {
  return useContext(Access);
}
