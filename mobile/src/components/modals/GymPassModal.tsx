/* mobile/src/components/modals/GymPassModal.tsx */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import Svg, { Rect } from 'react-native-svg';
import QRCode from 'qrcode';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const JsBarcode = require('jsbarcode');
import * as Haptics from 'expo-haptics';
import { FontAwesome5 } from '@expo/vector-icons';

import { useAppColors } from '@/hooks/useAppColors';
import { useToast } from '@/hooks/useToast';
import useAppStore from '@/store/useAppStore';
import { getContrastTextColor } from '@/utils/colorUtils';
import {
  getJsBarcodeFormat,
  loadGymPasses,
  mapExpoBarcodeType,
  saveGymPasses,
  type GymPassFormat,
  type GymPassItem,
} from '@/utils/gymPassStorage';

const SCAN_TYPES: BarcodeType[] = [
  'qr',
  'ean13',
  'ean8',
  'code128',
  'code39',
  'upc_a',
  'itf14',
];

function QrSvg({ value, size = 220 }: { value: string; size?: number }) {
  const matrix = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const data = qr.modules.data;
      const quiet = 2;
      const total = count + quiet * 2;
      const rects: { x: number; y: number }[] = [];
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (data[r * count + c]) {
            rects.push({ x: c + quiet, y: r + quiet });
          }
        }
      }
      return { total, rects };
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return <Text style={styles.fallbackCodeText}>{value}</Text>;
  }

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${matrix.total} ${matrix.total}`}>
      <Rect x={0} y={0} width={matrix.total} height={matrix.total} fill="#FFFFFF" />
      {matrix.rects.map((cell, i) => (
        <Rect key={i} x={cell.x} y={cell.y} width={1.02} height={1.02} fill="#000000" />
      ))}
    </Svg>
  );
}

function BarcodeSvg({
  value,
  format,
  width = 280,
  height = 96,
}: {
  value: string;
  format: GymPassFormat;
  width?: number;
  height?: number;
}) {
  const bars = useMemo(() => {
    const compute = (fmt: string) => {
      const out: { encodings?: { data?: string }[] } = {};
      JsBarcode(out, value, { format: fmt });
      const binary = (out.encodings || []).map(e => e.data || '').join('');
      if (!binary) throw new Error('empty');
      return binary;
    };
    try {
      return compute(getJsBarcodeFormat(format));
    } catch {
      try {
        return compute('CODE128');
      } catch {
        return null;
      }
    }
  }, [value, format]);

  if (!bars) {
    return <Text style={styles.fallbackCodeText}>{value}</Text>;
  }

  const quiet = 8;
  const totalWidth = bars.length + quiet * 2;
  const rects: { x: number; w: number }[] = [];
  let start = -1;
  for (let i = 0; i < bars.length; i++) {
    if (bars[i] === '1' && start === -1) start = i;
    else if (bars[i] !== '1' && start !== -1) {
      rects.push({ x: start + quiet, w: i - start });
      start = -1;
    }
  }
  if (start !== -1) rects.push({ x: start + quiet, w: bars.length - start });

  return (
    <View style={{ alignItems: 'center', width: '100%' }}>
      <Svg width={width} height={height} viewBox={`0 0 ${totalWidth} ${height}`}>
        <Rect x={0} y={0} width={totalWidth} height={height} fill="#FFFFFF" />
        {rects.map((r, i) => (
          <Rect key={i} x={r.x} y={6} width={r.w} height={height - 12} fill="#000000" />
        ))}
      </Svg>
      <Text style={styles.barcodeLabel}>{value}</Text>
    </View>
  );
}

function PassGraphic({ pass, large = false }: { pass: GymPassItem; large?: boolean }) {
  if (pass.format === 'qr') {
    return <QrSvg value={pass.value} size={large ? 290 : 210} />;
  }
  if (pass.format === 'image' && pass.imageUri) {
    return (
      <Image
        source={{ uri: pass.imageUri }}
        style={{
          width: '100%',
          height: large ? 420 : 220,
          borderRadius: 10,
        }}
        resizeMode="contain"
      />
    );
  }
  return (
    <BarcodeSvg
      value={pass.value}
      format={pass.format}
      width={large ? 310 : 250}
      height={large ? 130 : 92}
    />
  );
}

interface GymPassModalProps {
  visible: boolean;
  onClose: () => void;
  userId?: string | number | null;
  onPassesChange?: (count: number) => void;
}

export function GymPassModal({
  visible,
  onClose,
  userId,
  onPassesChange,
}: GymPassModalProps) {
  const insets = useSafeAreaInsets();
  const colors = useAppColors();
  const theme = useAppStore(state => state.theme) || 'oled';
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const contrastText = getContrastTextColor(colors.tint);
  const { showToast } = useToast();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [passes, setPasses] = useState<GymPassItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'view' | 'add' | 'scan' | 'manual'>('view');
  const [fullscreenPass, setFullscreenPass] = useState<GymPassItem | null>(null);
  const [passName, setPassName] = useState('');
  const [manualValue, setManualValue] = useState('');
  const [manualFormat, setManualFormat] = useState<'qr' | 'code128'>('qr');
  const [processing, setProcessing] = useState(false);
  const [scanLock, setScanLock] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setScanLock(false);
    loadGymPasses(userId).then(loaded => {
      setPasses(loaded);
      setSelectedId(loaded[0]?.id || null);
      setMode(loaded.length > 0 ? 'view' : 'add');
    });
  }, [visible, userId]);

  const persistNewPass = async (payload: {
    name: string;
    value: string;
    format: GymPassFormat;
    imageUri?: string | null;
  }) => {
    const newPass: GymPassItem = {
      id: `pass_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: (payload.name || 'Mi Gimnasio').trim().slice(0, 48),
      value: payload.value,
      format: payload.format,
      imageUri: payload.imageUri || null,
      createdAt: new Date().toISOString(),
    };
    const next = [newPass, ...passes];
    const ok = await saveGymPasses(userId, next);
    if (!ok) {
      showToast('No se pudo guardar el pase en el dispositivo.', 'error');
      return;
    }
    setPasses(next);
    setSelectedId(newPass.id);
    setPassName('');
    setManualValue('');
    setMode('view');
    onPassesChange?.(next.length);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(
      payload.format === 'image'
        ? 'Captura guardada en este dispositivo.'
        : 'Código leído y optimizado en alta nitidez.',
      'success'
    );
  };

  const handlePickImage = async () => {
    setProcessing(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        base64: Platform.OS !== 'web',
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      // Intentar decodificar QR o código de barras desde la captura
      try {
        const scanned = await scanFromURLAsync(asset.uri, SCAN_TYPES);
        if (scanned && scanned.length > 0 && scanned[0].data) {
          const detectedFormat = mapExpoBarcodeType(scanned[0].type);
          await persistNewPass({
            name: passName.trim() || 'Mi Gimnasio',
            value: String(scanned[0].data).trim(),
            format: detectedFormat,
          });
          return;
        }
      } catch {
        // Fallback abajo: guardar la propia imagen si no se pudo leer el código
      }

      const fallbackUri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;

      await persistNewPass({
        name: passName.trim() || 'Mi Gimnasio',
        value: '',
        format: 'image',
        imageUri: fallbackUri,
      });
    } catch {
      showToast('No se pudo abrir la galería.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleOpenScanner = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        showToast('Necesitas permitir el acceso a la cámara para escanear.', 'error');
        return;
      }
    }
    setScanLock(false);
    setMode('scan');
  };

  const handleScanned = (result: BarcodeScanningResult) => {
    if (scanLock || !result?.data) return;
    setScanLock(true);
    const fmt = mapExpoBarcodeType(result.type);
    void persistNewPass({
      name: passName.trim() || 'Mi Gimnasio',
      value: String(result.data).trim(),
      format: fmt,
    });
  };

  const handleManualSave = () => {
    const clean = manualValue.trim();
    if (!clean) {
      showToast('Introduce el contenido del código o número de socio.', 'error');
      return;
    }
    void persistNewPass({
      name: passName.trim() || 'Mi Gimnasio',
      value: clean,
      format: manualFormat,
    });
  };

  const handleDeletePress = (pass: GymPassItem) => {
    Alert.alert(
      'Eliminar pase',
      `¿Seguro que quieres borrar "${pass.name}" de este dispositivo?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const next = passes.filter(p => p.id !== pass.id);
            await saveGymPasses(userId, next);
            setPasses(next);
            setSelectedId(next[0]?.id || null);
            if (next.length === 0) setMode('add');
            onPassesChange?.(next.length);
            showToast('Pase eliminado del dispositivo.', 'info');
          },
        },
      ]
    );
  };

  const selectedPass = passes.find(p => p.id === selectedId) || passes[0] || null;
  const subtleBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={onClose}
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: Math.max(20, insets.bottom + 14),
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.handle} />

            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                {mode !== 'view' && passes.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setMode('view')}
                    style={[styles.circleBtn, { backgroundColor: subtleBg }]}
                  >
                    <FontAwesome5 name="arrow-left" size={16} color={colors.text} />
                  </TouchableOpacity>
                )}
                <View style={[styles.iconBox, { backgroundColor: colors.tint + '22' }]}>
                  <FontAwesome5 name="qrcode" size={19} color={colors.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                    Pase de Gym
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                    Guardado solo en este móvil (offline)
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.circleBtn, { backgroundColor: subtleBg }]}
              >
                <FontAwesome5 name="times" size={17} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 14, paddingBottom: 6 }}
            >
              {mode === 'view' && selectedPass && (
                <>
                  {passes.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {passes.map(p => (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => setSelectedId(p.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor:
                                selectedPass.id === p.id ? colors.tint : subtleBg,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '800',
                              color:
                                selectedPass.id === p.id ? contrastText : colors.textSecondary,
                            }}
                          >
                            {p.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  <View style={styles.whiteCard}>
                    <Text style={styles.whiteCardTitle}>{selectedPass.name}</Text>
                    <PassGraphic pass={selectedPass} />
                    {selectedPass.format === 'qr' &&
                      selectedPass.value.length > 0 &&
                      selectedPass.value.length <= 42 && (
                        <Text style={styles.whiteCardCode}>{selectedPass.value}</Text>
                      )}
                  </View>

                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      onPress={() => setFullscreenPass(selectedPass)}
                      activeOpacity={0.85}
                      style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.tint }]}
                    >
                      <FontAwesome5 name="expand" size={15} color={contrastText} />
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                        Pantalla completa
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setMode('add')}
                      style={[styles.squareIconBtn, { backgroundColor: subtleBg }]}
                    >
                      <FontAwesome5 name="plus" size={17} color={colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeletePress(selectedPass)}
                      style={[
                        styles.squareIconBtn,
                        { backgroundColor: 'rgba(239,68,68,0.14)' },
                      ]}
                    >
                      <FontAwesome5 name="trash" size={16} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {mode === 'add' && (
                <>
                  <View style={styles.infoBanner}>
                    <FontAwesome5 name="info-circle" size={15} color="#f59e0b" style={{ marginTop: 1 }} />
                    <Text style={[styles.infoBannerText, { color: colors.textSecondary }]}>
                      Sirve para <Text style={{ fontWeight: '800', color: colors.text }}>QR o códigos de barras estáticos</Text>. No funciona con códigos dinámicos ni apps que bloquean capturas (ej. Fitness Park).
                    </Text>
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Nombre del pase
                    </Text>
                    <TextInput
                      value={passName}
                      onChangeText={setPassName}
                      maxLength={48}
                      placeholder="Ej: Mi Gimnasio, Taquilla, Parking..."
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: subtleBg,
                          color: colors.text,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={handlePickImage}
                    disabled={processing}
                    activeOpacity={0.85}
                    style={[styles.optionBtn, { backgroundColor: colors.tint }]}
                  >
                    {processing ? (
                      <ActivityIndicator size="small" color={contrastText} />
                    ) : (
                      <FontAwesome5 name="image" size={18} color={contrastText} />
                    )}
                    <Text style={[styles.optionBtnText, { color: contrastText }]}>
                      {processing ? 'Leyendo imagen...' : 'Subir captura o foto del código'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleOpenScanner}
                    disabled={processing}
                    activeOpacity={0.85}
                    style={[styles.optionBtn, { backgroundColor: subtleBg }]}
                  >
                    <FontAwesome5 name="camera" size={18} color={colors.tint} />
                    <Text style={[styles.optionBtnText, { color: colors.text }]}>
                      Escanear con la cámara
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setMode('manual')}
                    disabled={processing}
                    activeOpacity={0.85}
                    style={[styles.optionBtn, { backgroundColor: subtleBg }]}
                  >
                    <FontAwesome5 name="font" size={18} color={colors.tint} />
                    <Text style={[styles.optionBtnText, { color: colors.text }]}>
                      Escribir código manualmente
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {mode === 'scan' && (
                <View style={{ gap: 12 }}>
                  <View style={styles.cameraWrap}>
                    <CameraView
                      style={StyleSheet.absoluteFill}
                      facing="back"
                      barcodeScannerSettings={{ barcodeTypes: SCAN_TYPES }}
                      onBarcodeScanned={scanLock ? undefined : handleScanned}
                    />
                  </View>
                  <Text style={[styles.scanHint, { color: colors.textSecondary }]}>
                    Apunta al QR o código de barras de tu tarjeta de acceso.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setMode('add')}
                    style={[styles.optionBtn, { backgroundColor: subtleBg, justifyContent: 'center' }]}
                  >
                    <Text style={[styles.optionBtnText, { color: colors.text }]}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              )}

              {mode === 'manual' && (
                <View style={{ gap: 14 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[
                      { id: 'qr' as const, label: 'Código QR' },
                      { id: 'code128' as const, label: 'Código de barras' },
                    ].map(opt => (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setManualFormat(opt.id)}
                        style={[
                          styles.formatPill,
                          {
                            backgroundColor:
                              manualFormat === opt.id ? colors.tint : subtleBg,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '800',
                            color: manualFormat === opt.id ? contrastText : colors.textSecondary,
                          }}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Contenido / Número de socio
                    </Text>
                    <TextInput
                      value={manualValue}
                      onChangeText={setManualValue}
                      placeholder="Pega o escribe el código"
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: subtleBg,
                          color: colors.text,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={handleManualSave}
                    style={[styles.primaryBtn, { backgroundColor: colors.tint }]}
                  >
                    <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                      Guardar pase
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Visor blanco puro a pantalla completa para tornos */}
      <Modal
        visible={Boolean(fullscreenPass)}
        animationType="fade"
        onRequestClose={() => setFullscreenPass(null)}
      >
        {fullscreenPass && (
          <View
            style={[
              styles.fullscreenRoot,
              {
                paddingTop: Math.max(24, insets.top + 16),
                paddingBottom: Math.max(24, insets.bottom + 16),
              },
            ]}
          >
            <View style={styles.fullscreenHeader}>
              <Text style={styles.fullscreenTitle} numberOfLines={1}>
                {fullscreenPass.name}
              </Text>
              <TouchableOpacity
                onPress={() => setFullscreenPass(null)}
                style={styles.fullscreenClose}
              >
                <FontAwesome5 name="times" size={19} color="#111827" />
              </TouchableOpacity>
            </View>

            <View style={styles.fullscreenCenter}>
              <PassGraphic pass={fullscreenPass} large />
              {fullscreenPass.format === 'qr' &&
                fullscreenPass.value.length > 0 &&
                fullscreenPass.value.length <= 48 && (
                  <Text style={styles.fullscreenCode}>{fullscreenPass.value}</Text>
                )}
            </View>

            <Text style={styles.fullscreenHint}>
              Sube el brillo de tu pantalla si el torno no lo lee a la primera.
            </Text>
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '90%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.45)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 11, fontWeight: '500', marginTop: 1 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  whiteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  whiteCardTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  whiteCardCode: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4b5563',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  barcodeLabel: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    letterSpacing: 1,
  },
  fallbackCodeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    paddingVertical: 20,
    textAlign: 'center',
  },
  actionsRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
  squareIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderRadius: 16,
    padding: 12,
  },
  infoBannerText: { flex: 1, fontSize: 12, lineHeight: 17 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 18,
  },
  optionBtnText: { fontSize: 14, fontWeight: '800' },
  cameraWrap: {
    height: 270,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  scanHint: { fontSize: 12, textAlign: 'center' },
  formatPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
  },
  fullscreenRoot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  fullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  fullscreenTitle: { fontSize: 18, fontWeight: '800', color: '#111827', flex: 1 },
  fullscreenClose: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  fullscreenCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  fullscreenHint: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
});
