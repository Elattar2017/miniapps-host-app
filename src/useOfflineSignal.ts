import {useCallback, useEffect, useRef} from 'react';
import NetInfo from '@react-native-community/netinfo';

// Only use the system connection signal. Do not probe an external URL.
NetInfo.configure({reachabilityShouldRun: () => false});

export function useOfflineSignal() {
  const offline = useRef(false);
  useEffect(() => NetInfo.addEventListener(state => {
    offline.current = state.isConnected === false;
  }), []);
  return useCallback(() => offline.current, []);
}
