import { useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FloatingCallout } from '../types';

function CalloutBadge({ item }: { item: FloatingCallout }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const age = (Date.now() - item.createdAt) / 1000;
    ref.current.position.y = item.position[1] + 1.35 + age * 1.2;
  });

  return (
    <group ref={ref} position={[item.position[0], item.position[1] + 1.35, item.position[2]]}>
      <Html center distanceFactor={16} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: 'linear-gradient(180deg, #FDF9EE 0%, #EFE5CE 100%)',
            color: item.color,
            border: `2px solid ${item.color}`,
            borderRadius: '999px',
            padding: '5px 12px',
            fontWeight: 900,
            fontSize: '14px',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            boxShadow: '0 6px 18px rgba(20, 18, 14, 0.28)',
          }}
        >
          {item.text}
        </div>
      </Html>
    </group>
  );
}

export function WorldEffectsV2({ callouts }: { callouts: FloatingCallout[] }) {
  return (
    <group name="WorldEffectsV2">
      {callouts.map((item) => (
        <CalloutBadge key={item.id} item={item} />
      ))}
    </group>
  );
}
