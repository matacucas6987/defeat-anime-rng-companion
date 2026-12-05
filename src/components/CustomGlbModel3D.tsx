import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface CustomGlbModel3DProps {
  buffer: ArrayBuffer;
  isUltra: boolean;
  abilityTimeRef: React.MutableRefObject<number>;
  onError?: (msg: string) => void;
}

export function CustomGlbModel3D({
  buffer,
  isUltra,
  abilityTimeRef,
  onError,
}: CustomGlbModel3DProps) {
  const [modelScene, setModelScene] = useState<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    let disposed = false;
    const loader = new GLTFLoader();

    // Clone buffer so GLTFLoader parsing never detaches the persisted IndexedDB copy
    const copy = buffer.slice(0);

    loader.parse(
      copy,
      '',
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene || new THREE.Group();

        // Auto-normalize scale & anchor feet cleanly onto the 3D pedestal (y = 0.04)
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetHeight = 2.15;
        const scale = targetHeight / maxDim;

        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -box.min.y * scale + 0.04,
          -center.z * scale,
        );

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = isUltra;
            obj.receiveShadow = isUltra;
          }
        });

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(root);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
          mixerRef.current = mixer;
        } else {
          mixerRef.current = null;
        }

        setModelScene(root);
      },
      (err) => {
        if (!disposed) {
          onError?.(err instanceof Error ? err.message : 'Invalid GLB file');
        }
      },
    );

    return () => {
      disposed = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
    };
  }, [buffer, isUltra, onError]);

  useFrame((state, delta) => {
    mixerRef.current?.update(delta);
    if (groupRef.current) {
      const atk = abilityTimeRef.current;
      if (atk >= 0) {
        abilityTimeRef.current += delta;
        if (abilityTimeRef.current > 1.25) abilityTimeRef.current = -1;
        const p = Math.min(1, atk / 1.1);
        groupRef.current.rotation.y = Math.sin(p * Math.PI * 2) * 0.45;
        groupRef.current.position.y = Math.sin(p * Math.PI) * 0.22;
      } else {
        groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.1;
        groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.8) * 0.03;
      }
    }
  });

  if (!modelScene) return null;

  return (
    <group ref={groupRef}>
      <primitive object={modelScene} />
    </group>
  );
}
