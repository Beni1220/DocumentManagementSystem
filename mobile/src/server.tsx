import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

const storageKey = 'dms.server';
const ServerContext = createContext({
  server: '',
  ready: false,
  save: async (_server: string) => {},
});

export function ServerProvider({ children }: PropsWithChildren) {
  const [server, setServer] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((stored) => setServer(stored ?? ''))
      .catch(() => setServer(''))
      .finally(() => setReady(true));
  }, []);

  async function save(value: string) {
    await AsyncStorage.setItem(storageKey, value);
    setServer(value);
  }

  return <ServerContext.Provider value={{ server, ready, save }}>{children}</ServerContext.Provider>;
}

export function useServer() {
  return useContext(ServerContext);
}
