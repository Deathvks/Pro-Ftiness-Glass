/* mobile/src/components/modals/MealTextAIModal.tsx */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { AlertCircle, ArrowLeft, Check, Clock, Info, Plus, Zap } from 'lucide-react-native';
import useAppStore from '@/store/useAppStore';
import { useAppColors } from '@/hooks/useAppColors';
import { getContrastTextColor } from '@/utils/colorUtils';
import { GlassButton, LiquidCloseButton } from '@/components/ui/GlassButton';
import { SwipeableBottomSheet } from '@/components/ui/SwipeableBottomSheet';
import { LiquidGlassSlidingTabs } from '@/components/ui/LiquidGlassSlidingTabs';
import { parseMealTextWithAI, suggestMealWithAI } from '@/services/aiService';

interface MealTextAIModalProps {
  visible: boolean;
  onClose: () => void;
  defaultMealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  initialMode?: 'parse' | 'suggest';
  remainingMacros: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
  };
  onAddFoods: (items: any[], mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack') => Promise<void>;
}

const MODE_ITEMS = [
  { key: 'parse', label: 'Describir' },
  { key: 'suggest', label: '¿Qué como?' },
];

const MEAL_TYPE_ITEMS = [
  { key: 'breakfast', label: 'Desayuno' },
  { key: 'lunch', label: 'Almuerzo' },
  { key: 'dinner', label: 'Cena' },
  { key: 'snack', label: 'Snack' },
];

export function MealTextAIModal({
  visible,
  onClose,
  defaultMealType = 'dinner',
  initialMode = 'parse',
  remainingMacros,
  onAddFoods,
}: MealTextAIModalProps) {
  const theme = useAppStore((state: any) => state.theme) || 'oled';
  const colors = useAppColors();
  const isDark = !['light', 'ocean', 'desert'].includes(theme);
  const isIOS = Platform.OS === 'ios';
  const contrastText = getContrastTextColor(colors.tint);

  const scrollRef = useRef<any>(null);
  const [mode, setMode] = useState<'parse' | 'suggest'>(initialMode);
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>(defaultMealType);
  const [showInfo, setShowInfo] = useState(false);

  const [textInput, setTextInput] = useState('');
  const [preferences, setPreferences] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [parsedItems, setParsedItems] = useState<any[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);

  useEffect(() => {
    if (visible) {
      setShowInfo(false);
      setError(null);
      setMode(initialMode === 'suggest' ? 'suggest' : 'parse');
      setMealType(defaultMealType || 'dinner');
    }
  }, [visible, initialMode, defaultMealType]);

  useEffect(() => {
    scrollRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [showInfo, mode]);

  const handleParse = async () => {
    if (textInput.trim().length < 3 || loading) return;
    setLoading(true);
    setError(null);
    setParsedItems([]);
    setSelectedIdx([]);
    try {
      const res = await parseMealTextWithAI(textInput.trim());
      const items = Array.isArray(res?.items) ? res.items : [];
      setParsedItems(items);
      setSelectedIdx(items.map((_: any, i: number) => i));
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'No se pudo analizar la comida.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggest = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    setSuggestions([]);
    try {
      const res = await suggestMealWithAI({
        mealType,
        remainingMacros,
        preferences: preferences.trim(),
      });
      setSuggestions(Array.isArray(res?.suggestions) ? res.suggestions : []);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'No se pudieron generar ideas.');
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = (idx: number) => {
    setSelectedIdx((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleConfirmParsed = async () => {
    const chosen = parsedItems.filter((_, i) => selectedIdx.includes(i));
    if (chosen.length === 0 || saving) return;
    setSaving(true);
    try {
      await onAddFoods(chosen, mealType);
      setParsedItems([]);
      setSelectedIdx([]);
      setTextInput('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'No se pudieron guardar los alimentos.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSuggestion = async (s: any) => {
    if (saving) return;
    setSaving(true);
    try {
      await onAddFoods(
        [
          {
            description: s.title,
            weight_g: s.weight_g || 250,
            calories: s.calories || 0,
            protein_g: s.protein_g || 0,
            carbs_g: s.carbs_g || 0,
            fats_g: s.fats_g || 0,
            sugars_g: s.sugars_g || 0,
          },
        ],
        mealType
      );
      onClose();
    } catch (err: any) {
      setError(err?.message || 'No se pudo añadir la sugerencia.');
    } finally {
      setSaving(false);
    }
  };

  const totalChosenKcal = parsedItems
    .filter((_, i) => selectedIdx.includes(i))
    .reduce((sum, i) => sum + (Number(i.calories) || 0), 0);

  const surfaceSubtle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';

  return (
    <SwipeableBottomSheet
      scrollable
      visible={visible}
      onClose={loading || saving ? () => {} : onClose}
      isDark={isDark}
      backgroundColor={colors.card}
      maxHeight="90%"
      avoidKeyboard
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: borderColor }]}>
        <View style={styles.headerLeft}>
          {showInfo ? (
            <TouchableOpacity
              onPress={() => setShowInfo(false)}
              style={[styles.iconBadge, { backgroundColor: surfaceSubtle, borderColor, borderWidth: 1 }]}
            >
              <ArrowLeft size={18} color={colors.text} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.iconBadge, { backgroundColor: colors.tint }]}>
              <FontAwesome5 name="utensils" size={16} color={contrastText} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {showInfo ? 'Cómo funciona' : 'Asistente de comidas IA'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {showInfo ? 'Estimaciones y consejos' : 'Registra por texto o pide ideas'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {!showInfo && (
            <TouchableOpacity
              onPress={() => setShowInfo(true)}
              accessibilityLabel="Información"
              style={[styles.roundBtn, { backgroundColor: surfaceSubtle, borderColor }]}
            >
              <Info size={17} color={colors.text} />
            </TouchableOpacity>
          )}
          <LiquidCloseButton onPress={onClose} disabled={loading || saving} />
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.body, { paddingBottom: isIOS ? 32 : 24 }]}
      >
        {showInfo ? (
          <View style={{ gap: 12 }}>
            <View style={[styles.infoCard, { backgroundColor: surfaceSubtle, borderColor }]}>
              <FontAwesome5 name="utensils" size={14} color={colors.tint} style={{ marginTop: 2 }} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Describir comida: </Text>
                escribe lo que comiste en lenguaje natural y la IA estima gramos, calorías y macros para añadirlos en 1 toque.
              </Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: surfaceSubtle, borderColor }]}>
              <FontAwesome5 name="lightbulb" size={15} color="#10b981" style={{ marginTop: 1 }} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>¿Qué como hoy?: </Text>
                lee los macros que te faltan para cerrar el día y te propone 3 platos rápidos acordes a tu objetivo.
              </Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.3)' }]}>
              <Zap size={16} color="#f59e0b" style={{ marginTop: 2 }} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                Los macros son <Text style={{ color: colors.text, fontWeight: '700' }}>estimaciones aproximadas</Text>. Comparte el límite diario de <Text style={{ color: colors.text, fontWeight: '700' }}>5 consultas IA</Text> (recarga a medianoche).
              </Text>
            </View>
            <GlassButton theme={theme} color={colors.tint} onPress={() => setShowInfo(false)} style={styles.primaryBtn}>
              <Text style={[styles.primaryBtnText, { color: contrastText }]}>Entendido</Text>
            </GlassButton>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <LiquidGlassSlidingTabs
              items={MODE_ITEMS}
              selectedKey={mode}
              onSelect={(k) => {
                setMode(k as 'parse' | 'suggest');
                setError(null);
              }}
              height={40}
            />

            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>GUARDAR EN</Text>
              <LiquidGlassSlidingTabs
                items={MEAL_TYPE_ITEMS}
                selectedKey={mealType}
                onSelect={(k) => setMealType(k as 'breakfast' | 'lunch' | 'dinner' | 'snack')}
                height={38}
              />
            </View>

            {mode === 'parse' ? (
              <View style={{ gap: 12 }}>
                <TextInput
                  multiline
                  value={textInput}
                  onChangeText={setTextInput}
                  editable={!loading && !saving}
                  placeholder="Ej: 2 huevos cocidos, una tostada integral con medio aguacate y un café con leche semidesnatada"
                  placeholderTextColor={isDark ? 'rgba(226,232,240,0.52)' : 'rgba(71,85,105,0.65)'}
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: surfaceSubtle,
                      borderColor,
                      color: colors.text,
                    },
                  ]}
                />

                <GlassButton
                  theme={theme}
                  color={colors.tint}
                  disabled={loading || saving || textInput.trim().length < 3}
                  onPress={handleParse}
                  style={styles.primaryBtn}
                >
                  {loading ? (
                    <View style={styles.btnRow}>
                      <ActivityIndicator size="small" color={contrastText} />
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>Estimando macros...</Text>
                    </View>
                  ) : (
                    <View style={styles.btnRow}>
                      <FontAwesome5 name="utensils" size={13} color={contrastText} />
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>Analizar comida</Text>
                    </View>
                  )}
                </GlassButton>

                {parsedItems.length > 0 && (
                  <View style={{ gap: 10, paddingTop: 4 }}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                      ALIMENTOS DETECTADOS (TOCA PARA INCLUIR/QUITAR)
                    </Text>
                    {parsedItems.map((item, idx) => {
                      const active = selectedIdx.includes(idx);
                      return (
                        <Pressable
                          key={`${item.description}-${idx}`}
                          onPress={() => toggleItem(idx)}
                          style={[
                            styles.itemCard,
                            {
                              backgroundColor: active ? `${colors.tint}18` : surfaceSubtle,
                              borderColor: active ? `${colors.tint}66` : borderColor,
                              opacity: active ? 1 : 0.6,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.checkCircle,
                              {
                                backgroundColor: active ? colors.tint : 'transparent',
                                borderColor: active ? colors.tint : borderColor,
                              },
                            ]}
                          >
                            {active && <Check size={13} color={contrastText} strokeWidth={3} />}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                              {item.description}
                            </Text>
                            <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                              {item.weight_g} g · P {item.protein_g}g · C {item.carbs_g}g · G {item.fats_g}g
                            </Text>
                          </View>
                          <Text style={[styles.itemKcal, { color: colors.tint }]}>{item.calories} kcal</Text>
                        </Pressable>
                      );
                    })}

                    <GlassButton
                      theme={theme}
                      color={colors.tint}
                      disabled={saving || selectedIdx.length === 0}
                      onPress={handleConfirmParsed}
                      style={styles.primaryBtn}
                    >
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>
                        {saving
                          ? 'Guardando...'
                          : `Añadir ${selectedIdx.length} ${selectedIdx.length === 1 ? 'alimento' : 'alimentos'} (${Math.round(totalChosenKcal)} kcal)`}
                      </Text>
                    </GlassButton>
                  </View>
                )}
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <View style={[styles.macrosBar, { backgroundColor: surfaceSubtle, borderColor }]}>
                  <View style={styles.macroCell}>
                    <Text style={[styles.macroLabel, { color: colors.textSecondary }]}>RESTAN</Text>
                    <Text style={[styles.macroVal, { color: colors.tint }]}>
                      {Math.max(0, Math.round(remainingMacros.calories || 0))}
                    </Text>
                    <Text style={[styles.macroUnit, { color: colors.textSecondary }]}>kcal</Text>
                  </View>
                  <View style={styles.macroCell}>
                    <Text style={[styles.macroLabel, { color: colors.textSecondary }]}>PROT</Text>
                    <Text style={[styles.macroVal, { color: colors.text }]}>
                      {Math.max(0, Math.round(remainingMacros.protein_g || 0))}g
                    </Text>
                  </View>
                  <View style={styles.macroCell}>
                    <Text style={[styles.macroLabel, { color: colors.textSecondary }]}>CARBS</Text>
                    <Text style={[styles.macroVal, { color: colors.text }]}>
                      {Math.max(0, Math.round(remainingMacros.carbs_g || 0))}g
                    </Text>
                  </View>
                  <View style={styles.macroCell}>
                    <Text style={[styles.macroLabel, { color: colors.textSecondary }]}>GRASAS</Text>
                    <Text style={[styles.macroVal, { color: colors.text }]}>
                      {Math.max(0, Math.round(remainingMacros.fats_g || 0))}g
                    </Text>
                  </View>
                </View>

                <TextInput
                  value={preferences}
                  onChangeText={setPreferences}
                  editable={!loading && !saving}
                  placeholder="Opcional: rápido, sin cocinar, vegetariano, pollo..."
                  placeholderTextColor={isDark ? 'rgba(226,232,240,0.52)' : 'rgba(71,85,105,0.65)'}
                  style={[
                    styles.input,
                    {
                      backgroundColor: surfaceSubtle,
                      borderColor,
                      color: colors.text,
                    },
                  ]}
                />

                <GlassButton
                  theme={theme}
                  color={colors.tint}
                  disabled={loading || saving}
                  onPress={handleSuggest}
                  style={styles.primaryBtn}
                >
                  {loading ? (
                    <View style={styles.btnRow}>
                      <ActivityIndicator size="small" color={contrastText} />
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>Pensando 3 ideas...</Text>
                    </View>
                  ) : (
                    <View style={styles.btnRow}>
                      <FontAwesome5 name="lightbulb" size={14} color={contrastText} />
                      <Text style={[styles.primaryBtnText, { color: contrastText }]}>Sugerir 3 ideas</Text>
                    </View>
                  )}
                </GlassButton>

                {suggestions.length > 0 && (
                  <View style={{ gap: 10, paddingTop: 4 }}>
                    {suggestions.map((s, idx) => (
                      <View
                        key={`${s.title}-${idx}`}
                        style={[styles.suggestCard, { backgroundColor: surfaceSubtle, borderColor }]}
                      >
                        <View style={styles.suggestHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.suggestTitle, { color: colors.text }]}>{s.title}</Text>
                            <View style={styles.suggestTimeRow}>
                              <Clock size={11} color={colors.textSecondary} />
                              <Text style={[styles.suggestMeta, { color: colors.textSecondary }]}>
                                {s.prep_minutes} min · {s.calories} kcal
                              </Text>
                            </View>
                          </View>
                          <TouchableOpacity
                            disabled={saving}
                            onPress={() => handleAddSuggestion(s)}
                            style={[styles.addChip, { backgroundColor: colors.tint }]}
                          >
                            <Plus size={13} color={contrastText} strokeWidth={3} />
                            <Text style={[styles.addChipText, { color: contrastText }]}>Añadir</Text>
                          </TouchableOpacity>
                        </View>
                        <Text style={[styles.suggestDesc, { color: colors.textSecondary }]}>{s.description}</Text>
                        <Text style={[styles.suggestMacros, { color: colors.textSecondary }]}>
                          P {s.protein_g}g · C {s.carbs_g}g · G {s.fats_g}g
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {error && (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color="#ef4444" style={{ marginTop: 1 }} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SwipeableBottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  body: {
    padding: 18,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  textArea: {
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  primaryBtn: {
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  infoCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  itemKcal: {
    fontSize: 13,
    fontWeight: '800',
  },
  macrosBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  macroCell: {
    flex: 1,
    alignItems: 'center',
  },
  macroLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  macroVal: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  macroUnit: {
    fontSize: 9,
  },
  suggestCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
  },
  suggestHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  suggestTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  suggestTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  suggestMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  suggestDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  suggestMacros: {
    fontSize: 11,
    fontWeight: '700',
  },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.28)',
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#ef4444',
    lineHeight: 17,
  },
});

export default MealTextAIModal;
