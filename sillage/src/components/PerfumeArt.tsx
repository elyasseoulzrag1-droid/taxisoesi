import React, { useState } from 'react';
import { Animated, Image, Platform, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { Perfume } from '../lib/db';
import { hasPhoto, markPhotoBroken, photosAreCut, usePhoto } from '../lib/photos';
import { tint } from '../lib/theme';
import { Bottle } from './Bottle';

type Art = Pick<Perfume, 'brand' | 'name' | 'color'> & { id?: number };

/** Les vraies photos n'ont pas de fond : le flacon est pose directement sur la carte ou la page. */
export const PHOTO_BG = 'transparent';
const PHOTO_GRADIENT: [string, string] = ['transparent', 'transparent'];

/** Ratio des photos (cadre 3:4). */
const PHOTO_RATIO = 0.75;

/** Fond d'une vignette : aucun pour une photo, teinte du parfum pour l'illustration. */
export function artBg(p: Art, amount: number): string {
  return hasPhoto(p.id) ? PHOTO_BG : tint(p.color, amount);
}

export function artGradient(p: Art, top: number, bottom: number): [string, string] {
  return hasPhoto(p.id) ? PHOTO_GRADIENT : [tint(p.color, top), tint(p.color, bottom)];
}

/**
 * Vraie photo du flacon quand elle existe, sinon le flacon illustre.
 * `size` est la hauteur occupee par l'illustration ; `photoSize` celle de la photo.
 * `ground` ajoute une ombre douce sous le flacon (photos detourees seulement).
 */
export function PerfumeArt({
  perfume,
  size = 120,
  photoSize,
  ground,
}: {
  perfume: Art;
  size?: number;
  photoSize?: number;
  ground?: boolean;
}) {
  const photo = usePhoto(perfume.id);
  const [brokenId, setBrokenId] = useState<number | null>(null);
  const [firstStatus] = useState(photo.status);

  if (photo.status === 'none' || (perfume.id !== undefined && brokenId === perfume.id)) {
    return <Bottle perfume={perfume} size={size} />;
  }
  const h = photoSize ?? size;
  const w = h * PHOTO_RATIO;
  if (photo.status === 'loading') return <View style={{ width: w, height: h }} />;
  const cut = photosAreCut();
  return (
    <View style={{ width: w, height: h }}>
      {ground && cut ? <Ground width={w} height={h} /> : null}
      <FadeInPhoto
        key={photo.uri}
        uri={photo.uri}
        width={w}
        height={h}
        blend={!cut}
        fade={firstStatus === 'loading'}
        onError={() => {
          if (perfume.id === undefined) return;
          markPhotoBroken(perfume.id);
          setBrokenId(perfume.id);
        }}
      />
    </View>
  );
}

/** Ombre de contact, juste sous la base du flacon. */
function Ground({ width, height }: { width: number; height: number }) {
  const gw = width * 0.86;
  const gh = Math.max(10, height * 0.06);
  return (
    <Svg
      width={gw}
      height={gh}
      style={{ position: 'absolute', left: (width - gw) / 2, bottom: -gh * 0.45 }}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id="ground" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#191919" stopOpacity={0.22} />
          <Stop offset="0.55" stopColor="#191919" stopOpacity={0.08} />
          <Stop offset="1" stopColor="#191919" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={gw / 2} cy={gh / 2} rx={gw / 2} ry={gh / 2} fill="url(#ground)" />
    </Svg>
  );
}

function FadeInPhoto({
  uri,
  width,
  height,
  blend,
  fade,
  onError,
}: {
  uri: string;
  width: number;
  height: number;
  blend: boolean;
  fade: boolean;
  onError: () => void;
}) {
  const [opacity] = useState(() => new Animated.Value(fade ? 0 : 1));
  return (
    // Photo au fond blanc (hors artefact) : « multiply » fond ce blanc dans la couleur de dessous.
    <Animated.View style={{ width, height, opacity, mixBlendMode: blend ? 'multiply' : 'normal' }}>
      <Image
        source={{ uri }}
        style={{ width, height }}
        resizeMode="contain"
        onError={onError}
        onLoad={() => {
          if (fade)
            Animated.timing(opacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: Platform.OS !== 'web',
            }).start();
        }}
        accessibilityIgnoresInvertColors
      />
    </Animated.View>
  );
}
