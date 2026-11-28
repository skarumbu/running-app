import { installGlobalErrorHandlers } from './globalErrorHandlers';
import { trackEvent, trackException } from './telemetry';

jest.mock('./telemetry', () => ({
  trackException: jest.fn(),
  trackEvent: jest.fn(),
  toError: (e: unknown) => (e instanceof Error ? e : new Error(String(e))),
}));

test('installs listeners that report errors and rejections, and emits app_start', () => {
  installGlobalErrorHandlers();
  expect(trackEvent).toHaveBeenCalledWith('app_start');

  const err = new Error('uncaught');
  window.dispatchEvent(new ErrorEvent('error', { error: err, message: 'uncaught' }));
  expect(trackException).toHaveBeenCalledWith(err, expect.objectContaining({ source: 'window.onerror' }));

  const ev = new Event('unhandledrejection') as any;
  ev.reason = new Error('rejected');
  window.dispatchEvent(ev);
  expect(trackException).toHaveBeenCalledWith(ev.reason, { source: 'unhandledrejection' });
});
