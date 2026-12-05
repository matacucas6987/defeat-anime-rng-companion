import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { Box, RotateCcw, Sparkles as SparklesIcon, Swords, Undo2, Zap } from 'lucide-react';
import type { UnitRecord } from '../types/database';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  ELEMENT_PALETTE_3D,
  RARITY_PALETTE_3D,
  resolveCharacterStyle3D,
} from '../utils/characterStyle3D';
import type { CharacterVisualProfile3D } from '../utils/characterStyle3D';
import { BerserkerArmor3D, BerserkerAtmosphere3D } from './BerserkerArmor3D';
import { CustomGlbModel3D } from './CustomGlbModel3D';
import {
  deleteCustomGlbModel,
  loadCustomGlbModel,
  saveCustomGlbModel,
} from '../storage/offlineStore';
import { useGraphics } from '../context/GraphicsContext';
import { getElementLabel, getStarLabelLocalized, useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface CharacterStage3DProps {
  unit: UnitRecord;
  starLevel?: number; // 0..10 (6..10 = 1★-5★ Rainbow)
  mutationId?: string;
  mutationLabel?: string;
  showRemoteImages?: boolean;
  isTransformed?: boolean;
  compact?: boolean;
  summonBurstKey?: number;
  className?: string;
}

/* ==================== WebGL Guard & Error Boundary ==================== */

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Stage3DErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/* ==================== Camera Smooth Transition Controller ==================== */

function CameraRig({
  resetCounter,
  userInteractedRef,
  summonBurstKey,
  controlsRef,
  isBerserker,
}: {
  resetCounter: number;
  userInteractedRef: React.MutableRefObject<boolean>;
  summonBurstKey: number;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  isBerserker: boolean;
}) {
  const { camera } = useThree();
  const animProgressRef = useRef(0);
  const startPosRef = useRef(new THREE.Vector3(0.95, 2.35, 7.2));
  const goalPos = useMemo(
    () => (isBerserker ? new THREE.Vector3(-0.18, 1.38, 5.55) : new THREE.Vector3(0.45, 1.48, 5.15)),
    [isBerserker],
  );
  const goalTarget = useMemo(
    () => (isBerserker ? new THREE.Vector3(-0.22, 1.12, 0) : new THREE.Vector3(0, 1.0, 0)),
    [isBerserker],
  );

  useEffect(() => {
    userInteractedRef.current = false;
    animProgressRef.current = 0;
    startPosRef.current.set(
      isBerserker ? -0.55 : summonBurstKey > 0 ? 0.0 : 1.1,
      2.25,
      isBerserker ? 7.3 : summonBurstKey > 0 ? 7.6 : 6.7,
    );
    camera.position.copy(startPosRef.current);
    if (controlsRef.current) {
      controlsRef.current.target.copy(goalTarget);
      controlsRef.current.update();
    }
  }, [resetCounter, summonBurstKey, isBerserker, camera, controlsRef, goalTarget, userInteractedRef]);

  useFrame((_state, delta) => {
    if (userInteractedRef.current) return;
    if (animProgressRef.current >= 1) return;
    animProgressRef.current = Math.min(1, animProgressRef.current + delta * 1.45);
    const ease = 1 - Math.pow(1 - animProgressRef.current, 3);
    camera.position.lerpVectors(startPosRef.current, goalPos, ease);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(goalTarget, 0.12);
      controlsRef.current.update();
    }
  });

  return null;
}

/* ==================== 3D Weapons ==================== */

function CharacterWeapon3D({ profile }: { profile: CharacterVisualProfile3D }) {
  const orbRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (orbRef.current) {
      orbRef.current.rotation.y = state.clock.elapsedTime * 2.2;
      orbRef.current.rotation.x = state.clock.elapsedTime * 1.4;
    }
  });

  switch (profile.weapon) {
    case 'greatsword':
      return (
        <group position={[0, -0.34, 0.14]} rotation={[0.42, 0, -0.08]}>
          {/* Handle */}
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.032, 0.036, 0.34, 8]} />
            <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Crossguard */}
          <mesh position={[0, 0.0, 0]}>
            <boxGeometry args={[0.34, 0.06, 0.09]} />
            <meshStandardMaterial color={profile.accentColor} metalness={0.8} roughness={0.25} />
          </mesh>
          {/* Heavy Blade */}
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[0.15, 1.18, 0.04]} />
            <meshStandardMaterial color={profile.weaponPrimary} metalness={0.88} roughness={0.18} />
          </mesh>
          {/* Glowing Energy Edge */}
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[0.045, 1.12, 0.052]} />
            <meshStandardMaterial
              color={profile.weaponGlow}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
          {/* Blade Tip */}
          <mesh position={[0, 1.3, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.11, 0.11, 0.04]} />
            <meshStandardMaterial color={profile.weaponGlow} emissive={profile.weaponGlow} emissiveIntensity={1.6} />
          </mesh>
        </group>
      );

    case 'katana':
      return (
        <group position={[0, -0.32, 0.14]} rotation={[0.5, 0, -0.1]}>
          <mesh position={[0, -0.16, 0]}>
            <cylinderGeometry args={[0.025, 0.028, 0.3, 8]} />
            <meshStandardMaterial color="#111827" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.0, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.025, 12]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.58, 0.01]}>
            <boxGeometry args={[0.045, 1.12, 0.022]} />
            <meshStandardMaterial color={profile.weaponPrimary} metalness={0.92} roughness={0.12} />
          </mesh>
          <mesh position={[0.024, 0.58, 0.01]}>
            <boxGeometry args={[0.014, 1.1, 0.026]} />
            <meshStandardMaterial
              color={profile.weaponGlow}
              emissive={profile.weaponGlow}
              emissiveIntensity={2.1}
              toneMapped={false}
            />
          </mesh>
        </group>
      );

    case 'sword':
      return (
        <group position={[0, -0.32, 0.14]} rotation={[0.45, 0, -0.08]}>
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.028, 0.03, 0.26, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.26, 0.05, 0.07]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.09, 0.96, 0.03]} />
            <meshStandardMaterial color={profile.weaponPrimary} metalness={0.9} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.03, 0.9, 0.038]} />
            <meshStandardMaterial
              color={profile.weaponGlow}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      );

    case 'daggers':
      return (
        <group position={[0, -0.3, 0.12]} rotation={[0.95, 0, 0]}>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.18, 8]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <coneGeometry args={[0.055, 0.48, 4]} />
            <meshStandardMaterial
              color={profile.weaponPrimary}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.6}
              metalness={0.8}
              roughness={0.15}
            />
          </mesh>
        </group>
      );

    case 'guns_blade':
      return (
        <group position={[0, -0.32, 0.18]} rotation={[0.15, 0, 0]}>
          {/* Stylized Dual-Purpose Gun / Blade */}
          <mesh position={[0, 0.04, 0.12]}>
            <boxGeometry args={[0.08, 0.11, 0.42]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, -0.06, -0.02]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.07, 0.18, 0.09]} />
            <meshStandardMaterial color="#1f2937" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.05, 0.34]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial
              color={profile.weaponGlow}
              emissive={profile.weaponGlow}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      );

    case 'staff':
      return (
        <group position={[0, -0.25, 0.14]} rotation={[0.25, 0, -0.08]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.026, 0.03, 1.48, 10]} />
            <meshStandardMaterial color={profile.weaponPrimary} metalness={0.75} roughness={0.25} />
          </mesh>
          <group ref={orbRef} position={[0, 1.06, 0]}>
            <mesh>
              <octahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial
                color={profile.weaponGlow}
                emissive={profile.weaponGlow}
                emissiveIntensity={2.1}
                toneMapped={false}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.21, 0.018, 8, 24]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={profile.weaponGlow}
                emissiveIntensity={1.6}
              />
            </mesh>
          </group>
        </group>
      );

    case 'spear':
      return (
        <group position={[0, -0.2, 0.14]} rotation={[0.35, 0, -0.08]}>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.024, 0.026, 1.55, 8]} />
            <meshStandardMaterial color="#7f1d1d" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <coneGeometry args={[0.085, 0.36, 4]} />
            <meshStandardMaterial
              color={profile.weaponPrimary}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.9}
              metalness={0.85}
            />
          </mesh>
        </group>
      );

    case 'scythe':
      return (
        <group position={[0, -0.22, 0.12]} rotation={[0.3, 0, -0.08]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.026, 0.028, 1.52, 8]} />
            <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0.22, 0.94, 0]} rotation={[0, 0, -0.45]}>
            <boxGeometry args={[0.56, 0.11, 0.03]} />
            <meshStandardMaterial
              color={profile.weaponPrimary}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.8}
              metalness={0.85}
            />
          </mesh>
        </group>
      );

    case 'claws':
      return (
        <group position={[0, -0.34, 0.06]}>
          {[-0.055, 0, 0.055].map((xOff, i) => (
            <mesh key={i} position={[xOff, -0.14, 0.06]} rotation={[0.4, 0, 0]}>
              <coneGeometry args={[0.018, 0.28, 6]} />
              <meshStandardMaterial
                color={profile.weaponGlow}
                emissive={profile.weaponGlow}
                emissiveIntensity={2.0}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      );

    case 'orb':
      return (
        <group ref={orbRef} position={[0, -0.32, 0.24]}>
          <mesh>
            <icosahedronGeometry args={[0.13, 1]} />
            <meshStandardMaterial
              color={profile.weaponPrimary}
              emissive={profile.weaponGlow}
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[0.6, 0.4, 0]}>
            <torusGeometry args={[0.2, 0.014, 8, 24]} />
            <meshStandardMaterial
              color={profile.weaponGlow}
              emissive={profile.weaponGlow}
              emissiveIntensity={1.8}
            />
          </mesh>
        </group>
      );

    case 'fists':
    default:
      return (
        <mesh position={[0, -0.31, 0.02]}>
          <sphereGeometry args={[0.135, 12, 12]} />
          <meshStandardMaterial
            color={profile.weaponGlow}
            emissive={profile.weaponGlow}
            emissiveIntensity={1.3}
            transparent
            opacity={0.32}
          />
        </mesh>
      );
  }
}

/* ==================== 3D Articulated Anime / Roblox Hero Avatar ==================== */

function AnimeAvatar3D({
  profile,
  isRainbow,
  isTransformed,
  abilityTimeRef,
  isUltra,
}: {
  profile: CharacterVisualProfile3D;
  isRainbow: boolean;
  isTransformed: boolean;
  abilityTimeRef: React.MutableRefObject<number>;
  isUltra: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Mesh>(null);
  const plumeRef = useRef<THREE.Mesh>(null);
  const rainbowRimMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rainbowColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // Advance ability timer (0..1.25s)
    if (abilityTimeRef.current >= 0) {
      abilityTimeRef.current += delta;
      if (abilityTimeRef.current > 1.25) {
        abilityTimeRef.current = -1;
      }
    }
    const atk = abilityTimeRef.current;
    const isAttacking = atk >= 0;

    // Idle breathing + gentle heroic float
    if (rootRef.current) {
      let yOffset = Math.sin(t * 2.1) * 0.055;
      let zOffset = 0;
      let rotY = Math.sin(t * 0.7) * 0.08;

      if (isAttacking) {
        if (profile.abilityStyle === 'punch') {
          // Wind-up then explosive forward punch lunge
          if (atk < 0.25) {
            zOffset = -atk * 1.1;
            rotY = -atk * 2.2;
          } else if (atk < 0.65) {
            const p = (atk - 0.25) / 0.4;
            zOffset = -0.275 + Math.sin(p * Math.PI) * 0.72;
            rotY = -0.55 + p * 1.2;
          } else {
            const p = (atk - 0.65) / 0.6;
            rotY = 0.65 * (1 - p);
          }
        } else if (profile.abilityStyle === 'slash') {
          const swing = Math.sin(Math.min(1, atk / 0.85) * Math.PI);
          yOffset += swing * 0.26;
          rotY = -0.55 + swing * 1.45;
          zOffset = swing * 0.28;
        } else if (profile.abilityStyle === 'domain' || profile.abilityStyle === 'beam') {
          const rise = Math.sin(Math.min(1, atk / 1.15) * Math.PI);
          yOffset += rise * 0.38;
        } else if (profile.abilityStyle === 'shot') {
          const recoil = Math.sin(atk * 26) * 0.06 * Math.max(0, 1 - atk);
          zOffset = -0.08 + recoil;
        }
      }

      rootRef.current.position.y = 0.14 + yOffset;
      rootRef.current.position.z = zOffset;
      rootRef.current.rotation.y = rotY;
    }

    if (torsoRef.current) {
      torsoRef.current.scale.y = 1 + Math.sin(t * 2.4) * 0.015;
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 1.1) * 0.08;
      headRef.current.rotation.x = Math.sin(t * 1.6) * 0.035;
    }

    // Dynamic arm choreography
    if (rightArmRef.current && leftArmRef.current) {
      if (isAttacking) {
        if (profile.abilityStyle === 'punch') {
          const thrust = atk < 0.25 ? 0.65 : atk < 0.7 ? -1.55 : -1.55 * (1 - (atk - 0.7) / 0.55);
          rightArmRef.current.rotation.x = thrust;
          rightArmRef.current.rotation.z = -0.15;
          leftArmRef.current.rotation.x = 0.45;
          leftArmRef.current.rotation.z = 0.35;
        } else if (profile.abilityStyle === 'slash') {
          const slashArc = -1.7 + Math.min(1, atk / 0.65) * 2.55;
          rightArmRef.current.rotation.x = slashArc;
          rightArmRef.current.rotation.z = -0.45 + Math.min(1, atk / 0.65) * 0.75;
          leftArmRef.current.rotation.x = -0.5;
          leftArmRef.current.rotation.z = 0.45;
        } else if (profile.abilityStyle === 'domain' || profile.abilityStyle === 'beam') {
          rightArmRef.current.rotation.x = -1.35;
          rightArmRef.current.rotation.z = -0.4;
          leftArmRef.current.rotation.x = -1.35;
          leftArmRef.current.rotation.z = 0.4;
        } else {
          // Shot barrage
          rightArmRef.current.rotation.x = -1.42 + Math.sin(atk * 28) * 0.16;
          leftArmRef.current.rotation.x = -1.42 + Math.cos(atk * 28) * 0.16;
          rightArmRef.current.rotation.z = -0.1;
          leftArmRef.current.rotation.z = 0.1;
        }
      } else {
        rightArmRef.current.rotation.x = -0.28 + Math.sin(t * 2.1) * 0.07;
        rightArmRef.current.rotation.z = -0.18;
        leftArmRef.current.rotation.x = 0.18 - Math.sin(t * 2.1) * 0.07;
        leftArmRef.current.rotation.z = 0.22;
      }
    }

    // Flowing anime cape & knight plume physics
    if (capeRef.current) {
      const windSpeed = isAttacking ? 12 : 3.2;
      const windAmp = isAttacking ? 0.24 : 0.09;
      capeRef.current.rotation.x = 0.22 + Math.sin(t * windSpeed) * windAmp;
    }
    if (plumeRef.current) {
      plumeRef.current.rotation.x = -0.35 + Math.sin(t * 4.5) * 0.12;
    }

    // Iridescent Rainbow Stars shader sweep
    if (rainbowRimMatRef.current) {
      if (isRainbow) {
        rainbowColor.setHSL((t * 0.28) % 1, 0.92, 0.62);
        rainbowRimMatRef.current.emissive.copy(rainbowColor);
        rainbowRimMatRef.current.color.copy(rainbowColor);
      } else {
        rainbowRimMatRef.current.emissive.set(profile.accentColor);
        rainbowRimMatRef.current.color.set(profile.accentColor);
      }
    }
  });

  const scaleFactor = isTransformed ? 1.09 : 1.0;

  return (
    <group ref={rootRef} position={[0, 0.14, 0]} scale={[scaleFactor, scaleFactor, scaleFactor]}>
      {/* LEGS & BOOTS */}
      <group position={[-0.14, 0.42, 0]} rotation={[0.06, 0.08, 0.05]}>
        <mesh position={[0, -0.05, 0]} castShadow={isUltra}>
          <boxGeometry args={[0.17, 0.44, 0.18]} />
          <meshStandardMaterial color={profile.outfitSecondary} roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[0, -0.31, 0.03]} castShadow={isUltra}>
          <boxGeometry args={[0.185, 0.2, 0.24]} />
          <meshStandardMaterial color={profile.bootColor} roughness={0.35} metalness={0.4} />
        </mesh>
      </group>

      <group position={[0.14, 0.42, 0.04]} rotation={[-0.08, -0.1, -0.05]}>
        <mesh position={[0, -0.05, 0]} castShadow={isUltra}>
          <boxGeometry args={[0.17, 0.44, 0.18]} />
          <meshStandardMaterial color={profile.outfitSecondary} roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[0, -0.31, 0.03]} castShadow={isUltra}>
          <boxGeometry args={[0.185, 0.2, 0.24]} />
          <meshStandardMaterial color={profile.bootColor} roughness={0.35} metalness={0.4} />
        </mesh>
      </group>

      {/* TORSO + CHEST EMBLEM + BELT + CAPE */}
      <group ref={torsoRef} position={[0, 0.92, 0]}>
        <mesh castShadow={isUltra}>
          <boxGeometry args={[0.46, 0.56, 0.27]} />
          <meshStandardMaterial color={profile.outfitPrimary} roughness={0.38} metalness={0.32} />
        </mesh>

        {/* Shoulder armor pauldrons */}
        <mesh position={[-0.28, 0.22, 0]} rotation={[0, 0, 0.2]}>
          <boxGeometry args={[0.16, 0.14, 0.28]} />
          <meshStandardMaterial color={profile.outfitSecondary} metalness={0.55} roughness={0.28} />
        </mesh>
        <mesh position={[0.28, 0.22, 0]} rotation={[0, 0, -0.2]}>
          <boxGeometry args={[0.16, 0.14, 0.28]} />
          <meshStandardMaterial color={profile.outfitSecondary} metalness={0.55} roughness={0.28} />
        </mesh>

        {/* Glowing Core Emblem / Collar Accent */}
        <mesh position={[0, 0.08, 0.145]}>
          <octahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial
            ref={rainbowRimMatRef}
            color={profile.accentColor}
            emissive={profile.accentColor}
            emissiveIntensity={isRainbow ? 2.2 : 1.4}
            toneMapped={false}
          />
        </mesh>

        {/* Belt */}
        <mesh position={[0, -0.22, 0]}>
          <boxGeometry args={[0.48, 0.09, 0.29]} />
          <meshStandardMaterial color="#111827" roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.22, 0.15]}>
          <boxGeometry args={[0.12, 0.075, 0.03]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Flowing Cape */}
        {profile.hasCape && (
          <mesh
            ref={capeRef}
            position={[0, 0.18, -0.17]}
            rotation={[0.22, 0, 0]}
            castShadow={isUltra}
          >
            <boxGeometry args={[0.56, 0.96, 0.035]} />
            <meshStandardMaterial
              color={profile.capeColor}
              roughness={0.55}
              metalness={0.15}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>

      {/* RIGHT ARM + MAIN WEAPON */}
      <group ref={rightArmRef} position={[0.33, 1.12, 0]}>
        <mesh position={[0, -0.15, 0]} castShadow={isUltra}>
          <boxGeometry args={[0.15, 0.36, 0.16]} />
          <meshStandardMaterial color={profile.outfitPrimary} roughness={0.4} metalness={0.25} />
        </mesh>
        {/* Glove / Forearm */}
        <mesh position={[0, -0.34, 0.01]} castShadow={isUltra}>
          <boxGeometry args={[0.165, 0.18, 0.175]} />
          <meshStandardMaterial color={profile.gloveColor} roughness={0.3} metalness={0.35} />
        </mesh>
        <CharacterWeapon3D profile={profile} />
      </group>

      {/* LEFT ARM (+ OFF-HAND FOR DUAL WIELDERS) */}
      <group ref={leftArmRef} position={[-0.33, 1.12, 0]}>
        <mesh position={[0, -0.15, 0]} castShadow={isUltra}>
          <boxGeometry args={[0.15, 0.36, 0.16]} />
          <meshStandardMaterial color={profile.outfitPrimary} roughness={0.4} metalness={0.25} />
        </mesh>
        <mesh position={[0, -0.34, 0.01]} castShadow={isUltra}>
          <boxGeometry args={[0.165, 0.18, 0.175]} />
          <meshStandardMaterial color={profile.gloveColor} roughness={0.3} metalness={0.35} />
        </mesh>
        {(profile.weapon === 'daggers' || profile.weapon === 'claws' || profile.weapon === 'fists' || profile.weapon === 'guns_blade') && (
          <CharacterWeapon3D
            profile={
              profile.weapon === 'guns_blade'
                ? { ...profile, weapon: 'sword' }
                : profile
            }
          />
        )}
      </group>

      {/* HEAD + EXPRESSIVE EYES + DYNAMIC HEADGEAR */}
      <group ref={headRef} position={[0, 1.44, 0]}>
        {/* Stylized Anime/Roblox Head */}
        <mesh castShadow={isUltra}>
          <boxGeometry args={[0.42, 0.42, 0.4]} />
          <meshStandardMaterial
            color={profile.headgear === 'knight_plume' ? profile.outfitPrimary : profile.skinColor}
            roughness={profile.headgear === 'bald' ? 0.22 : 0.45}
            metalness={profile.headgear === 'knight_plume' ? 0.8 : 0.05}
          />
        </mesh>

        {/* Glowing Eyes */}
        {profile.headgear !== 'blindfold' && (
          <>
            <mesh position={[-0.095, 0.02, 0.205]}>
              <boxGeometry args={[0.075, 0.055, 0.015]} />
              <meshStandardMaterial
                color={profile.eyeColor}
                emissive={profile.eyeColor}
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.095, 0.02, 0.205]}>
              <boxGeometry args={[0.075, 0.055, 0.015]} />
              <meshStandardMaterial
                color={profile.eyeColor}
                emissive={profile.eyeColor}
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
          </>
        )}

        {/* Headgear Variants */}
        {profile.headgear === 'bald' && (
          <mesh position={[0.08, 0.17, 0.13]} rotation={[-0.3, 0.2, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#ffffff" emissive="#fffbeb" emissiveIntensity={0.65} transparent opacity={0.55} />
          </mesh>
        )}

        {profile.headgear === 'knight_plume' && (
          <group>
            {/* Helmet Crest & Visor */}
            <mesh position={[0, 0.23, 0]}>
              <boxGeometry args={[0.1, 0.12, 0.44]} />
              <meshStandardMaterial color={profile.accentColor} metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh ref={plumeRef} position={[0, 0.24, -0.34]} rotation={[-0.35, 0, 0]}>
              <coneGeometry args={[0.1, 0.65, 6]} />
              <meshStandardMaterial
                color={profile.plumeColor || '#e11d48'}
                emissive={profile.plumeColor || '#e11d48'}
                emissiveIntensity={0.5}
              />
            </mesh>
          </group>
        )}

        {(profile.headgear === 'hair_spiky' || profile.headgear === 'blindfold' || profile.headgear === 'mask') && (
          <group>
            <mesh position={[0, 0.2, -0.02]}>
              <boxGeometry args={[0.46, 0.15, 0.44]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.55} />
            </mesh>
            {/* Spiky anime hair tufts */}
            {[-0.16, 0, 0.16].map((x, idx) => (
              <mesh key={idx} position={[x, 0.31, idx === 1 ? 0.06 : -0.04]} rotation={[0.25, 0, (idx - 1) * -0.35]}>
                <coneGeometry args={[0.085, 0.22, 4]} />
                <meshStandardMaterial color={profile.hairColor} roughness={0.5} />
              </mesh>
            ))}
            <mesh position={[0, 0.06, -0.22]}>
              <boxGeometry args={[0.44, 0.36, 0.08]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.55} />
            </mesh>
          </group>
        )}

        {profile.headgear === 'hair_long' && (
          <group>
            <mesh position={[0, 0.2, -0.02]}>
              <boxGeometry args={[0.46, 0.14, 0.44]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.1, -0.22]}>
              <boxGeometry args={[0.46, 0.68, 0.1]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.5} />
            </mesh>
          </group>
        )}

        {profile.headgear === 'hair_twintails' && (
          <group>
            <mesh position={[0, 0.2, -0.02]}>
              <boxGeometry args={[0.46, 0.14, 0.44]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.45} />
            </mesh>
            <mesh position={[-0.31, -0.05, -0.08]} rotation={[0.1, 0, 0.28]}>
              <coneGeometry args={[0.095, 0.72, 6]} />
              <meshStandardMaterial
                color={profile.hairColor}
                emissive={profile.hairColor}
                emissiveIntensity={0.28}
              />
            </mesh>
            <mesh position={[0.31, -0.05, -0.08]} rotation={[0.1, 0, -0.28]}>
              <coneGeometry args={[0.095, 0.72, 6]} />
              <meshStandardMaterial
                color={profile.hairColor}
                emissive={profile.hairColor}
                emissiveIntensity={0.28}
              />
            </mesh>
          </group>
        )}

        {profile.headgear === 'horns' && (
          <group>
            <mesh position={[-0.16, 0.28, 0.05]} rotation={[0.3, 0, 0.45]}>
              <coneGeometry args={[0.055, 0.26, 6]} />
              <meshStandardMaterial
                color={profile.accentColor}
                emissive={profile.accentColor}
                emissiveIntensity={1.2}
              />
            </mesh>
            <mesh position={[0.16, 0.28, 0.05]} rotation={[0.3, 0, -0.45]}>
              <coneGeometry args={[0.055, 0.26, 6]} />
              <meshStandardMaterial
                color={profile.accentColor}
                emissive={profile.accentColor}
                emissiveIntensity={1.2}
              />
            </mesh>
          </group>
        )}

        {profile.headgear === 'blindfold' && (
          <mesh position={[0, 0.03, 0.01]}>
            <boxGeometry args={[0.44, 0.11, 0.42]} />
            <meshStandardMaterial color="#09090f" roughness={0.4} />
          </mesh>
        )}

        {profile.headgear === 'mask' && (
          <mesh position={[0, 0.03, 0.206]}>
            <boxGeometry args={[0.34, 0.12, 0.025]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.2} />
          </mesh>
        )}

        {profile.headgear === 'visor' && (
          <mesh position={[0, 0.03, 0.208]}>
            <boxGeometry args={[0.38, 0.1, 0.03]} />
            <meshStandardMaterial
              color={profile.eyeColor}
              emissive={profile.eyeColor}
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
        )}

        {profile.headgear === 'hat' && (
          <group position={[0, 0.22, 0]}>
            <mesh>
              <cylinderGeometry args={[0.38, 0.4, 0.045, 16]} />
              <meshStandardMaterial color={profile.outfitPrimary} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.21, 0.24, 0.22, 16]} />
              <meshStandardMaterial color={profile.outfitSecondary} roughness={0.45} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

/* ==================== Pedestal + Elemental Runic Rings ==================== */

function SummoningPedestal3D({
  unit,
  isRainbow,
  isUltra,
}: {
  unit: UnitRecord;
  isRainbow: boolean;
  isUltra: boolean;
}) {
  const el = ELEMENT_PALETTE_3D[unit.element] || ELEMENT_PALETTE_3D.Unknown;
  const rar = RARITY_PALETTE_3D[unit.rarity] || RARITY_PALETTE_3D.Cosmic;
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const runeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * (el.ringShape === 'wind' ? 1.8 : 0.75);
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y -= delta * (el.ringShape === 'wind' ? 1.4 : 0.55);
    }
    if (isRainbow && rimMatRef.current && runeMatRef.current) {
      tmpColor.setHSL((t * 0.22) % 1, 0.92, 0.6);
      rimMatRef.current.emissive.copy(tmpColor);
      rimMatRef.current.color.copy(tmpColor);
      tmpColor.setHSL(((t * 0.22) + 0.33) % 1, 0.95, 0.65);
      runeMatRef.current.emissive.copy(tmpColor);
      runeMatRef.current.color.copy(tmpColor);
    }
  });

  const runeCount = isUltra ? 8 : 5;

  return (
    <group position={[0, -0.08, 0]}>
      {/* Main Octagonal Metallic Pedestal */}
      <mesh position={[0, -0.14, 0]} receiveShadow={isUltra}>
        <cylinderGeometry args={[1.18, 1.38, 0.28, 8]} />
        <meshStandardMaterial color="#111122" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow={isUltra}>
        <cylinderGeometry args={[0.92, 1.06, 0.09, 8]} />
        <meshStandardMaterial color="#191933" metalness={0.86} roughness={0.22} />
      </mesh>

      {/* Luminous Energy Rim */}
      <mesh position={[0, 0.065, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.95, 0.026, 10, 32]} />
        <meshStandardMaterial
          ref={rimMatRef}
          color={rar.primary}
          emissive={rar.primary}
          emissiveIntensity={1.9}
          toneMapped={false}
        />
      </mesh>

      {/* Primary Rotating Runic Ring */}
      <mesh ref={ring1Ref} position={[0, 0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.38, 0.02, 8, 48]} />
        <meshStandardMaterial
          ref={runeMatRef}
          color={el.primary}
          emissive={el.emissive}
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>

      {/* Elemental Geometry Nodes around the Pedestal */}
      <group ref={ring2Ref} position={[0, 0.14, 0]}>
        {Array.from({ length: runeCount }).map((_, idx) => {
          const angle = (idx / runeCount) * Math.PI * 2;
          const r = 1.44;
          const x = Math.cos(angle) * r;
          const z = Math.sin(angle) * r;
          return (
            <mesh
              key={idx}
              position={[x, el.ringShape === 'earth' ? 0.08 : 0.16, z]}
              rotation={[
                el.ringShape === 'wind' ? 0.5 : 0,
                -angle,
                el.ringShape === 'flame' ? 0.2 : 0,
              ]}
            >
              {el.ringShape === 'ice' ? (
                <octahedronGeometry args={[0.1, 0]} />
              ) : el.ringShape === 'earth' ? (
                <boxGeometry args={[0.13, 0.28, 0.13]} />
              ) : el.ringShape === 'dark' ? (
                <sphereGeometry args={[0.085, 10, 10]} />
              ) : (
                <coneGeometry args={[0.075, 0.24, 4]} />
              )}
              <meshStandardMaterial
                color={el.primary}
                emissive={el.emissive}
                emissiveIntensity={1.7}
                transparent
                opacity={0.9}
                toneMapped={false}
              />
            </mesh>
          );
        })}

        {/* Extra tilted aerodynamic halo for Wind / Cosmic */}
        {(el.ringShape === 'wind' || el.ringShape === 'light' || isRainbow) && (
          <mesh rotation={[Math.PI / 2.6, 0.3, 0]} position={[0, 0.32, 0]}>
            <torusGeometry args={[1.52, 0.014, 8, 40]} />
            <meshStandardMaterial
              color={el.emissive}
              emissive={el.emissive}
              emissiveIntensity={1.5}
              transparent
              opacity={0.75}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

/* ==================== Mutation Auras & Rainbow Star Orbits ==================== */

function MutationAndStarAura3D({
  mutationId,
  starLevel,
  isUltra,
}: {
  mutationId: string;
  starLevel: number;
  isUltra: boolean;
}) {
  const isRainbow = starLevel >= 6;
  const rainbowStarCount = isRainbow ? Math.min(5, starLevel - 5) : 0;
  const wingLeftRef = useRef<THREE.Group>(null);
  const wingRightRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Group>(null);
  const gearsRef = useRef<THREE.Group>(null);
  const starsOrbitRef = useRef<THREE.Group>(null);
  const rainbowRingRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (wingLeftRef.current && wingRightRef.current) {
      const flap = Math.sin(t * 2.4) * 0.16;
      wingLeftRef.current.rotation.y = 0.42 + flap;
      wingRightRef.current.rotation.y = -0.42 - flap;
    }
    if (haloRef.current) {
      haloRef.current.rotation.z += delta * 1.1;
      haloRef.current.position.y = 2.02 + Math.sin(t * 2.5) * 0.05;
    }
    if (gearsRef.current) {
      gearsRef.current.rotation.z += delta * 0.9;
      gearsRef.current.rotation.y = Math.sin(t * 0.8) * 0.35;
    }
    if (starsOrbitRef.current) {
      starsOrbitRef.current.rotation.y += delta * 0.85;
    }
    if (isRainbow && rainbowRingRef.current) {
      tmpColor.setHSL((t * 0.35) % 1, 0.95, 0.65);
      rainbowRingRef.current.color.copy(tmpColor);
      rainbowRingRef.current.emissive.copy(tmpColor);
    }
  });

  return (
    <group>
      {/* SERAPHIM: Golden Celestial Light Wings */}
      {(mutationId === 'seraphim' || mutationId === 'angelic') && (
        <group position={[0, 1.16, -0.26]}>
          <group ref={wingLeftRef} position={[-0.14, 0, 0]}>
            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                position={[-0.45 - i * 0.18, 0.25 - i * 0.22, -i * 0.04]}
                rotation={[0, 0, 0.35 - i * 0.36]}
              >
                <boxGeometry args={[0.72 - i * 0.12, 0.14, 0.03]} />
                <meshStandardMaterial
                  color={mutationId === 'seraphim' ? '#fde047' : '#e0f2fe'}
                  emissive={mutationId === 'seraphim' ? '#f59e0b' : '#38bdf8'}
                  emissiveIntensity={2.1}
                  transparent
                  opacity={0.88}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
          <group ref={wingRightRef} position={[0.14, 0, 0]}>
            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                position={[0.45 + i * 0.18, 0.25 - i * 0.22, -i * 0.04]}
                rotation={[0, 0, -0.35 + i * 0.36]}
              >
                <boxGeometry args={[0.72 - i * 0.12, 0.14, 0.03]} />
                <meshStandardMaterial
                  color={mutationId === 'seraphim' ? '#fde047' : '#e0f2fe'}
                  emissive={mutationId === 'seraphim' ? '#f59e0b' : '#38bdf8'}
                  emissiveIntensity={2.1}
                  transparent
                  opacity={0.88}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* HONORED: Royal Blue Halo + Ascension Crown */}
      {(mutationId === 'honored' || mutationId === 'seraphim' || mutationId === 'angelic') && (
        <group ref={haloRef} position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <torusGeometry args={[0.38, 0.025, 10, 32]} />
            <meshStandardMaterial
              color={mutationId === 'honored' ? '#38bdf8' : '#fde047'}
              emissive={mutationId === 'honored' ? '#2563eb' : '#f59e0b'}
              emissiveIntensity={2.3}
              toneMapped={false}
            />
          </mesh>
          {mutationId === 'honored' && (
            <mesh>
              <torusGeometry args={[0.52, 0.012, 8, 24]} />
              <meshStandardMaterial
                color="#93c5fd"
                emissive="#3b82f6"
                emissiveIntensity={1.8}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      )}

      {/* GENIUS: Spinning Arcane Gears & Cyber-Runic Rings */}
      {(mutationId === 'genius' || mutationId === 'astral') && (
        <group ref={gearsRef} position={[0, 1.15, -0.35]}>
          <mesh>
            <torusGeometry args={[0.78, 0.028, 8, 24]} />
            <meshStandardMaterial
              color={mutationId === 'genius' ? '#22d3ee' : '#c084fc'}
              emissive={mutationId === 'genius' ? '#06b6d4' : '#a855f7'}
              emissiveIntensity={2.1}
              toneMapped={false}
            />
          </mesh>
          {Array.from({ length: 8 }).map((_, idx) => {
            const a = (idx / 8) * Math.PI * 2;
            return (
              <mesh key={idx} position={[Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0]} rotation={[0, 0, a]}>
                <boxGeometry args={[0.12, 0.08, 0.04]} />
                <meshStandardMaterial
                  color={mutationId === 'genius' ? '#67e8f9' : '#e879f9'}
                  emissive={mutationId === 'genius' ? '#06b6d4' : '#9333ea'}
                  emissiveIntensity={2.0}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* BLOSSOM / DIAMOND / GOLD Floating Shards */}
      {(mutationId === 'blossom' || mutationId === 'diamond' || mutationId === 'gold') && (
        <group ref={starsOrbitRef} position={[0, 1.1, 0]}>
          {Array.from({ length: isUltra ? 6 : 4 }).map((_, idx) => {
            const a = (idx / (isUltra ? 6 : 4)) * Math.PI * 2;
            const c =
              mutationId === 'blossom'
                ? '#f472b6'
                : mutationId === 'diamond'
                  ? '#67e8f9'
                  : '#facc15';
            return (
              <mesh key={idx} position={[Math.cos(a) * 1.15, ((idx % 3) - 1) * 0.35, Math.sin(a) * 1.15]}>
                <octahedronGeometry args={[0.095, 0]} />
                <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.9} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* RAINBOW STARS (1★–5★ RB): Iridescent Orbital Stars & Prismatic Halo */}
      {isRainbow && (
        <group>
          <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2.2, 0.25, 0]}>
            <torusGeometry args={[1.28, 0.018, 10, 48]} />
            <meshStandardMaterial
              ref={rainbowRingRef}
              color="#e879f9"
              emissive="#22d3ee"
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
          <group ref={starsOrbitRef} position={[0, 1.15, 0]}>
            {Array.from({ length: rainbowStarCount }).map((_, idx) => {
              const a = (idx / Math.max(1, rainbowStarCount)) * Math.PI * 2;
              const hue = (idx / 5) * 360;
              const col = `hsl(${hue}, 95%, 65%)`;
              return (
                <mesh key={idx} position={[Math.cos(a) * 1.24, Math.sin(a * 2) * 0.22, Math.sin(a) * 1.24]}>
                  <octahedronGeometry args={[0.11, 0]} />
                  <meshStandardMaterial color={col} emissive={col} emissiveIntensity={2.2} toneMapped={false} />
                </mesh>
              );
            })}
          </group>
        </group>
      )}
    </group>
  );
}

/* ==================== 3D Ability Attack Visual Effects ==================== */

function AbilityVfx3D({
  profile,
  abilityTimeRef,
}: {
  profile: CharacterVisualProfile3D;
  abilityTimeRef: React.MutableRefObject<number>;
}) {
  const wave1Ref = useRef<THREE.Mesh>(null);
  const wave2Ref = useRef<THREE.Mesh>(null);
  const slashRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const domainRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const atk = abilityTimeRef.current;
    const active = atk >= 0 && atk <= 1.2;
    const p = active ? Math.min(1, atk / 1.1) : 0;

    if (wave1Ref.current) {
      wave1Ref.current.visible = active;
      if (active) {
        const s = 0.4 + p * 3.6;
        wave1Ref.current.scale.set(s, s, s);
        const mat = wave1Ref.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - p) * 0.9);
      }
    }

    if (wave2Ref.current) {
      wave2Ref.current.visible = active && atk > 0.14;
      if (active && atk > 0.14) {
        const p2 = Math.min(1, (atk - 0.14) / 0.96);
        const s = 0.3 + p2 * 4.2;
        wave2Ref.current.scale.set(s, s, s);
        const mat = wave2Ref.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - p2) * 0.72);
      }
    }

    if (slashRef.current) {
      slashRef.current.visible = active && (profile.abilityStyle === 'slash' || profile.abilityStyle === 'shot');
      if (slashRef.current.visible) {
        slashRef.current.rotation.z = -0.7 + p * 2.2;
        const sc = 0.6 + Math.sin(p * Math.PI) * 1.45;
        slashRef.current.scale.set(sc, sc, sc);
        slashRef.current.position.z = 0.55 + p * 1.4;
      }
    }

    if (beamRef.current) {
      beamRef.current.visible = active && profile.abilityStyle === 'beam';
      if (beamRef.current.visible) {
        const pulse = Math.sin(p * Math.PI);
        beamRef.current.scale.set(0.35 + pulse * 0.85, 1 + p * 1.8, 0.35 + pulse * 0.85);
        const mat = beamRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = pulse * 0.85;
      }
    }

    if (domainRef.current) {
      domainRef.current.visible = active && profile.abilityStyle === 'domain';
      if (domainRef.current.visible) {
        const pulse = Math.sin(p * Math.PI);
        const s = 0.6 + pulse * 2.4;
        domainRef.current.scale.set(s, s, s);
        const mat = domainRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = pulse * 0.36;
      }
    }
  });

  return (
    <group position={[0, 0.95, 0]}>
      {/* Expanding Shockwave Rings */}
      <mesh ref={wave1Ref} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.85, 0.055, 10, 40]} />
        <meshBasicMaterial color={profile.auraPrimary} transparent opacity={0} toneMapped={false} />
      </mesh>
      <mesh ref={wave2Ref} rotation={[Math.PI / 2.2, 0.4, 0]} visible={false}>
        <torusGeometry args={[0.9, 0.038, 10, 40]} />
        <meshBasicMaterial color={profile.auraSecondary} transparent opacity={0} toneMapped={false} />
      </mesh>

      {/* Energy Slash / Barrage Arcs */}
      <group ref={slashRef} visible={false}>
        <mesh rotation={[0, 0, 0.35]}>
          <torusGeometry args={[1.05, 0.06, 8, 32, Math.PI * 1.15]} />
          <meshBasicMaterial color={profile.weaponGlow} transparent opacity={0.92} toneMapped={false} />
        </mesh>
        <mesh rotation={[0.4, 0.5, -0.55]}>
          <torusGeometry args={[0.85, 0.045, 8, 28, Math.PI]} />
          <meshBasicMaterial color={profile.auraSecondary} transparent opacity={0.82} toneMapped={false} />
        </mesh>
      </group>

      {/* Focused Energy Beam */}
      <mesh ref={beamRef} position={[0, 0.1, 1.45]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <cylinderGeometry args={[0.24, 0.32, 2.8, 16, 1, true]} />
        <meshBasicMaterial
          color={profile.auraPrimary}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Domain Expansion Sphere */}
      <mesh ref={domainRef} visible={false}>
        <icosahedronGeometry args={[1.15, 2]} />
        <meshBasicMaterial
          color={profile.auraPrimary}
          wireframe
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/* ==================== Pure 3D Luminous Hologram Portal Backdrop (Zero React 19 Portal Bugs) ==================== */

function HologramFrame3D({
  unit,
  isRainbow,
}: {
  unit: UnitRecord;
  isRainbow: boolean;
}) {
  const rar = RARITY_PALETTE_3D[unit.rarity] || RARITY_PALETTE_3D.Cosmic;
  const frameRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (frameRef.current) {
      frameRef.current.position.y = 1.42 + Math.sin(state.clock.elapsedTime * 1.4) * 0.04;
    }
  });

  return (
    <group ref={frameRef} position={[0, 1.42, -1.25]}>
      {/* Luminous 3D Hologram Arch Frame */}
      <mesh>
        <planeGeometry args={[1.95, 1.95]} />
        <meshBasicMaterial
          color={isRainbow ? '#67e8f9' : rar.primary}
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <boxGeometry args={[2.02, 0.032, 0.032]} />
        <meshStandardMaterial
          color={isRainbow ? '#67e8f9' : rar.primary}
          emissive={isRainbow ? '#22d3ee' : rar.primary}
          emissiveIntensity={2.0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.98, 0]}>
        <boxGeometry args={[2.02, 0.032, 0.032]} />
        <meshStandardMaterial
          color={rar.secondary}
          emissive={rar.secondary}
          emissiveIntensity={2.0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-1.0, 0, 0]}>
        <boxGeometry args={[0.025, 1.98, 0.025]} />
        <meshStandardMaterial
          color={rar.primary}
          emissive={rar.primary}
          emissiveIntensity={1.5}
          transparent
          opacity={0.75}
        />
      </mesh>
      <mesh position={[1.0, 0, 0]}>
        <boxGeometry args={[0.025, 1.98, 0.025]} />
        <meshStandardMaterial
          color={rar.secondary}
          emissive={rar.secondary}
          emissiveIntensity={1.5}
          transparent
          opacity={0.75}
        />
      </mesh>
    </group>
  );
}

/* ==================== Main Scene Wrapper ==================== */

function StageSceneContent({
  unit,
  starLevel,
  mutationId,
  isTransformed,
  isUltra,
  abilityTimeRef,
  resetCounter,
  summonBurstKey,
  customGlbBuffer,
  onGlbError,
  showBerserkerAura,
}: {
  unit: UnitRecord;
  starLevel: number;
  mutationId: string;
  isTransformed: boolean;
  isUltra: boolean;
  abilityTimeRef: React.MutableRefObject<number>;
  resetCounter: number;
  summonBurstKey: number;
  customGlbBuffer: ArrayBuffer | null;
  onGlbError: (msg: string) => void;
  showBerserkerAura: boolean;
}) {
  const profile = useMemo(() => resolveCharacterStyle3D(unit), [unit]);
  const el = ELEMENT_PALETTE_3D[unit.element] || ELEMENT_PALETTE_3D.Unknown;
  const rar = RARITY_PALETTE_3D[unit.rarity] || RARITY_PALETTE_3D.Cosmic;
  const isRainbow = starLevel >= 6;
  const isBerserker = profile.customModel === 'berserker' && !customGlbBuffer;
  const userInteractedRef = useRef(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <>
      <ambientLight intensity={isBerserker ? 0.42 : isUltra ? 0.78 : 0.9} />
      <directionalLight
        position={[3.5, 6.0, 4.2]}
        intensity={isBerserker ? 1.45 : 1.55}
        color={isBerserker ? '#ffe4e6' : '#ffffff'}
        castShadow={isUltra}
      />

      {!isBerserker && (
        <>
          <pointLight position={[-2.6, 2.8, 2.2]} intensity={2.0} color={el.primary} distance={10} />
          <pointLight position={[2.6, 1.8, -2.0]} intensity={1.8} color={rar.primary} distance={10} />
          {isRainbow && <pointLight position={[0, 3.2, 1.5]} intensity={1.6} color="#67e8f9" distance={8} />}
        </>
      )}

      {/* Render Custom External .glb OR Dedicated Berserker PBR Model OR Stylized Anime Avatar */}
      {customGlbBuffer ? (
        <>
          <CustomGlbModel3D
            buffer={customGlbBuffer}
            isUltra={isUltra}
            abilityTimeRef={abilityTimeRef}
            onError={onGlbError}
          />
          <MutationAndStarAura3D mutationId={mutationId} starLevel={starLevel} isUltra={isUltra} />
          <AbilityVfx3D profile={profile} abilityTimeRef={abilityTimeRef} />
          <SummoningPedestal3D unit={unit} isRainbow={isRainbow} isUltra={isUltra} />
        </>
      ) : isBerserker ? (
        <>
          <BerserkerArmor3D abilityTimeRef={abilityTimeRef} isRainbow={isRainbow && showBerserkerAura} isUltra={isUltra} />
          <BerserkerAtmosphere3D isUltra={isUltra} isRainbow={isRainbow && showBerserkerAura} />
          {/* Optional Mutation/Rainbow Aura toggleable so Berserker keeps his pure dark crimson artwork silhouette by default */}
          {showBerserkerAura && (mutationId !== 'none' || isRainbow) && (
            <group position={[0.38, 0.2, -0.35]} scale={[0.9, 0.9, 0.9]}>
              <MutationAndStarAura3D mutationId={mutationId} starLevel={starLevel} isUltra={isUltra} />
            </group>
          )}
        </>
      ) : (
        <>
          <Float speed={1.5} rotationIntensity={0.05} floatIntensity={0.12}>
            <AnimeAvatar3D
              profile={profile}
              isRainbow={isRainbow}
              isTransformed={isTransformed}
              abilityTimeRef={abilityTimeRef}
              isUltra={isUltra}
            />
            <MutationAndStarAura3D mutationId={mutationId} starLevel={starLevel} isUltra={isUltra} />
          </Float>

          <AbilityVfx3D profile={profile} abilityTimeRef={abilityTimeRef} />
          <HologramFrame3D unit={unit} isRainbow={isRainbow} />
          <SummoningPedestal3D unit={unit} isRainbow={isRainbow} isUltra={isUltra} />

          {/* Atmospheric Orbital Particles */}
          <Sparkles
            count={isUltra ? (isRainbow ? 64 : 42) : 16}
            scale={[4.4, 3.4, 4.4]}
            position={[0, 1.25, 0]}
            size={isUltra ? 3.2 : 2.4}
            speed={0.45}
            color={isRainbow ? '#67e8f9' : el.emissive}
          />
          {isUltra && (
            <Sparkles
              count={22}
              scale={[3.6, 2.8, 3.6]}
              position={[0, 1.15, 0]}
              size={2.6}
              speed={0.35}
              color={rar.primary}
            />
          )}
        </>
      )}

      <CameraRig
        resetCounter={resetCounter}
        userInteractedRef={userInteractedRef}
        summonBurstKey={summonBurstKey}
        controlsRef={controlsRef}
        isBerserker={isBerserker}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={isBerserker ? [-0.22, 1.12, 0] : [0, 1.0, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={2.8}
        maxDistance={8.5}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.04}
        onStart={() => {
          userInteractedRef.current = true;
        }}
      />
    </>
  );
}

/* ==================== Exported Component ==================== */

export function CharacterStage3D({
  unit,
  starLevel = 5,
  mutationId = 'none',
  mutationLabel,
  showRemoteImages = true,
  isTransformed = false,
  compact = false,
  summonBurstKey = 0,
  className = '',
}: CharacterStage3DProps) {
  const { lang, t } = useI18n();
  const { isUltra } = useGraphics();
  const [webglReady] = useState<boolean>(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [abilityFlash, setAbilityFlash] = useState(false);
  const [holoImgFailed, setHoloImgFailed] = useState(false);
  const [customGlbBuffer, setCustomGlbBuffer] = useState<ArrayBuffer | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [glbNotice, setGlbNotice] = useState<string | null>(null);
  const [showBerserkerAura, setShowBerserkerAura] = useState(false);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const abilityTimeRef = useRef(-1);
  const abilityTimerRef = useRef<number | null>(null);

  const profile = useMemo(() => resolveCharacterStyle3D(unit), [unit]);
  const isRainbow = starLevel >= 6;
  const isBerserker = profile.customModel === 'berserker' && !customGlbBuffer;
  const rar = RARITY_PALETTE_3D[unit.rarity] || RARITY_PALETTE_3D.Cosmic;

  // Load any previously saved custom offline .glb model for this character
  useEffect(() => {
    let active = true;
    setHoloImgFailed(false);
    setCustomGlbBuffer(null);
    setCustomGlbName(null);
    setGlbNotice(null);

    void loadCustomGlbModel(unit.id).then((stored) => {
      if (active && stored && stored.buffer) {
        setCustomGlbBuffer(stored.buffer);
        setCustomGlbName(stored.fileName);
      }
    });
    return () => {
      active = false;
    };
  }, [unit.id]);

  useEffect(() => {
    return () => {
      if (abilityTimerRef.current !== null) {
        window.clearTimeout(abilityTimerRef.current);
      }
    };
  }, []);

  const handleGlbFileSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      soundEngine.playWarning();
      setGlbNotice(t('Solo se admiten archivos .glb / .gltf', 'Only .glb / .gltf files are supported'));
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      setCustomGlbBuffer(buf);
      setCustomGlbName(file.name);
      setGlbNotice(null);
      soundEngine.playChime();
      await saveCustomGlbModel(unit.id, file.name, buf);
    } catch {
      soundEngine.playWarning();
      setGlbNotice(t('No se pudo leer el archivo .glb', 'Could not read .glb file'));
    }
  };

  const handleClearCustomGlb = async () => {
    soundEngine.playClick();
    setCustomGlbBuffer(null);
    setCustomGlbName(null);
    setGlbNotice(null);
    await deleteCustomGlbModel(unit.id);
  };

  const triggerAbilityPreview = () => {
    abilityTimeRef.current = 0;
    if (isBerserker) {
      soundEngine.playBerserkerCleave();
    } else {
      soundEngine.playAbilityImpact(profile.abilityStyle);
    }
    setAbilityFlash(true);
    if (abilityTimerRef.current !== null) {
      window.clearTimeout(abilityTimerRef.current);
    }
    abilityTimerRef.current = window.setTimeout(() => {
      setAbilityFlash(false);
      abilityTimerRef.current = null;
    }, 1650);
  };

  // Auto-play dramatic summon burst when summoned in Gacha 3D
  useEffect(() => {
    if (summonBurstKey > 0) {
      abilityTimeRef.current = 0;
      setAbilityFlash(true);
      const timer = window.setTimeout(() => setAbilityFlash(false), 1650);
      return () => window.clearTimeout(timer);
    }
  }, [summonBurstKey]);

  const showHoloImg = !isBerserker && !customGlbBuffer && showRemoteImages && Boolean(unit.imageUrl) && !holoImgFailed;

  const fallbackView = (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-5 text-center bg-gradient-to-b from-[#151232] to-[#080814]">
      {showRemoteImages && unit.imageUrl ? (
        <img
          src={unit.imageUrl}
          alt={unit.displayName}
          className="w-28 h-28 rounded-2xl object-cover border-2 shadow-2xl"
          style={{ borderColor: rar.primary }}
        />
      ) : null}
      <div>
        <div className="text-base font-black text-white">{unit.displayName}</div>
        <div className="text-xs text-slate-400">
          {unit.rarity} · {getElementLabel(unit.element, lang)}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border animate-stage-cinema ${
        isBerserker
          ? 'bg-gradient-to-b from-[#160307] via-[#090205] to-[#040103]'
          : 'bg-gradient-to-b from-[#13102d] via-[#0b0a1c] to-[#070712]'
      } ${isRainbow ? 'rarity-card-rainbow' : ''} ${
        compact ? 'h-[320px] sm:h-[360px]' : 'h-[380px] sm:h-[440px]'
      } ${className}`}
      style={{
        borderColor: isRainbow ? undefined : isBerserker ? 'rgba(239, 68, 68, 0.58)' : `${rar.primary}66`,
        boxShadow: isBerserker
          ? '0 20px 50px -16px rgba(220, 38, 38, 0.55), inset 0 1px 0 rgba(255, 80, 80, 0.14)'
          : `0 18px 46px -16px ${rar.primary}55, inset 0 1px 0 rgba(255,255,255,0.08)`,
      }}
    >
      {/* Hidden local .glb file picker (100% offline) */}
      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={(e) => {
          void handleGlbFileSelect(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Dynamic radial cosmic / crimson atmospheric backdrop */}
      <div
        className="absolute inset-0 z-0 pointer-events-none transition-opacity duration-300"
        style={{
          background: isBerserker
            ? abilityFlash
              ? 'radial-gradient(ellipse 80% 70% at 42% 52%, rgba(255, 26, 26, 0.55), rgba(153, 27, 27, 0.28) 45%, rgba(6, 2, 4, 0.96) 80%)'
              : 'radial-gradient(ellipse 80% 68% at 38% 54%, rgba(210, 20, 32, 0.44), rgba(115, 10, 20, 0.22) 48%, rgba(4, 1, 3, 0.96) 82%)'
            : abilityFlash
              ? `radial-gradient(circle at 50% 45%, ${profile.auraPrimary}55, transparent 68%)`
              : `radial-gradient(circle at 50% 42%, ${rar.primary}28, transparent 68%)`,
        }}
      />

      {/* Official High-Res Hologram Portrait Backdrop rendered cleanly BEHIND the transparent 3D WebGL Canvas */}
      {showHoloImg && (
        <div
          className="absolute inset-x-0 top-10 z-[1] flex justify-center pointer-events-none select-none"
          aria-hidden="true"
        >
          <div
            className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden border opacity-45"
            style={{
              borderColor: isRainbow ? '#67e8f9' : `${rar.primary}88`,
              boxShadow: `0 0 32px ${rar.primary}44`,
              maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.95) 65%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0.95) 65%, transparent 100%)',
            }}
          >
            <img
              src={unit.imageUrl}
              alt=""
              onError={() => setHoloImgFailed(true)}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.1) 0px, rgba(255,255,255,0.1) 1px, transparent 1px, transparent 4px)',
              }}
            />
          </div>
        </div>
      )}

      {/* Top Left Status Badges (Stars + Mutation + Archetype / Custom GLB) */}
      <div className="absolute top-3 left-3 right-44 z-20 flex flex-wrap items-center gap-1.5 pointer-events-none">
        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border backdrop-blur-md ${
            isRainbow
              ? 'rainbow-shimmer text-slate-950 border-white/50 shadow-lg'
              : 'bg-slate-950/80 text-amber-200 border-amber-400/40'
          }`}
        >
          {getStarLabelLocalized(starLevel, lang)}
        </span>

        {mutationId && mutationId !== 'none' && (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-fuchsia-950/85 text-fuchsia-200 border border-fuchsia-400/45 backdrop-blur-md">
            ✨ {mutationLabel || mutationId}
          </span>
        )}

        <span
          className={`hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border backdrop-blur-md ${
            isBerserker
              ? 'bg-red-950/80 text-red-200 border-red-500/45'
              : 'bg-slate-950/75 text-cyan-200 border-cyan-400/35'
          }`}
        >
          {customGlbName ? `📦 ${customGlbName}` : profile.archetypeTag}
        </span>

        {isTransformed && (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/25 text-amber-200 border border-amber-400/50 backdrop-blur-md">
            ⚡ {t('Transformado', 'Transformed')}
          </span>
        )}
      </div>

      {/* Top Right Action Cluster: Berserker Aura Toggle + Custom .glb Loader + Camera Reset */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        {isBerserker && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playToggle(!showBerserkerAura);
              setShowBerserkerAura((v) => !v);
            }}
            className={`btn-spatial-3d inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-[10px] font-bold backdrop-blur-md cursor-pointer ${
              showBerserkerAura
                ? 'bg-fuchsia-600/35 border-fuchsia-400/60 text-fuchsia-100'
                : 'bg-slate-950/80 border-white/15 text-slate-300 hover:text-white'
            }`}
            title={t('Mostrar u ocultar aura de Mutación/Rainbow sobre la Armadura Berserker', 'Toggle Mutation/Rainbow aura over Berserker Armor')}
          >
            <SparklesIcon className="w-3 h-3 text-amber-300" />
            <span className="hidden md:inline">{t('Aura', 'Aura')}</span>
          </button>
        )}
        {customGlbBuffer ? (
          <button
            type="button"
            onClick={() => void handleClearCustomGlb()}
            className="btn-spatial-3d inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 text-[10px] font-bold backdrop-blur-md cursor-pointer"
            title={t('Volver al modelo 3D integrado', 'Restore built-in 3D model')}
          >
            <Undo2 className="w-3 h-3" />
            <span className="hidden sm:inline">{t('Integrado', 'Built-in')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              glbInputRef.current?.click();
            }}
            className="btn-spatial-3d inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-300 hover:text-white text-[10px] font-bold backdrop-blur-md cursor-pointer"
            title={t('Cargar modelo .glb propio (100% offline)', 'Load custom .glb model (100% offline)')}
            aria-label={t('Cargar modelo .glb propio', 'Load custom .glb model')}
          >
            <Box className="w-3 h-3 text-cyan-300" />
            <span className="hidden md:inline">.glb</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setResetCounter((c) => c + 1);
          }}
          className="btn-spatial-3d p-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-slate-200 hover:text-white backdrop-blur-md cursor-pointer"
          title={t('Centrar cámara 3D', 'Reset 3D camera')}
          aria-label={t('Centrar cámara 3D', 'Reset 3D camera')}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Interactive Three.js / React Three Fiber Canvas */}
      <div className="relative z-[2] w-full h-full">
        <Stage3DErrorBoundary fallback={fallbackView}>
          {webglReady && !contextLost ? (
            <Canvas
              dpr={isUltra ? [1, 1.75] : [1, 1.15]}
              shadows={isUltra}
              camera={{
                position: isBerserker ? [-0.18, 1.38, 5.55] : [0.45, 1.48, 5.15],
                fov: 42,
                near: 0.1,
                far: 50,
              }}
              gl={{
                antialias: isUltra,
                alpha: true,
                powerPreference: isUltra ? 'high-performance' : 'low-power',
              }}
              onCreated={({ gl }) => {
                const canvasEl = gl.domElement;
                const onLost = (e: Event) => {
                  e.preventDefault();
                  setContextLost(true);
                };
                const onRestored = () => setContextLost(false);
                canvasEl.addEventListener('webglcontextlost', onLost, false);
                canvasEl.addEventListener('webglcontextrestored', onRestored, false);
              }}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            >
              <StageSceneContent
                unit={unit}
                starLevel={starLevel}
                mutationId={mutationId}
                isTransformed={isTransformed}
                isUltra={isUltra}
                abilityTimeRef={abilityTimeRef}
                resetCounter={resetCounter}
                summonBurstKey={summonBurstKey}
                customGlbBuffer={customGlbBuffer}
                onGlbError={(msg) => setGlbNotice(msg)}
                showBerserkerAura={showBerserkerAura}
              />
            </Canvas>
          ) : (
            fallbackView
          )}
        </Stage3DErrorBoundary>
      </div>

      {/* Bottom Interactive Overlay: Ability/Attack Preview + Discreet .glb Loader + Orbit Hint */}
      <div className="absolute bottom-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={triggerAbilityPreview}
            className={`btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer ${
              isBerserker
                ? 'bg-gradient-to-r from-red-700 via-rose-600 to-red-800 border border-red-400/60 shadow-lg shadow-red-950/80'
                : 'btn-anime-primary'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            {isBerserker
              ? t('Probar Ataque', 'Preview Attack')
              : t('Probar Animación de Habilidad', 'Preview Skill Animation')}
          </button>

          {!customGlbBuffer && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                glbInputRef.current?.click();
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-slate-300 hover:text-white text-[11px] font-bold backdrop-blur-md cursor-pointer"
              title={t('Importa tu propio archivo .glb para este personaje', 'Import your own .glb model for this character')}
            >
              <Box className="w-3.5 h-3.5 text-cyan-300" />
              {t('Cargar modelo .glb propio', 'Load custom .glb')}
            </button>
          )}
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/80 border border-white/10 text-[10px] font-semibold text-slate-300 backdrop-blur-md">
          {isUltra ? (
            <SparklesIcon className="w-3 h-3 text-fuchsia-300" />
          ) : (
            <Zap className="w-3 h-3 text-emerald-300" />
          )}
          {t('360° Arrastra · Zoom', '360° Drag · Zoom')}
        </div>
      </div>

      {/* GLB Error / Info Notice */}
      {glbNotice && (
        <div className="absolute top-12 inset-x-3 z-20 flex justify-center pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-rose-950/90 border border-rose-400/60 text-rose-200 text-[11px] font-bold shadow-lg">
            {glbNotice}
          </span>
        </div>
      )}

      {/* Transient Skill Name Banner when previewing ability / Berserker attack */}
      {abilityFlash && (
        <div className="absolute top-12 inset-x-0 z-20 flex justify-center pointer-events-none">
          <span
            className={`px-3.5 py-1 rounded-full text-xs font-black tracking-wide shadow-xl animate-unit-enter border ${
              isBerserker
                ? 'bg-red-950/95 border-red-400/70 text-red-100'
                : 'bg-slate-950/92 border-amber-400/60 text-amber-200'
            }`}
          >
            ⚡ {lang === 'es' ? profile.abilityTitleEs : profile.abilityTitleEn}
          </span>
        </div>
      )}
    </div>
  );
}
