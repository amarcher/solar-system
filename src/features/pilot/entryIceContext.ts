import { createContext } from 'react';
import type { IcePatch } from './entryIce';

export const EntryIce = createContext<ReadonlyMap<number, IcePatch> | null>(null);
