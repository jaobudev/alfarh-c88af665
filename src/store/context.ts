import { createContext } from 'react';
import type { Action, State } from './store';

// Keep context identity independent of reducer/provider hot updates.
// This contains no application data; provider state still resets on reload.
export const StoreContext = createContext<{
  state: State;
  dispatch: (action: Action) => void;
} | null>(null);