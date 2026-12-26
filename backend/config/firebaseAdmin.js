/* backend/config/firebaseAdmin.js */
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

let initAttempted = false;

export const ensureFirebaseAdmin = () => {
  if (admin.apps.length > 0) return admin;
  if (initAttempted) return null;
  initAttempted = true;

  try {
    let serviceAccount = null;
    const serviceAccountPath = path.resolve('firebase-admin.json');

    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } else if (fs.existsSync(serviceAccountPath)) {
      serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
    }

    if (serviceAccount && !admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log('✅ Firebase Admin Inicializado correctamente (FCM + App Check).');
      return admin;
    }

    if (!serviceAccount) {
      console.warn('⚠️ Credenciales de Firebase Admin no encontradas (ni local ni en ENV). Push nativo y App Check no estarán disponibles.');
    }
  } catch (error) {
    console.error('❌ Error inicializando Firebase Admin:', error.message);
  }

  return null;
};

// Inicializar al importar para mantener el comportamiento previo de FCM
ensureFirebaseAdmin();

export const isFirebaseAdminReady = () => admin.apps.length > 0;

export default admin;
