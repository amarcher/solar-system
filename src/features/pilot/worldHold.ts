import { createContext } from 'react';

// Start from the same frontmost raycast hit that indicates an orbit.
export const WorldHold = createContext<((id: string, event: PointerEvent) => void) | undefined>(undefined);
