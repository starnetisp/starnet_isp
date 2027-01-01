import { useSyncExternalStore } from 'react';
import { Connection, connectionState, subscribeConnection } from '@/lib/connection';

export function useConnection(): Connection {
  return useSyncExternalStore(subscribeConnection, connectionState, () => 'online');
}

export function useNetworkStatus() {
  return useConnection() === 'online';
}
