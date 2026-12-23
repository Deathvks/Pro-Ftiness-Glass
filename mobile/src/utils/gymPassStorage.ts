/* mobile/src/utils/gymPassStorage.ts */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type GymPassFormat =
  | 'qr'
  | 'code128'
  | 'ean13'
  | 'ean8'
  | 'code39'
  | 'upca'
  | 'itf'
  | 'image';

export interface GymPassItem {
  id: string;
  name: string;
  value: string;
  format: GymPassFormat;
  imageUri?: string | null;
  createdAt: string;
}

const getStorageKey = (userId?: string | number | null) =>
  `pfg_gym_passes_v1_${userId || 'local'}`;

export const mapExpoBarcodeType = (rawType?: string): GymPassFormat => {
  const key = String(rawType || '').toLowerCase();
  if (key.includes('qr')) return 'qr';
  if (key.includes('ean13') || key.includes('ean_13')) return 'ean13';
  if (key.includes('ean8') || key.includes('ean_8')) return 'ean8';
  if (key.includes('upc_a') || key.includes('upca')) return 'upca';
  if (key.includes('code39') || key.includes('code_39')) return 'code39';
  if (key.includes('itf')) return 'itf';
  return 'code128';
};

export const getJsBarcodeFormat = (format: GymPassFormat): string => {
  switch (format) {
    case 'ean13':
      return 'EAN13';
    case 'ean8':
      return 'EAN8';
    case 'upca':
      return 'UPC';
    case 'code39':
      return 'CODE39';
    case 'itf':
      return 'ITF';
    default:
      return 'CODE128';
  }
};

export const loadGymPasses = async (
  userId?: string | number | null
): Promise<GymPassItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveGymPasses = async (
  userId: string | number | null | undefined,
  passes: GymPassItem[]
): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(passes));
    return true;
  } catch {
    return false;
  }
};
