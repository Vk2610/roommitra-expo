import { Client, Versions } from '@stomp/stompjs';
import { getGraphQLEndpoint } from '../graphqlClient';
export function websocketEndpoint(): string {
  const url = new URL(getGraphQLEndpoint());
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Invalid realtime backend configuration.');
  if (!__DEV__ && url.protocol !== 'https:')
    throw new Error('Secure realtime backend configuration is required.');
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/ws';
  return url.toString();
}
export function createStompClient(): Client {
  // No polyfills or frame workarounds are installed/enabled without separate approval.
  if (typeof globalThis.TextEncoder !== 'function' || typeof globalThis.TextDecoder !== 'function')
    throw new Error(
      'Native text encoding support is unavailable. Realtime requires a separately approved compatibility solution.'
    );
  const endpoint = websocketEndpoint();
  return new Client({
    webSocketFactory: () => new WebSocket(endpoint, ['v12.stomp']),
    stompVersions: new Versions(['1.2']),
    reconnectDelay: 5000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    connectionTimeout: 15000,
    forceBinaryWSFrames: false,
    appendMissingNULLonIncoming: false,
    debug: () => {},
    logRawCommunication: false,
  });
}
