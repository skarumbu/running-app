import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { GoogleAuth } from '@southdevs/capacitor-google-auth';

jest.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
jest.mock('@southdevs/capacitor-google-auth', () => ({
  GoogleAuth: { initialize: jest.fn(), refresh: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
}));

function jwt(claims: Record<string, unknown>): string {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'none' })}.${b64(claims)}.sig`;
}
const FRESH = jwt({ sub: 'g1', email: 'r@x.com', name: 'Runner', exp: Math.floor(Date.now() / 1000) + 3600 });

const ga = GoogleAuth as unknown as Record<'initialize' | 'refresh' | 'signIn', jest.Mock>;

function Probe() {
  const { user, loading } = useAuth();
  return <span data-testid="user">{loading ? 'loading' : user ? user.email : 'signed out'}</span>;
}

beforeEach(() => {
  Object.values(ga).forEach(m => m.mockReset());
  sessionStorage.clear();
  localStorage.clear();
  localStorage.setItem('run_native_signed_in', '1');
  (global as any).fetch = jest.fn(() => Promise.resolve({ ok: false, status: 500, json: async () => ({}) }));
});

test('native relaunch: initialize finishes before refresh is called', async () => {
  const order: string[] = [];
  let finishInit: () => void = () => {};
  ga.initialize.mockImplementation(() => new Promise<void>(r => {
    order.push('initialize:start');
    finishInit = () => { order.push('initialize:done'); r(); };
  }));
  ga.refresh.mockImplementation(() => { order.push('refresh'); return Promise.resolve({ idToken: FRESH }); });

  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(ga.initialize).toHaveBeenCalled());
  // initialize is still pending: refresh must not have been called yet
  expect(ga.refresh).not.toHaveBeenCalled();
  finishInit();
  await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('r@x.com'));
  expect(order).toEqual(['initialize:start', 'initialize:done', 'refresh']);
  expect(ga.initialize).toHaveBeenCalledTimes(1);
});

test('initialize rejecting: refresh and signIn are never called, no crash', async () => {
  ga.initialize.mockRejectedValue(new Error('boom'));

  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('signed out'));
  expect(ga.refresh).not.toHaveBeenCalled();
  expect(ga.signIn).not.toHaveBeenCalled();
  // still marked as natively signed in, so a later launch can retry
  expect(localStorage.getItem('run_native_signed_in')).toBe('1');
});
