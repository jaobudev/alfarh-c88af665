import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreProvider, useStore } from '@/store/store';
import { StoreContext } from '@/store/context';

afterEach(cleanup);

function Consumer() {
  const { state, dispatch } = useStore();
  return <button onClick={() => dispatch({ type: 'setRole', role: 'ti' })}>{state.role}</button>;
}

describe('stable store provider boundary', () => {
  it('provider and consumers share the isolated context and dispatch normally', () => {
    render(<StoreProvider><Consumer /></StoreProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'rrhh' }));
    expect(screen.getByRole('button', { name: 'ti' })).toBeInTheDocument();
  });

  it('an existing context provider remains compatible with the store hook', async () => {
    const { initialState } = await import('@/store/store');
    render(<StoreContext.Provider value={{ state: initialState(), dispatch: () => {} }}><Consumer /></StoreContext.Provider>);
    expect(screen.getByRole('button', { name: 'rrhh' })).toBeInTheDocument();
  });
});