import React from 'react';
import { trackException } from './lib/telemetry';

interface State { failed: boolean }

/** Reports a render crash and shows a minimal fallback instead of a white screen. */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    trackException(error, { source: 'react_error_boundary', componentStack: info.componentStack });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24,
          background: 'var(--bg)', color: 'var(--ink)', fontFamily: 'var(--font-ui)', textAlign: 'center',
        }}
      >
        <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>Something went wrong</h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>The error was reported. Reload to try again.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            background: 'var(--ink)', color: 'var(--bg)', border: 0, borderRadius: 999,
            padding: '12px 24px', fontFamily: 'var(--font-ui)', fontSize: 16,
          }}
        >
          Reload
        </button>
      </div>
    );
  }
}
