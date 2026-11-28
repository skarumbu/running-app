import { trackEvent, trackException, toError } from './telemetry';

/** Reports uncaught JS errors and unhandled promise rejections, and marks app start. */
export function installGlobalErrorHandlers(): void {
  window.addEventListener('error', ev => {
    trackException(ev.error ? toError(ev.error) : new Error(ev.message || 'window error'), {
      source: 'window.onerror', file: ev.filename, line: ev.lineno, col: ev.colno,
    });
  });
  window.addEventListener('unhandledrejection', ev => {
    trackException(toError(ev.reason), { source: 'unhandledrejection' });
  });
  trackEvent('app_start');
}
