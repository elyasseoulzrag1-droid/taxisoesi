import React, { useState } from 'react';
import { Animated, Image, Platform, View } from 'react-native';
import type { Perfume } from '../lib/db';
import { hasPhoto, markPhotoBroken, usePhoto } from '../lib/photos';
import { tint } from '../lib/theme';
import { Bottle } from './Bottle';

type Art = Pick<Perfume, 'brand' | 'name' | 'color'> & { id?: number };

/** Fond des vignettes quand on montre une vraie photo (le blanc de la photo s'y fond). */
export const PHOTO_BG = '#F5F1EB';
const PHOTO_GRADIENT: [string, string] = ['#FBF9F5', '#EFE9E0'];

/** Ratio des photos de l'archive (500 x 667). */
const PHOTO_RATIO = 0.75;

/** Fond d'une vignette : neutre pour une photo, teinte du parfum pour l'illustration. */
export function artBg(p: Art, amount: number): string {
  return hasPhoto(p.id) ? PHOTO_BG : tint(p.color, amount);
}

export function artGradient(p: Art, top: number, bottom: number): [string, string] {
  return hasPhoto(p.id) ? PHOTO_GRADIENT : [tint(p.color, top), tint(p.color, bottom)];
}

/**
 * Vraie photo du flacon quand elle existe, sinon le flacon illustre.
 * `size` est la hauteur occupee ; `photoSize` permet d'afficher la photo un peu plus grande
 * que l'illustration (la photo comporte des marges blanches).
 */
export function PerfumeArt({ perfume, size = 120, photoSize }: { perfume: Art; size?: number; photoSize?: number }) {
  const photo = usePhoto(perfume.id);
  const [brokenId, setBrokenId] = useState<number | null>(null);
  const [firstStatus] = useState(photo.status);

  if (photo.status === 'none' || (perfume.id !== undefined && brokenId === perfume.id)) {
    return <Bottle perfume={perfume} size={size} />;
  }
  const h = photoSize ?? size;
  const w = h * PHOTO_RATIO;
  if (photo.status === 'loading') return <View style={{ width: w, height: h }} />;
  return (
    <FadeInPhoto
      key={photo.uri}
      uri={photo.uri}
      width={w}
      height={h}
      fade={firstStatus === 'loading'}
      onError={() => {
        if (perfume.id === undefined) return;
        markPhotoBroken(perfume.id);
        setBrokenId(perfume.id);
      }}
    />
  );
}

function FadeInPhoto({
  uri,
  width,
  height,
  fade,
  onError,
}: {
  uri: string;
  width: number;
  height: number;
  fade: boolean;
  onError: () => void;
}) {
  const [opacity] = useState(() => new Animated.Value(fade ? 0 : 1));
  return (
    // « multiply » fond le blanc de la photo dans la couleur de la vignette.
    <Animated.View style={{ width, height, opacity, mixBlendMode: 'multiply' }}>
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
