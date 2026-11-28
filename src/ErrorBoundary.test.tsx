import React from 'react';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary';
import { trackException } from './lib/telemetry';

jest.mock('./lib/telemetry', () => ({ trackException: jest.fn(), trackEvent: jest.fn(), toError: (e: unknown) => e }));

function Boom(): React.ReactElement { throw new Error('render boom'); }

test('reports a render error and shows the fallback', () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<ErrorBoundary><Boom /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
  expect(trackException).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'render boom' }),
    expect.objectContaining({ source: 'react_error_boundary' }),
  );
  spy.mockRestore();
});

test('renders children when nothing throws', () => {
  render(<ErrorBoundary><p>fine</p></ErrorBoundary>);
  expect(screen.getByText('fine')).toBeInTheDocument();
});
