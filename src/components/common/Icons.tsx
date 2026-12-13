import React from 'react';
import Svg, { Path, Circle, Line, Polygon, Polyline } from 'react-native-svg';
import { gray } from '../../theme/colors';

interface IconProps {
  size?: number;
  color?: string;
  filled?: boolean;
}

export const PinIcon: React.FC<IconProps> = ({ size = 16, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <Circle cx={12} cy={10} r={3} />
  </Svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 13, color = gray[600] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m6 9 6 6 6-6" />
  </Svg>
);

export const BellIcon: React.FC<IconProps> = ({ size = 17, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </Svg>
);

export const HeartIcon: React.FC<IconProps> = ({ size = 16, color = gray[900], filled = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </Svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 17, color = gray[700] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={11} cy={11} r={8} />
    <Path d="m21 21-4.3-4.3" />
  </Svg>
);

export const SlidersIcon: React.FC<IconProps> = ({ size = 16, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Line x1={4} x2={4} y1={21} y2={14} />
    <Line x1={4} x2={4} y1={10} y2={3} />
    <Line x1={12} x2={12} y1={21} y2={12} />
    <Line x1={12} x2={12} y1={8} y2={3} />
    <Line x1={20} x2={20} y1={21} y2={16} />
    <Line x1={20} x2={20} y1={12} y2={3} />
    <Line x1={2} x2={6} y1={14} y2={14} />
    <Line x1={10} x2={14} y1={8} y2={8} />
    <Line x1={18} x2={22} y1={16} y2={16} />
  </Svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size = 17, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <Polyline points="9 22 9 12 15 12 15 22" />
  </Svg>
);

export const MealsIcon: React.FC<IconProps> = ({ size = 14, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
    <Path d="M7 2v20" />
    <Path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </Svg>
);

export const SendIcon: React.FC<IconProps> = ({ size = 16, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m22 2-7 20-4-9-9-4Z" />
    <Path d="M22 2 11 13" />
  </Svg>
);

export const UserIcon: React.FC<IconProps> = ({ size = 17, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={12} cy={8} r={4} />
    <Path d="M20 21a8 8 0 0 0-16 0" />
  </Svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 24, color = gray.white }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M5 12h14" />
    <Path d="M12 5v14" />
  </Svg>
);

export const StarIcon: React.FC<IconProps> = ({ size = 10, color = gray[900], filled = true }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={2}>
    <Polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </Svg>
);

export const CameraIcon: React.FC<IconProps> = ({ size = 11, color = gray.white }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <Circle cx={12} cy={13} r={3} />
  </Svg>
);

export const VerifiedIcon: React.FC<IconProps> = ({ size = 12, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M12 2 14.8 4.2 18.4 4.1 19.6 7.5 22.5 9.6 21.5 13 22.5 16.4 19.6 18.5 18.4 21.9 14.8 21.8 12 24 9.2 21.8 5.6 21.9 4.4 18.5 1.5 16.4 2.5 13 1.5 9.6 4.4 7.5 5.6 4.1 9.2 4.2 12 2Zm-1.2 14.6 5.6-5.6-1.4-1.4-4.2 4.2-2-2-1.4 1.4 3.4 3.4Z" />
  </Svg>
);
export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 18, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m12 19-7-7 7-7" />
    <Path d="M19 12H5" />
  </Svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 15, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M18 6 6 18" />
    <Path d="m6 6 12 12" />
  </Svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 13, color = gray[600] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={12} cy={12} r={10} />
    <Polyline points="12 6 12 12 16 14" />
  </Svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 16, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m15 18-6-6 6-6" />
  </Svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size = 15, color = gray[500] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m9 18 6-6-6-6" />
  </Svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 13, color = gray[900] }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="20 6 9 17 4 12" />
  </Svg>
);