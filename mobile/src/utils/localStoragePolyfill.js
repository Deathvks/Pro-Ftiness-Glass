import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SECURE_KEYS = new Set(['pro_fitness_token', 'fittrack_token']);
const canUseSecureStore = Platform.OS !== 'web';
const getFallbackKey = (key) => `@pfg_token_fb:${key}`;

// Polyfill global crypto para React Native / Hermes
if (typeof global.crypto === 'undefined' || !global.crypto) {
  global.crypto = {
    getRandomValues: (array) => Crypto.getRandomValues(array),
    randomUUID: () => Crypto.randomUUID(),
  };
} else {
  if (!global.crypto.getRandomValues) {
    global.crypto.getRandomValues = (array) => Crypto.getRandomValues(array);
  }
  if (!global.crypto.randomUUID) {
    global.crypto.randomUUID = () => Crypto.randomUUID();
  }
}
if (typeof globalThis !== 'undefined') {
  globalThis.crypto = global.crypto;
}
if (typeof window !== 'undefined') {
  window.crypto = global.crypto;
}

const memoryStore = {};

export const setSecureTokenItem = (key, value) => {
  const stringVal = String(value);
  const fbKey = getFallbackKey(key);
  memoryStore[key] = stringVal;
  if (canUseSecureStore) {
    // Guardamos respaldo inmediato por si el Keystore de Android falla o se reinicia en Expo Go,
    // y solo lo retiramos cuando SecureStore confirma escritura + lectura.
    AsyncStorage.setItem(fbKey, stringVal).catch(() => {});
    SecureStore.setItemAsync(key, stringVal)
      .then(async () => {
        try {
          const check = await SecureStore.getItemAsync(key);
          if (check === stringVal) {
            await AsyncStorage.removeItem(fbKey).catch(() => {});
            await AsyncStorage.removeItem(key).catch(() => {});
          }
        } catch {
          // Mantenemos respaldo en AsyncStorage si Keystore no logra descifrar en este dispositivo
        }
      })
      .catch((err) => {
        console.warn('[SecureStore] Error guardando token, usando respaldo local:', err?.message || err);
      });
  } else {
    AsyncStorage.setItem(key, stringVal).catch(() => {});
  }
};

export const removeSecureTokenItem = (key) => {
  delete memoryStore[key];
  if (canUseSecureStore) {
    SecureStore.deleteItemAsync(key).catch(() => {});
  }
  AsyncStorage.removeItem(getFallbackKey(key)).catch(() => {});
  AsyncStorage.removeItem(key).catch(() => {});
};

export const initLocalStorage = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const pairs = await AsyncStorage.multiGet(keys);
    pairs.forEach(([key, value]) => {
      memoryStore[key] = value;
    });

    if (canUseSecureStore) {
      for (const secureKey of SECURE_KEYS) {
        const fbKey = getFallbackKey(secureKey);
        let secureVal = null;
        try {
          secureVal = await SecureStore.getItemAsync(secureKey);
        } catch (secErr) {
          console.warn(`[SecureStore] Error leyendo ${secureKey}:`, secErr?.message || secErr);
          await SecureStore.deleteItemAsync(secureKey).catch(() => {});
        }

        const fallbackVal = memoryStore[fbKey] || memoryStore[secureKey];
        if (secureVal) {
          memoryStore[secureKey] = secureVal;
          // Limpiar copias previas una vez confirmada lectura cifrada
          if (memoryStore[fbKey] !== undefined) {
            delete memoryStore[fbKey];
            AsyncStorage.removeItem(fbKey).catch(() => {});
          }
          if (keys.includes(secureKey)) {
            AsyncStorage.removeItem(secureKey).catch(() => {});
          }
        } else if (fallbackVal) {
          memoryStore[secureKey] = String(fallbackVal);
          // Reintentamos migrar a SecureStore sin borrar respaldo si Keystore vuelve a fallar
          try {
            await SecureStore.setItemAsync(secureKey, String(fallbackVal));
            const verified = await SecureStore.getItemAsync(secureKey);
            if (verified === String(fallbackVal)) {
              delete memoryStore[fbKey];
              await AsyncStorage.removeItem(fbKey).catch(() => {});
              await AsyncStorage.removeItem(secureKey).catch(() => {});
            }
          } catch (migErr) {
            console.warn(`[SecureStore] Error migrando ${secureKey}:`, migErr?.message || migErr);
          }
        }
      }
    }
  } catch (e) {
    console.error('Error loading storage to memory', e);
  }
};

global.localStorage = {
  getItem: (key) => memoryStore[key] || null,
  setItem: (key, value) => {
    if (SECURE_KEYS.has(key)) {
      setSecureTokenItem(key, value);
      return;
    }
    memoryStore[key] = String(value);
    AsyncStorage.setItem(key, String(value)).catch(() => {});
  },
  removeItem: (key) => {
    if (SECURE_KEYS.has(key)) {
      removeSecureTokenItem(key);
      return;
    }
    delete memoryStore[key];
    AsyncStorage.removeItem(key).catch(() => {});
  },
  clear: () => {
    Object.keys(memoryStore).forEach(key => delete memoryStore[key]);
    if (canUseSecureStore) {
      SECURE_KEYS.forEach((key) => {
        SecureStore.deleteItemAsync(key).catch(() => {});
      });
    }
    AsyncStorage.clear().catch(() => {});
  }
};

if (typeof window === 'undefined') {
  global.window = {
    location: { origin: '' },
    matchMedia: () => ({ matches: false })
  };
}
if (typeof navigator === 'undefined') {
  global.navigator = {};
}
