// src/lib/telemetry.ts
import { ApplicationInsights } from '@microsoft/applicationinsights-web';
import { Capacitor } from '@capacitor/core';

// Telemetry must never be the reason the app fails to start or keeps running:
// init is wrapped, every call is wrapped, and with no connection string (or a
// failed init) everything degrades to console output.

const connectionString = process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING;

function safePlatform(): string {
  try {
    return Capacitor.isNativePlatform() ? `native-${Capacitor.getPlatform()}` : 'web';
  } catch {
    return 'unknown';
  }
}

function init(): ApplicationInsights | null {
  if (!connectionString) return null;
  try {
    const ai = new ApplicationInsights({
      config: {
        connectionString,
        // Wrapping global fetch is a risk for no launch-diagnosis benefit.
        disableFetchTracking: true,
        // globalErrorHandlers.ts owns window error / unhandledrejection capture.
        disableExceptionTracking: true,
      },
    });
    ai.loadAppInsights();

    const buildSha = process.env.REACT_APP_BUILD_SHA || 'dev';
    const platform = safePlatform();
    ai.addTelemetryInitializer(envelope => {
      envelope.data = { ...envelope.data, buildSha, appVersion: buildSha, platform };
      return true;
    });

    // The SDK batches; push the queue out when the page is going away.
    const flush = () => { try { ai.flush(); } catch { /* ignore */ } };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    window.addEventListener('pagehide', flush);
    return ai;
  } catch (e) {
    console.error('[telemetry] init failed, telemetry disabled', e);
    return null;
  }
}

const appInsights = init();

function safeStringify(v: unknown): string {
  try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
}

export function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(typeof e === 'string' ? e : safeStringify(e));
}

export function trackException(error: Error, properties?: Record<string, unknown>): void {
  try {
    if (appInsights) {
      appInsights.trackException({ exception: error, properties });
      return;
    }
  } catch { /* fall through to console */ }
  console.error('[telemetry]', error, properties);
}

export function trackEvent(name: string, properties?: Record<string, unknown>): void {
  try {
    if (appInsights) {
      appInsights.trackEvent({ name }, properties);
      return;
    }
  } catch { /* fall through to console */ }
  console.log('[telemetry]', name, properties);
}
