import React from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import { GlassView } from 'expo-glass-effect';

function parseHex(hex: string | undefined | null): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [16, 185, 129];
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map(c => c + c)
          .join('')
      : clean;
  if (full.length < 6) return [16, 185, 129];
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function mixHex(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const w = Math.max(0, Math.min(1, weightB));
  const r = Math.round(r1 + (r2 - r1) * w);
  const g = Math.round(g1 + (g2 - g1) * w);
  const bl = Math.round(b1 + (b2 - b1) * w);
  return `#${[r, g, bl].map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

export function getAuthHeroDeepColor(accent: string): string {
  return mixHex(accent, '#050814', 0.84);
}

interface AuthWaveHeroProps {
  variant: 'login' | 'register';
  accent: string;
  sheetColor: string;
  topInset: number;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  brandName?: string;
}

/**
 * Cabecera de ondas vectoriales estilo Liquid Glass adaptada al acento y tema activos.
 * En iOS usa GlassView real para el botón de volver y el halo de marca; en Android se
 * dibuja con SVG + View ligero sin blur costoso.
 */
export function AuthWaveHero({
  variant,
  accent,
  sheetColor,
  topInset,
  title,
  subtitle,
  onBack,
  brandName = 'Pro Fitness Glass',
}: AuthWaveHeroProps) {
  const isIOS = Platform.OS === 'ios';
  const isRegister = variant === 'register';

  // Paleta armónica derivada del acento del tema (mantiene siempre contraste alto para el texto blanco)
  const deepBase = mixHex(accent, '#050814', 0.84);
  const deepMid = mixHex(accent, '#071022', 0.68);
  const ribbonBack = mixHex(accent, '#38bdf8', 0.45);
  const ribbonMain = mixHex(accent, '#ffffff', 0.14);
  const ribbonSoft = mixHex(accent, '#a855f7', 0.36);
  const ribbonLight = mixHex(accent, '#ffffff', 0.42);

  const heroHeight = topInset + (isRegister ? 236 : 258);

  return (
    <View style={[styles.root, { height: heroHeight, backgroundColor: deepBase }]}>
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        viewBox="0 0 390 310"
        preserveAspectRatio="xMidYMax slice"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <SvgLinearGradient id="heroBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={deepBase} />
            <Stop offset="0.42" stopColor={deepBase} />
            <Stop offset="1" stopColor={deepMid} />
          </SvgLinearGradient>
          <SvgLinearGradient id="waveA" x1="0" y1="0" x2="1" y2="0.4">
            <Stop offset="0" stopColor={ribbonBack} stopOpacity="0.95" />
            <Stop offset="1" stopColor={ribbonLight} stopOpacity="0.92" />
          </SvgLinearGradient>
          <SvgLinearGradient id="waveB" x1="0" y1="0" x2="1" y2="0.3">
            <Stop offset="0" stopColor={accent} stopOpacity="0.98" />
            <Stop offset="1" stopColor={ribbonSoft} stopOpacity="0.94" />
          </SvgLinearGradient>
          <SvgLinearGradient id="waveC" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={ribbonSoft} stopOpacity="0.9" />
            <Stop offset="1" stopColor={mixHex(ribbonLight, '#e879f9', 0.32)} stopOpacity="0.92" />
          </SvgLinearGradient>
        </Defs>

        <Path d="M0 0 H390 V310 H0 Z" fill="url(#heroBg)" />

        {isRegister ? (
          <>
            {/* Ondas arqueadas que nacen arriba a la derecha (estilo registro) */}
            <Path
              d="M95 -10 C190 38, 295 10, 390 120 L390 310 L355 310 C350 185, 250 102, 70 0 Z"
              fill="url(#waveA)"
            />
            <Path
              d="M125 -10 C225 46, 310 52, 390 165 L390 310 L368 310 C342 208, 240 125, 108 0 Z"
              fill="url(#waveB)"
            />
            <Path
              d="M158 -10 C248 54, 326 95, 390 212 L390 310 L380 310 C340 232, 245 148, 138 0 Z"
              fill="url(#waveC)"
            />
            <Path
              d="M0 245 C0 212, 26 196, 56 196 L334 196 C364 196, 390 212, 390 245 L390 310 L0 310 Z"
              fill={sheetColor}
              opacity="0"
            />
          </>
        ) : (
          <>
            {/* Capas fluidas horizontales cruzando la parte superior (estilo login) */}
            <Path
              d="M0 112 C68 158, 152 138, 238 82 C298 44, 348 22, 390 18 L390 165 C330 142, 255 150, 185 178 C115 206, 48 202, 0 168 Z"
              fill="url(#waveA)"
            />
            <Path
              d="M0 132 C74 176, 158 158, 248 106 C308 72, 355 56, 390 54 L390 198 C318 168, 240 170, 170 198 C104 224, 46 218, 0 186 Z"
              fill="url(#waveB)"
            />
            <Path
              d="M0 156 C82 192, 168 176, 256 132 C314 103, 358 94, 390 96 L390 242 C315 210, 232 208, 158 226 C92 242, 42 238, 0 216 Z"
              fill="url(#waveC)"
            />
            <Path
              d="M0 178 C88 214, 176 202, 268 166 C322 145, 360 140, 390 144 L390 310 L0 310 Z"
              fill="url(#heroBg)"
            />
            {/* Corte ondulado limpio hacia la hoja inferior del formulario */}
            <Path
              d="M0 296 C95 270, 185 266, 290 282 C332 288, 366 286, 390 278 L390 310 L0 310 Z"
              fill={sheetColor}
            />
          </>
        )}
      </Svg>

      {/* Contenido superior dentro de safe area */}
      <View
        style={[
          styles.content,
          {
            paddingTop: topInset + 14,
            paddingBottom: isRegister ? 54 : 44,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.logoBubble}>
            {isIOS && (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                colorScheme="dark"
                style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
              />
            )}
            <Image
              source={require('../../../assets/images/logo.webp')}
              style={styles.logoImage}
              resizeMode="contain"
              fadeDuration={0}
            />
          </View>
          <Text style={styles.brandName}>{brandName}</Text>
        </View>

        <View style={styles.textBlock}>
          <Text style={[styles.title, isRegister && styles.registerTitle]}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    overflow: 'hidden',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
  },
  logoBubble: {
    width: 34,
    height: 34,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  logoImage: {
    width: 24,
    height: 24,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  textBlock: {
    gap: 5,
    maxWidth: '88%',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  registerTitle: {
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
});
