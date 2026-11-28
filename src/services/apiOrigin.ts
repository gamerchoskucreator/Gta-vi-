import { Capacitor } from '@capacitor/core';

const DEFAULT_HOSTED_ORIGIN =
  'https://ais-pre-jironpsrknngo4ygtv5kl6-1012777621550.asia-southeast1.run.app';

export function getBackendHttpOrigin(): string {
  const envUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/$/, '');
  if (Capacitor.isNativePlatform()) {
    return DEFAULT_HOSTED_ORIGIN;
  }
  return '';
}

export function getBackendWsUrl(): string {
  const envUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (envUrl) {
    return `${envUrl.replace(/\/$/, '').replace(/^http/, 'ws')}/ws`;
  }
  if (Capacitor.isNativePlatform()) {
    return `${DEFAULT_HOSTED_ORIGIN.replace(/^http/, 'ws')}/ws`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}
