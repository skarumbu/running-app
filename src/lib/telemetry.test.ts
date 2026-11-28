// src/lib/telemetry.test.ts
export {};

const mockTrackException = jest.fn();
const mockTrackEvent = jest.fn();
const mockLoadAppInsights = jest.fn();
const mockAddInitializer = jest.fn();
const mockFlush = jest.fn();

jest.mock('@microsoft/applicationinsights-web', () => ({
  ApplicationInsights: jest.fn().mockImplementation(() => ({
    loadAppInsights: mockLoadAppInsights,
    trackException: mockTrackException,
    trackEvent: mockTrackEvent,
    addTelemetryInitializer: mockAddInitializer,
    flush: mockFlush,
  })),
}));

describe('telemetry', () => {
  const originalEnv = process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING;
  let consoleErrorSpy: jest.SpyInstance;
  let consoleLogSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.resetModules();
    mockTrackException.mockClear();
    mockTrackEvent.mockClear();
    mockLoadAppInsights.mockReset();
    mockAddInitializer.mockClear();
    mockFlush.mockClear();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = originalEnv;
    consoleErrorSpy.mockRestore();
    consoleLogSpy.mockRestore();
  });

  test('when configured, trackException calls through to the SDK', () => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = 'InstrumentationKey=fake';
    const { trackException } = require('./telemetry');
    const error = new Error('boom');
    trackException(error, { where: 'test' });
    expect(mockTrackException).toHaveBeenCalledWith({ exception: error, properties: { where: 'test' } });
  });

  test('when configured, trackEvent calls through to the SDK', () => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = 'InstrumentationKey=fake';
    const { trackEvent } = require('./telemetry');
    trackEvent('sign_in_attempt', { platform: 'ios' });
    expect(mockTrackEvent).toHaveBeenCalledWith({ name: 'sign_in_attempt' }, { platform: 'ios' });
  });

  test('when unconfigured, trackException falls back to console.error without throwing', () => {
    delete process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING;
    const { trackException } = require('./telemetry');
    const error = new Error('boom');
    expect(() => trackException(error, { where: 'test' })).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalledWith('[telemetry]', error, { where: 'test' });
    expect(mockTrackException).not.toHaveBeenCalled();
  });

  test('when unconfigured, trackEvent falls back to console.log without throwing', () => {
    delete process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING;
    const { trackEvent } = require('./telemetry');
    expect(() => trackEvent('sign_in_attempt', { platform: 'ios' })).not.toThrow();
    expect(consoleLogSpy).toHaveBeenCalledWith('[telemetry]', 'sign_in_attempt', { platform: 'ios' });
    expect(mockTrackEvent).not.toHaveBeenCalled();
  });

  test('a throwing SDK init disables telemetry instead of crashing the import', () => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = 'InstrumentationKey=fake';
    mockLoadAppInsights.mockImplementation(() => { throw new Error('sdk init failed'); });
    let mod: any;
    expect(() => { mod = require('./telemetry'); }).not.toThrow();
    expect(() => mod.trackEvent('x')).not.toThrow();
    expect(mockTrackEvent).not.toHaveBeenCalled();
    expect(consoleLogSpy).toHaveBeenCalledWith('[telemetry]', 'x', undefined);
  });

  test('a throwing track call falls back to console', () => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = 'InstrumentationKey=fake';
    mockTrackException.mockImplementationOnce(() => { throw new Error('send failed'); });
    const { trackException } = require('./telemetry');
    expect(() => trackException(new Error('boom'))).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  test('when configured it adds a platform/build initializer and flushes on pagehide', () => {
    process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING = 'InstrumentationKey=fake';
    require('./telemetry');
    expect(mockAddInitializer).toHaveBeenCalledTimes(1);
    const envelope: any = { data: { a: 1 } };
    expect(mockAddInitializer.mock.calls[0][0](envelope)).toBe(true);
    expect(envelope.data).toEqual(expect.objectContaining({ a: 1, platform: 'web', buildSha: expect.any(String) }));
    window.dispatchEvent(new Event('pagehide'));
    expect(mockFlush).toHaveBeenCalled();
  });

  test('when unconfigured the SDK is never constructed', () => {
    delete process.env.REACT_APP_APPINSIGHTS_CONNECTION_STRING;
    require('./telemetry');
    expect(mockLoadAppInsights).not.toHaveBeenCalled();
  });
});
