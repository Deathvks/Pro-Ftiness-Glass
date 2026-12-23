/* frontend/src/utils/gymPassStorage.js */

const getStorageKey = (userId) => `pfg_gym_passes_v1_${userId || 'local'}`;

export const SUPPORTED_PASS_FORMATS = [
  { id: 'qr', label: 'QR' },
  { id: 'code128', label: 'Código de barras (CODE 128)' },
  { id: 'ean13', label: 'EAN-13' },
  { id: 'ean8', label: 'EAN-8' },
  { id: 'code39', label: 'CODE 39' },
  { id: 'upca', label: 'UPC-A' },
  { id: 'itf', label: 'ITF' },
  { id: 'image', label: 'Imagen guardada' },
];

export const mapHtml5FormatToPassFormat = (rawFormatName = '') => {
  const key = String(rawFormatName || '').toUpperCase();
  if (key.includes('QR')) return 'qr';
  if (key.includes('EAN_13') || key.includes('EAN13')) return 'ean13';
  if (key.includes('EAN_8') || key.includes('EAN8')) return 'ean8';
  if (key.includes('UPC_A') || key.includes('UPCA')) return 'upca';
  if (key.includes('CODE_39') || key.includes('CODE39')) return 'code39';
  if (key.includes('ITF')) return 'itf';
  return 'code128';
};

export const getJsBarcodeFormat = (passFormat) => {
  switch (passFormat) {
    case 'ean13': return 'EAN13';
    case 'ean8': return 'EAN8';
    case 'upca': return 'UPC';
    case 'code39': return 'CODE39';
    case 'itf': return 'ITF';
    default: return 'CODE128';
  }
};

export const loadGymPasses = (userId) => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveGymPasses = (userId, passes) => {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(passes));
    return true;
  } catch {
    return false;
  }
};

export const compressImageToDataUrl = (file, maxWidth = 900, quality = 0.85) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
