import React from 'react';
import Svg, { Rect, Line, Circle, Path, Ellipse } from 'react-native-svg';
import { PhotoKind } from '../../data/sataraData';

export const RoomSchematic: React.FC<{ kind?: PhotoKind }> = ({ kind = 'room' }) => {
  if (kind === 'thali') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#E4E4E7" />
        <Circle cx={120} cy={75} r={56} fill="#FAFAFA" stroke="#71717A" strokeWidth={2.2} />
        <Circle cx={94} cy={48} r={13} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.5} />
        <Circle cx={122} cy={44} r={13} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.5} />
        <Circle cx={149} cy={52} r={13} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.5} />
        <Circle cx={96} cy={90} r={21} fill="#F4F4F5" stroke="#71717A" strokeWidth={1.5} strokeDasharray="3 2" />
        <Ellipse cx={142} cy={92} rx={18} ry={13} fill="#E4E4E7" stroke="#71717A" strokeWidth={1.5} />
      </Svg>
    );
  }
  if (kind === 'tiffin') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#E4E4E7" />
        <Path d="M98 34 C98 20 142 20 142 34" fill="none" stroke="#3F3F46" strokeWidth={3} strokeLinecap="round" />
        <Rect x={82} y={34} width={76} height={28} rx={6} fill="#FAFAFA" stroke="#52525B" strokeWidth={1.8} />
        <Rect x={82} y={65} width={76} height={28} rx={6} fill="#F4F4F5" stroke="#52525B" strokeWidth={1.8} />
        <Rect x={82} y={96} width={76} height={28} rx={6} fill="#E4E4E7" stroke="#52525B" strokeWidth={1.8} />
        <Path d="M76 34 V120 M164 34 V120" stroke="#71717A" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'curry') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#D4D4D8" />
        <Circle cx={88} cy={78} r={34} fill="#F4F4F5" stroke="#52525B" strokeWidth={2} />
        <Circle cx={88} cy={78} r={24} fill="#71717A" />
        <Circle cx={158} cy={78} r={32} fill="#FAFAFA" stroke="#71717A" strokeWidth={2} strokeDasharray="4 3" />
      </Svg>
    );
  }
  if (kind === 'bath') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#D4D4D8" />
        <Rect x={92} y={20} width={56} height={62} rx={12} fill="#FAFAFA" stroke="#52525B" strokeWidth={1.8} />
        <Rect x={76} y={96} width={88} height={22} rx={8} fill="#F4F4F5" stroke="#52525B" strokeWidth={1.8} />
        <Rect x={114} y={118} width={12} height={20} fill="#A1A1AA" />
      </Svg>
    );
  }
  if (kind === 'exterior') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#E4E4E7" />
        <Rect x={48} y={18} width={144} height={118} rx={8} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.8} />
        <Rect x={66} y={34} width={28} height={22} rx={3} fill="#FAFAFA" stroke="#71717A" strokeWidth={1.4} />
        <Rect x={106} y={34} width={28} height={22} rx={3} fill="#FAFAFA" stroke="#71717A" strokeWidth={1.4} />
        <Rect x={146} y={34} width={28} height={22} rx={3} fill="#FAFAFA" stroke="#71717A" strokeWidth={1.4} />
        <Rect x={66} y={70} width={108} height={20} rx={4} fill="#F4F4F5" stroke="#71717A" strokeWidth={1.4} />
        <Rect x={106} y={102} width={28} height={34} rx={3} fill="#52525B" />
      </Svg>
    );
  }
  if (kind === 'pg-beds') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
        <Rect width={240} height={150} fill="#E4E4E7" />
        <Rect x={76} y={18} width={88} height={36} rx={5} fill="#FAFAFA" stroke="#A1A1AA" strokeWidth={1.5} />
        <Line x1={120} y1={18} x2={120} y2={54} stroke="#A1A1AA" strokeWidth={1.5} />
        <Rect x={20} y={76} width={90} height={48} rx={8} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.6} />
        <Rect x={130} y={76} width={90} height={48} rx={8} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.6} />
      </Svg>
    );
  }
  return (
    <Svg width="100%" height="100%" viewBox="0 0 240 150" preserveAspectRatio="xMidYMid slice">
      <Rect width={240} height={150} fill="#E4E4E7" />
      <Rect x={26} y={20} width={44} height={62} rx={5} fill="#D4D4D8" stroke="#71717A" strokeWidth={1.5} />
      <Rect x={134} y={22} width={76} height={44} rx={5} fill="#FAFAFA" stroke="#A1A1AA" strokeWidth={1.5} />
      <Line x1={172} y1={22} x2={172} y2={66} stroke="#A1A1AA" strokeWidth={1.5} />
      <Rect x={44} y={88} width={152} height={46} rx={10} fill="#D4D4D8" stroke="#52525B" strokeWidth={1.8} />
      <Rect x={58} y={96} width={38} height={16} rx={5} fill="#FAFAFA" stroke="#71717A" strokeWidth={1.3} />
      <Rect x={104} y={96} width={38} height={16} rx={5} fill="#FAFAFA" stroke="#71717A" strokeWidth={1.3} />
    </Svg>
  );
};