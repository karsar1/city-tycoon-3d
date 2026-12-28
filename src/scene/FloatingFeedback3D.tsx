import { useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface FloatingCallout {
  id: number;
  position: [number, number, number];
  text: string;
  color: string;
  createdAt: number;
}

function FloatingItem({ item }: { item: FloatingCallout }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const age = (Date.now() - item.createdAt) / 1000;
    ref.current.position.y = item.position[1] + 1.3 + age * 1.15;
  });

  return (
    <group ref={ref} position={[item.position[0], item.position[1] + 1.3, item.position[2]]}>
      <Html center distanceFactor={14} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: '#FAF7F0',
            color: item.color,
            border: `2px solid ${item.color}`,
            borderRadius: '999px',
            padding: '4px 10px',
            fontWeight: 800,
            fontSize: '13px',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(20, 30, 45, 0.18)',
          }}
        >
          {item.text}
        </div>
      </Html>
    </group>
  );
}

export function FloatingFeedback3D({ callouts }: { callouts: FloatingCallout[] }) {
  return (
    <group name="FloatingFeedback">
      {callouts.map((item) => (
        <FloatingItem key={item.id} item={item} />
      ))}
    </group>
  );
}
