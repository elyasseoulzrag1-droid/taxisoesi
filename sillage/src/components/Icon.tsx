import React from 'react';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

export type IconName =
  | 'back'
  | 'close'
  | 'search'
  | 'heart'
  | 'heartFill'
  | 'star'
  | 'starFill'
  | 'bookmark'
  | 'bookmarkFill'
  | 'frown'
  | 'gear'
  | 'plus'
  | 'check'
  | 'filter'
  | 'library'
  | 'user'
  | 'userFill'
  | 'fan'
  | 'sparkle'
  | 'female'
  | 'male'
  | 'unisex'
  | 'snow'
  | 'sun'
  | 'seasons'
  | 'none'
  | 'briefcase'
  | 'glass'
  | 'allUsage'
  | 'chevron'
  | 'arrow'
  | 'undo'
  | 'pencil'
  | 'flask'
  | 'axisCitrus'
  | 'axisAnimal'
  | 'axisWood'
  | 'axisSpice'
  | 'axisFloral'
  | 'axisFruit'
  | 'axisSweet'
  | 'axisGreen'
  | 'warning'
  | 'refresh'
  | 'dupe'
  | 'compare'
  | 'layers'
  | 'wardrobe'
  | 'chat'
  | 'external'
  | 'euro';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color = '#121212', strokeWidth = 1.4 }: Props) {
  const s = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const f = { fill: color };
  let body: React.ReactNode = null;
  switch (name) {
    case 'back':
      body = <Path d="M15 4 L7 12 L15 20" {...s} />;
      break;
    case 'chevron':
      body = <Path d="M9 5 L16 12 L9 19" {...s} />;
      break;
    case 'arrow':
      body = <Path d="M4 12 H19.5 M13.5 6 L19.5 12 L13.5 18" {...s} />;
      break;
    case 'close':
      body = (
        <G {...s}>
          <Line x1="5" y1="5" x2="19" y2="19" />
          <Line x1="19" y1="5" x2="5" y2="19" />
        </G>
      );
      break;
    case 'search':
      body = (
        <G {...s}>
          <Circle cx="10.5" cy="10.5" r="6.5" />
          <Line x1="15.5" y1="15.5" x2="21" y2="21" />
        </G>
      );
      break;
    case 'heart':
    case 'heartFill':
      body = (
        <Path
          d="M12 20.2 C 6 15.8 3 12.6 3 9.1 C 3 6.4 5.1 4.4 7.6 4.4 C 9.4 4.4 11 5.4 12 7 C 13 5.4 14.6 4.4 16.4 4.4 C 18.9 4.4 21 6.4 21 9.1 C 21 12.6 18 15.8 12 20.2 Z"
          {...s}
          fill={name === 'heartFill' ? color : 'none'}
        />
      );
      break;
    case 'star':
    case 'starFill':
      body = (
        <Polygon
          points="12,3.2 14.6,9 20.8,9.4 16,13.4 17.6,19.6 12,16.2 6.4,19.6 8,13.4 3.2,9.4 9.4,9"
          {...s}
          fill={name === 'starFill' ? color : 'none'}
        />
      );
      break;
    case 'bookmark':
    case 'bookmarkFill':
      body = <Path d="M6.5 3.5 H17.5 V20.5 L12 16.2 L6.5 20.5 Z" {...s} fill={name === 'bookmarkFill' ? color : 'none'} />;
      break;
    case 'frown':
      body = (
        <G {...s}>
          <Circle cx="12" cy="12" r="9" />
          <Line x1="8" y1="9.5" x2="10.2" y2="9.5" />
          <Line x1="13.8" y1="9.5" x2="16" y2="9.5" />
          <Path d="M8.4 16.2 C 10.2 14.4 13.8 14.4 15.6 16.2" />
        </G>
      );
      break;
    case 'gear':
      body = (
        <G {...s}>
          <Circle cx="12" cy="12" r="3.2" />
          <Path d="M12 2.8 L13.4 5.2 L16.1 4.6 L16.9 7.1 L19.4 7.9 L18.8 10.6 L21.2 12 L18.8 13.4 L19.4 16.1 L16.9 16.9 L16.1 19.4 L13.4 18.8 L12 21.2 L10.6 18.8 L7.9 19.4 L7.1 16.9 L4.6 16.1 L5.2 13.4 L2.8 12 L5.2 10.6 L4.6 7.9 L7.1 7.1 L7.9 4.6 L10.6 5.2 Z" />
        </G>
      );
      break;
    case 'plus':
      body = (
        <G {...s}>
          <Line x1="12" y1="5" x2="12" y2="19" />
          <Line x1="5" y1="12" x2="19" y2="12" />
        </G>
      );
      break;
    case 'check':
      body = <Path d="M5 12.5 L10 17.5 L19 7" {...s} />;
      break;
    case 'filter':
      body = <Path d="M3.5 5 H20.5 L14 12.5 V19 L10 17 V12.5 Z" {...s} />;
      break;
    case 'library':
      body = (
        <G {...s}>
          <Rect x="5" y="3.5" width="14" height="11" rx="1" />
          <Line x1="4" y1="17.5" x2="20" y2="17.5" />
          <Line x1="4" y1="20.5" x2="20" y2="20.5" />
        </G>
      );
      break;
    case 'user':
      body = (
        <G {...s}>
          <Circle cx="12" cy="8" r="3.8" />
          <Path d="M4.5 20.5 C 5 15.8 8 13.8 12 13.8 C 16 13.8 19 15.8 19.5 20.5 Z" />
        </G>
      );
      break;
    case 'userFill':
      body = (
        <G {...f}>
          <Circle cx="12" cy="7.8" r="4.2" />
          <Path d="M3.8 21 C 4.2 15.6 7.6 13.4 12 13.4 C 16.4 13.4 19.8 15.6 20.2 21 Z" />
        </G>
      );
      break;
    case 'fan':
      body = (
        <G {...s}>
          <Rect x="7.5" y="4" width="9" height="14" rx="1.2" transform="rotate(-16 12 18)" />
          <Rect x="7.5" y="4" width="9" height="14" rx="1.2" transform="rotate(14 12 18)" />
          <Rect x="7.5" y="5" width="9" height="14" rx="1.2" fill={color === '#FFFFFF' ? '#121212' : '#FFFFFF'} />
          <Path d="M12 9.2 C 11.4 8.2 9.6 8.4 9.6 10 C 9.6 11.6 12 13 12 13 C 12 13 14.4 11.6 14.4 10 C 14.4 8.4 12.6 8.2 12 9.2 Z" fill={color} stroke="none" />
        </G>
      );
      break;
    case 'sparkle':
      body = (
        <G {...s}>
          <Path d="M12 3 C 12.6 8.4 13.6 9.4 19 10 C 13.6 10.6 12.6 11.6 12 17 C 11.4 11.6 10.4 10.6 5 10 C 10.4 9.4 11.4 8.4 12 3 Z" />
          <Path d="M18 15 C 18.2 17 18.6 17.4 20.6 17.6 C 18.6 17.8 18.2 18.2 18 20.2 C 17.8 18.2 17.4 17.8 15.4 17.6 C 17.4 17.4 17.8 17 18 15 Z" />
        </G>
      );
      break;
    case 'female':
      body = (
        <G {...s}>
          <Circle cx="12" cy="9" r="5" />
          <Line x1="12" y1="14" x2="12" y2="21" />
          <Line x1="9" y1="18" x2="15" y2="18" />
        </G>
      );
      break;
    case 'male':
      body = (
        <G {...s}>
          <Circle cx="10" cy="14" r="5.2" />
          <Line x1="13.8" y1="10.2" x2="19.5" y2="4.5" />
          <Path d="M14.5 4.5 H19.5 V9.5" />
        </G>
      );
      break;
    case 'unisex':
      body = (
        <G {...s}>
          <Path d="M11.5 4.2 C 7.4 4.2 5.2 7.4 6.6 10.6 C 7.6 12.8 10.2 14 12.4 13.4" />
          <Line x1="9.6" y1="14" x2="9.6" y2="21" />
          <Line x1="7" y1="18.2" x2="12.2" y2="18.2" />
          <Path d="M12.4 13.4 C 15.4 12.6 16.8 9.4 15.4 7" />
          <Line x1="15.4" y1="7" x2="19.6" y2="3.6" />
          <Path d="M15.8 3.6 H19.6 V7.4" />
        </G>
      );
      break;
    case 'snow':
      body = (
        <G {...s}>
          <Line x1="12" y1="3" x2="12" y2="21" />
          <Line x1="3" y1="12" x2="21" y2="12" />
          <Path d="M9.5 3.8 L12 6.3 L14.5 3.8 M9.5 20.2 L12 17.7 L14.5 20.2 M3.8 9.5 L6.3 12 L3.8 14.5 M20.2 9.5 L17.7 12 L20.2 14.5" />
        </G>
      );
      break;
    case 'sun':
      body = (
        <G {...s}>
          <Circle cx="12" cy="12" r="4" />
          <Path d="M12 3 V5 M12 19 V21 M3 12 H5 M19 12 H21 M5.6 5.6 L7 7 M17 17 L18.4 18.4 M5.6 18.4 L7 17 M17 7 L18.4 5.6" />
        </G>
      );
      break;
    case 'seasons':
      body = (
        <G {...s}>
          <Path d="M12 7.5 A 4.5 4.5 0 0 0 12 16.5" />
          <Line x1="12" y1="3" x2="12" y2="21" />
          <Path d="M4 12 H6 M5.4 6.4 L6.8 7.8 M5.4 17.6 L6.8 16.2" />
          <Path d="M14.5 9.5 L17 12 L14.5 14.5 M17 12 H21 M19 9.6 L17.6 8.2 M19 14.4 L17.6 15.8" />
        </G>
      );
      break;
    case 'none':
      body = (
        <G {...s}>
          <Circle cx="12" cy="12" r="6.5" />
          <Line x1="6" y1="18" x2="18" y2="6" />
        </G>
      );
      break;
    case 'briefcase':
      body = (
        <G {...s}>
          <Rect x="3.5" y="7.5" width="17" height="12" rx="1" />
          <Path d="M9 7.5 V5 H15 V7.5 M3.5 12 H20.5" />
        </G>
      );
      break;
    case 'glass':
      body = (
        <G {...s}>
          <Path d="M5 4 H19 L12 12 Z" />
          <Line x1="12" y1="12" x2="12" y2="20" />
          <Line x1="8" y1="20" x2="16" y2="20" />
        </G>
      );
      break;
    case 'allUsage':
      body = (
        <G {...s}>
          <Rect x="2.5" y="11" width="11" height="8.5" rx="0.8" />
          <Path d="M6 11 V9.2 H10 V11 M2.5 14.2 H13.5" />
          <Path d="M12 4 H21.5 L16.8 9.4 Z" />
          <Line x1="16.8" y1="9.4" x2="16.8" y2="16" />
          <Line x1="14.5" y1="16" x2="19.5" y2="16" />
        </G>
      );
      break;
    case 'undo':
      body = <Path d="M8 8 H15 A 5 5 0 0 1 15 18 H9 M8 8 L11 5 M8 8 L11 11" {...s} />;
      break;
    case 'refresh':
      body = <Path d="M19 12 A 7 7 0 1 1 16.9 7 M19 4.5 V8 H15.5" {...s} />;
      break;
    case 'pencil':
      body = <Path d="M4 20 L5 15.5 L15.8 4.7 A 2 2 0 0 1 18.6 4.7 L19.3 5.4 A 2 2 0 0 1 19.3 8.2 L8.5 19 Z M14 6.5 L17.5 10" {...s} />;
      break;
    case 'dupe':
      body = (
        <G {...s}>
          <Rect x="3" y="9" width="8" height="12" rx="1.2" />
          <Rect x="5.2" y="5.5" width="3.6" height="3.5" rx="0.4" />
          <Rect x="13" y="9" width="8" height="12" rx="1.2" />
          <Rect x="15.2" y="5.5" width="3.6" height="3.5" rx="0.4" />
          <Path d="M9.5 3 C 11 1.8 13 1.8 14.5 3" />
        </G>
      );
      break;
    case 'compare':
      body = (
        <G {...s}>
          <Line x1="12" y1="3" x2="12" y2="21" />
          <Line x1="8" y1="21" x2="16" y2="21" />
          <Line x1="4" y1="6.5" x2="20" y2="6.5" />
          <Path d="M4 6.5 L1.8 13 C 2.6 14.6 5.4 14.6 6.2 13 Z" />
          <Path d="M20 6.5 L17.8 13 C 18.6 14.6 21.4 14.6 22.2 13 Z" />
        </G>
      );
      break;
    case 'layers':
      body = (
        <G {...s}>
          <Path d="M12 3.5 L21 8.5 L12 13.5 L3 8.5 Z" />
          <Path d="M3 12.2 L12 17.2 L21 12.2" />
          <Path d="M3 15.8 L12 20.8 L21 15.8" />
        </G>
      );
      break;
    case 'wardrobe':
      body = (
        <G {...s}>
          <Rect x="4" y="3" width="16" height="18" rx="1.2" />
          <Line x1="12" y1="3" x2="12" y2="21" />
          <Line x1="9.5" y1="11" x2="9.5" y2="13" />
          <Line x1="14.5" y1="11" x2="14.5" y2="13" />
        </G>
      );
      break;
    case 'chat':
      body = <Path d="M4 5.5 H20 V16 H11 L6.5 19.8 V16 H4 Z M8 9.5 H16 M8 12.5 H13.5" {...s} />;
      break;
    case 'external':
      body = <Path d="M13.5 4 H20 V10.5 M20 4 L11 13 M18 14 V20 H4 V6 H10" {...s} />;
      break;
    case 'euro':
      body = <Path d="M17.5 6.2 A 7 7 0 1 0 17.5 17.8 M4 10 H13 M4 14 H12" {...s} />;
      break;
    case 'flask':
      body = (
        <G {...s}>
          <Rect x="9.5" y="2.5" width="5" height="3.5" rx="0.5" />
          <Rect x="6" y="7.5" width="12" height="14" rx="1.5" />
          <Rect x="9" y="12" width="6" height="5.5" />
        </G>
      );
      break;
    case 'warning':
      body = (
        <G {...s}>
          <Path d="M12 3.5 L21.5 20 H2.5 Z" />
          <Line x1="12" y1="9.5" x2="12" y2="14" />
          <Circle cx="12" cy="17" r="0.4" />
        </G>
      );
      break;
    case 'axisCitrus':
      body = (
        <G {...s}>
          <Path d="M4 17 A 11 11 0 0 1 19 4 Z" />
          <Path d="M6.6 15.2 A 8 8 0 0 1 17.4 6 M4 17 L11 11 M8 15.6 L12.5 10 M11.6 13 L15.3 8.4" />
        </G>
      );
      break;
    case 'axisAnimal':
      body = (
        <G {...s}>
          <Path d="M12 13 C 9 13 7 15.5 7.6 17.6 C 8.2 19.5 10.4 19 12 18.6 C 13.6 19 15.8 19.5 16.4 17.6 C 17 15.5 15 13 12 13 Z" />
          <Circle cx="6" cy="10.5" r="1.7" />
          <Circle cx="9.5" cy="7" r="1.7" />
          <Circle cx="14.5" cy="7" r="1.7" />
          <Circle cx="18" cy="10.5" r="1.7" />
        </G>
      );
      break;
    case 'axisWood':
      body = (
        <G {...s}>
          <Path d="M12 2.5 L16 8 H13.8 L17.5 13 H14.6 L18.8 18.5 H5.2 L9.4 13 H6.5 L10.2 8 H8 Z" />
          <Line x1="12" y1="18.5" x2="12" y2="22" />
        </G>
      );
      break;
    case 'axisSpice':
      body = (
        <G {...s}>
          <Path d="M9 7 C 9 13 12 18.5 19 20.5 C 15 17.5 13.8 12 14.2 7.6 C 12.8 6.4 10.4 6.4 9 7 Z" />
          <Path d="M11.6 6.6 C 11.6 5 12.4 3.6 14 3.2" />
        </G>
      );
      break;
    case 'axisFloral':
      body = (
        <G {...s}>
          <Path d="M7.5 4.5 L9.8 7 L12 3.8 L14.2 7 L16.5 4.5 L16.5 9.5 C 16.5 12 14.5 13.5 12 13.5 C 9.5 13.5 7.5 12 7.5 9.5 Z" />
          <Line x1="12" y1="13.5" x2="12" y2="21" />
          <Path d="M12 18.5 C 10 18.5 8 17.2 7.6 15.2 C 9.8 15.2 11.4 16.4 12 18.5 Z M12 18.5 C 14 18.5 16 17.2 16.4 15.2 C 14.2 15.2 12.6 16.4 12 18.5 Z" />
        </G>
      );
      break;
    case 'axisFruit':
      body = (
        <G {...s}>
          <Path d="M12 7 C 10.2 7 9.6 8.8 9.6 10.4 C 9.6 12 6.6 13.2 6.6 16.4 C 6.6 19.2 9 21 12 21 C 15 21 17.4 19.2 17.4 16.4 C 17.4 13.2 14.4 12 14.4 10.4 C 14.4 8.8 13.8 7 12 7 Z" />
          <Path d="M12 7 V4 M12 5.2 C 13 3.8 14.8 3.6 15.8 4.2" />
        </G>
      );
      break;
    case 'axisSweet':
      body = (
        <G {...s}>
          <Rect x="7.5" y="8.5" width="9" height="7" rx="3.5" transform="rotate(-35 12 12)" />
          <Path d="M5.4 10.6 L2.8 9.6 L3.6 13 Z M18.6 13.4 L21.2 14.4 L20.4 11 Z" />
          <Path d="M10.2 10 L11.6 14.6 M12.6 9 L14 13.6" transform="rotate(-35 12 12)" />
        </G>
      );
      break;
    case 'axisGreen':
      body = (
        <G {...s}>
          <Path d="M12 3 C 7 7 5.5 11 6.5 15 C 7.5 18 10 19.5 12 19.5 C 14 19.5 16.5 18 17.5 15 C 18.5 11 17 7 12 3 Z" />
          <Path d="M12 6 V22 M12 10.5 L9.2 8.6 M12 10.5 L14.8 8.6 M12 14.5 L8.6 12.2 M12 14.5 L15.4 12.2" />
        </G>
      );
      break;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}

export const AXIS_ICONS: IconName[] = ['axisCitrus', 'axisAnimal', 'axisWood', 'axisSpice', 'axisFloral', 'axisFruit', 'axisSweet', 'axisGreen'];
