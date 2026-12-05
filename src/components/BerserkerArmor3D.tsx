import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface BerserkerArmor3DProps {
  abilityTimeRef: React.MutableRefObject<number>;
  isRainbow: boolean;
  isUltra: boolean;
}

/** Creates a procedural crimson-steel equirectangular reflection texture 100% offline so PBR metalness shines on every armor plate */
function createCrimsonSteelEnvTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base dark obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3a1420');
  bg.addColorStop(0.45, '#190b14');
  bg.addColorStop(1, '#09050a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Bright metallic crimson & cool-silver softbox strips to catch specular edges on obsidian armor & silver blade
  const spots: [number, number, number, string][] = [
    [w * 0.22, h * 0.35, 62, 'rgba(255, 70, 95, 0.95)'],
    [w * 0.78, h * 0.32, 58, 'rgba(244, 63, 94, 0.85)'],
    [w * 0.48, h * 0.18, 52, 'rgba(226, 232, 240, 0.92)'],
    [w * 0.12, h * 0.65, 48, 'rgba(220, 38, 38, 0.75)'],
    [w * 0.88, h * 0.62, 48, 'rgba(254, 205, 211, 0.7)'],
  ];
  for (const [cx, cy, r, col] of spots) {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a soft smoky crimson mist radial texture 100% offline in memory */
function createCrimsonMistTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.04, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, 'rgba(220, 20, 36, 0.72)');
  g.addColorStop(0.35, 'rgba(175, 14, 28, 0.45)');
  g.addColorStop(0.7, 'rgba(95, 6, 16, 0.16)');
  g.addColorStop(1, 'rgba(8, 2, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle smoky cloud mottling
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = size * (0.14 + (i % 4) * 0.06);
    const cx = size * 0.5 + Math.cos(a) * dist;
    const cy = size * 0.5 + Math.sin(a) * dist;
    const r = size * (0.16 + (i % 3) * 0.05);
    const puff = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    puff.addColorStop(0, 'rgba(235, 32, 48, 0.24)');
    puff.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subdivided tattered cloth ribbon geometry that extends outward from x=0 toward -X
 * with jagged torn shreds along the far edge and bottom edge (matching the reference artwork).
 */
function buildTatteredCapeGeometry(
  lengthX: number,
  heightY: number,
  segX: number,
  segY: number,
  seed: number,
): { geometry: THREE.BufferGeometry; basePositions: Float32Array; uvU: Float32Array; uvV: Float32Array } {
  const cols = segX + 1;
  const rows = segY + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const basePositions = new Float32Array(vertCount * 3);
  const uvU = new Float32Array(vertCount);
  const uvV = new Float32Array(vertCount);
  const indices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / segY; // 0 = top shoulder edge, 1 = bottom hem
    // Jagged horizontal shred length near the trailing edge (like torn dark feathers/ribbons)
    const shredFactor =
      0.72 +
      0.28 * Math.abs(Math.sin(v * Math.PI * 4.5 + seed)) +
      0.16 * Math.sin(v * Math.PI * 9.0 + seed * 1.7);

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / segX; // 0 = attached to shoulders, 1 = trailing left tip
      const idx = iy * cols + ix;

      // Expand fan vertically as cloth blows left, plus jagged tattered hem
      const fanDrop = (v - 0.12) * heightY * (0.42 + u * 0.88);
      const bottomTear = v > 0.7 ? Math.sin(u * Math.PI * 6 + seed) * 0.14 * u : 0;
      const archLift = Math.sin(u * Math.PI * 0.85) * 0.24 * (1 - v);

      const x = -u * lengthX * (0.35 + 0.65 * shredFactor);
      const y = -fanDrop + archLift + bottomTear;
      const z = -0.14 - u * 0.34 - Math.sin(v * Math.PI) * 0.12 * u;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      basePositions[idx * 3] = x;
      basePositions[idx * 3 + 1] = y;
      basePositions[idx * 3 + 2] = z;

      uvU[idx] = u;
      uvV[idx] = v;
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, basePositions, uvU, uvV };
}

/** Animated tattered black cape blowing heavily to the left (-X) with vertex-level wind waves */
function TatteredWindCape3D({
  abilityTimeRef,
  isUltra,
}: {
  abilityTimeRef: React.MutableRefObject<number>;
  isUltra: boolean;
}) {
  const segX = isUltra ? 20 : 12;
  const segY = isUltra ? 10 : 7;

  const mainCape = useMemo(() => buildTatteredCapeGeometry(2.35, 1.48, segX, segY, 0.4), [segX, segY]);
  const upperShred = useMemo(() => buildTatteredCapeGeometry(2.55, 0.72, segX, 6, 2.1), [segX]);
  const lowerShred = useMemo(() => buildTatteredCapeGeometry(1.75, 1.38, segX, 6, 4.3), [segX]);
  const backDrape = useMemo(() => buildTatteredCapeGeometry(0.95, 1.75, 10, 8, 6.0), []);

  useEffect(() => {
    return () => {
      mainCape.geometry.dispose();
      upperShred.geometry.dispose();
      lowerShred.geometry.dispose();
      backDrape.geometry.dispose();
    };
  }, [mainCape, upperShred, lowerShred, backDrape]);

  const capeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#08060a',
        metalness: 0.2,
        roughness: 0.82,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const capeTrimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#140c12',
        metalness: 0.32,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      capeMat.dispose();
      capeTrimMat.dispose();
    };
  }, [capeMat, capeTrimMat]);

  const animateCloth = (
    layer: { geometry: THREE.BufferGeometry; basePositions: Float32Array; uvU: Float32Array; uvV: Float32Array },
    t: number,
    speedMult: number,
    ampMult: number,
    phaseOffset: number,
  ) => {
    const pos = layer.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = layer.basePositions;
    const uArr = layer.uvU;
    const vArr = layer.uvV;
    const count = uArr.length;

    for (let i = 0; i < count; i++) {
      const u = uArr[i];
      if (u < 0.01) continue; // Keep shoulder anchor pinned
      const v = vArr[i];
      const wave1 = Math.sin(u * 5.2 - t * 5.4 * speedMult + v * 2.1 + phaseOffset);
      const wave2 = Math.cos(u * 8.6 - t * 7.8 * speedMult + phaseOffset * 1.4) * 0.4;
      const influence = Math.pow(u, 1.25) * ampMult;

      arr[i * 3] = base[i * 3] + Math.sin(t * 3.1 + v * 3.0) * 0.04 * u;
      arr[i * 3 + 1] = base[i * 3 + 1] + (wave1 * 0.14 + wave2 * 0.07) * influence;
      arr[i * 3 + 2] = base[i * 3 + 2] + (wave1 * 0.24 + wave2 * 0.11) * influence;
    }
    pos.needsUpdate = true;
    layer.geometry.computeVertexNormals();
  };

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const atk = abilityTimeRef.current;
    const attacking = atk >= 0 && atk <= 1.35;
    const speedMult = attacking ? 1.85 : 1.0;
    const ampMult = attacking ? 1.55 : 1.0;

    animateCloth(mainCape, t, speedMult, ampMult, 0);
    animateCloth(upperShred, t, speedMult * 1.15, ampMult * 1.1, 1.3);
    animateCloth(lowerShred, t, speedMult * 0.9, ampMult * 0.95, 2.6);
    animateCloth(backDrape, t, speedMult * 0.8, ampMult * 0.7, 3.8);
  });

  return (
    <group position={[-0.08, 1.62, -0.14]}>
      {/* Main dramatic tattered cape sweeping left */}
      <mesh geometry={mainCape.geometry} material={capeMat} castShadow={isUltra} />
      {/* Upper windswept tattered crest */}
      <mesh
        geometry={upperShred.geometry}
        material={capeTrimMat}
        position={[0.04, 0.14, 0.05]}
        rotation={[0.06, -0.08, -0.08]}
      />
      {/* Lower shredded tails framing the Dragonslayer */}
      <mesh
        geometry={lowerShred.geometry}
        material={capeMat}
        position={[0.08, -0.22, -0.06]}
        rotation={[-0.04, 0.12, 0.26]}
      />
      {/* Rear cloak billowing behind the left armored shoulder & legs */}
      <mesh
        geometry={backDrape.geometry}
        material={capeTrimMat}
        position={[0.38, -0.05, -0.1]}
        rotation={[0.08, -2.55, 0.22]}
      />
    </group>
  );
}

/** Colossal Dragonslayer Greatsword: dark forged steel core (#18181f) + sharp beveled metallic silver edges (#9ca3af) */
function Dragonslayer3D({ isUltra }: { isUltra: boolean }) {
  const { coreGeo, edgeGeo } = useMemo(() => {
    // Blade extends along -Y from guard (y = 0) down to tip (y = -2.38)
    const coreShape = new THREE.Shape();
    coreShape.moveTo(-0.145, 0);
    coreShape.lineTo(0.145, 0);
    coreShape.lineTo(0.125, -1.96);
    coreShape.lineTo(0, -2.24);
    coreShape.lineTo(-0.125, -1.96);
    coreShape.closePath();

    const edgeShape = new THREE.Shape();
    edgeShape.moveTo(-0.215, 0.01);
    edgeShape.lineTo(0.215, 0.01);
    edgeShape.lineTo(0.188, -1.98);
    edgeShape.lineTo(0, -2.42);
    edgeShape.lineTo(-0.188, -1.98);
    edgeShape.closePath();

    const core = new THREE.ExtrudeGeometry(coreShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    core.translate(0, 0, -0.0275);

    const edge = new THREE.ExtrudeGeometry(edgeShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.022,
      bevelSegments: 1,
    });
    edge.translate(0, 0, -0.009);

    return { coreGeo: core, edgeGeo: edge };
  }, []);

  useEffect(() => {
    return () => {
      coreGeo.dispose();
      edgeGeo.dispose();
    };
  }, [coreGeo, edgeGeo]);

  return (
    <group>
      {/* Bandaged heavy grip held in hand (centered around y = 0..+0.44) */}
      <mesh position={[0, 0.22, 0]} castShadow={isUltra}>
        <cylinderGeometry args={[0.042, 0.046, 0.56, 10]} />
        <meshStandardMaterial color="#302b2a" roughness={0.9} metalness={0.12} />
      </mesh>
      {/* Spiral bandage rings on handle */}
      {[0.02, 0.1, 0.18, 0.26, 0.34, 0.42].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]} rotation={[0.18, 0, 0.15]}>
          <torusGeometry args={[0.046, 0.01, 6, 12]} />
          <meshStandardMaterial color="#4b4543" roughness={0.88} />
        </mesh>
      ))}
      {/* Tattered hanging cloth strip near grip (seen in artwork) */}
      <mesh position={[-0.07, -0.08, 0.04]} rotation={[0.1, 0.2, 0.15]}>
        <boxGeometry args={[0.075, 0.34, 0.012]} />
        <meshStandardMaterial color="#3c3532" roughness={0.92} />
      </mesh>
      {/* Faceted heavy pommel */}
      <mesh position={[0, 0.54, 0]}>
        <octahedronGeometry args={[0.085, 0]} />
        <meshStandardMaterial color="#272730" metalness={0.88} roughness={0.28} />
      </mesh>

      {/* Square Heavy Iron Collar / Guard */}
      <mesh position={[0, -0.03, 0]} castShadow={isUltra}>
        <boxGeometry args={[0.46, 0.12, 0.12]} />
        <meshStandardMaterial color="#1f1f28" metalness={0.88} roughness={0.28} />
      </mesh>
      {/* Iconic Chain Shackle Link on Guard */}
      <mesh position={[0, -0.1, 0.075]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.055, 0.014, 8, 16]} />
        <meshStandardMaterial color="#52525b" metalness={0.9} roughness={0.25} />
      </mesh>

      {/* Massive Silver Beveled Cutting Edges (#9ca3af / bright brushed steel catching rim highlights) */}
      <mesh geometry={edgeGeo} position={[0, -0.06, 0]} castShadow={isUltra}>
        <meshStandardMaterial
          color="#cbd5e1"
          metalness={0.88}
          roughness={0.18}
          emissive="#475569"
          emissiveIntensity={0.28}
        />
      </mesh>
      {/* Dark Forged Iron Slab Center Core (#18181f) */}
      <mesh geometry={coreGeo} position={[0, -0.06, 0]} castShadow={isUltra}>
        <meshStandardMaterial
          color="#1a1a24"
          metalness={0.82}
          roughness={0.34}
          emissive="#0f0a12"
          emissiveIntensity={0.22}
        />
      </mesh>
    </group>
  );
}

/** Sharp Beast of Darkness Berserker Helmet with pointed lupine ears, serrated jaw & neon crimson visor (#ff1a1a) */
function BeastHelmet3D({
  armorMat,
  trimMat,
  visorMat,
  visorGlowRef,
  eyeTrailRef,
  isUltra,
}: {
  armorMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  visorGlowRef: React.RefObject<THREE.MeshBasicMaterial | null>;
  eyeTrailRef: React.RefObject<THREE.Mesh | null>;
  isUltra: boolean;
}) {
  // Sharp V-shaped feral crimson visor slit matching the reference photo
  const visorShapeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.145, 0.068);
    s.lineTo(-0.02, 0.018);
    s.lineTo(0.02, 0.018);
    s.lineTo(0.145, 0.068);
    s.lineTo(0.11, -0.018);
    s.lineTo(0.0, -0.058);
    s.lineTo(-0.11, -0.018);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);

  useEffect(() => {
    return () => visorShapeGeo.dispose();
  }, [visorShapeGeo]);

  return (
    <group>
      {/* Main Angular Faceted Skull Dome */}
      <mesh position={[0, 0.04, -0.02]} material={armorMat} castShadow={isUltra}>
        <octahedronGeometry args={[0.215, 1]} />
      </mesh>

      {/* Brow Ridge & Snout Plate projecting forward like a wolf/hound skull */}
      <mesh position={[0, 0.09, 0.09]} rotation={[0.32, 0, 0]} material={trimMat} castShadow={isUltra}>
        <boxGeometry args={[0.24, 0.12, 0.22]} />
      </mesh>
      {/* Central Sharp Helmet Crest */}
      <mesh position={[0, 0.21, -0.03]} rotation={[-0.25, 0, 0]} material={trimMat}>
        <boxGeometry args={[0.045, 0.12, 0.34]} />
      </mesh>

      {/* Pointed Lupine Cheek Plates */}
      <mesh position={[-0.14, -0.01, 0.08]} rotation={[0.1, -0.45, -0.18]} material={armorMat}>
        <boxGeometry args={[0.1, 0.16, 0.22]} />
      </mesh>
      <mesh position={[0.14, -0.01, 0.08]} rotation={[0.1, 0.45, 0.18]} material={armorMat}>
        <boxGeometry args={[0.1, 0.16, 0.22]} />
      </mesh>

      {/* TWO TALL SHARP POINTED EARS / HORNS (Iconic Berserker Silhouette) */}
      <mesh position={[-0.145, 0.31, -0.02]} rotation={[-0.28, -0.12, 0.16]} material={trimMat} castShadow={isUltra}>
        <coneGeometry args={[0.055, 0.36, 4]} />
      </mesh>
      <mesh position={[0.145, 0.31, -0.02]} rotation={[-0.28, 0.12, -0.16]} material={trimMat} castShadow={isUltra}>
        <coneGeometry args={[0.055, 0.36, 4]} />
      </mesh>
      {/* Secondary Lower Ear Blades */}
      <mesh position={[-0.185, 0.15, -0.06]} rotation={[-0.4, -0.2, 0.42]} material={armorMat}>
        <coneGeometry args={[0.04, 0.2, 4]} />
      </mesh>
      <mesh position={[0.185, 0.15, -0.06]} rotation={[-0.4, 0.2, -0.42]} material={armorMat}>
        <coneGeometry args={[0.04, 0.2, 4]} />
      </mesh>

      {/* Serrated Metallic Beast Jaw + Fangs */}
      <mesh position={[0, -0.12, 0.1]} rotation={[0.15, 0, 0]} material={armorMat}>
        <coneGeometry args={[0.145, 0.2, 4]} />
      </mesh>
      {[-0.08, -0.04, 0, 0.04, 0.08].map((x, idx) => (
        <mesh key={idx} position={[x, -0.085, 0.185]} rotation={[Math.PI, 0, 0]} material={trimMat}>
          <coneGeometry args={[0.018, 0.055, 4]} />
        </mesh>
      ))}

      {/* FERAL NEON CRIMSON EYES VISOR (#ff1a1a, emissiveIntensity: 3.5) */}
      <mesh geometry={visorShapeGeo} position={[0, 0.015, 0.195]} material={visorMat} />

      {/* Additive Bloom Halo around Crimson Visor */}
      <mesh geometry={visorShapeGeo} position={[0, 0.015, 0.203]} scale={[1.38, 1.48, 1]}>
        <meshBasicMaterial
          ref={visorGlowRef}
          color="#ff1a1a"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Luminous Crimson Eye Trail Streak (intensifies on idle pulse & cleave motion) */}
      <mesh ref={eyeTrailRef} position={[0.18, 0.04, 0.14]} rotation={[0, 0.35, -0.12]}>
        <planeGeometry args={[0.42, 0.075]} />
        <meshBasicMaterial
          color="#ff1a1a"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Crimson Volumetric Fog Backdrop + Floating Ash/Embers + Obsidian Cracked Pedestal + Procedural PBR Environment */
export function BerserkerAtmosphere3D({ isUltra, isRainbow }: { isUltra: boolean; isRainbow: boolean }) {
  const { scene, gl } = useThree();
  const mistTex = useMemo(() => createCrimsonMistTexture(), []);
  const mist1Ref = useRef<THREE.Mesh>(null);
  const mist2Ref = useRef<THREE.Mesh>(null);
  const mist3Ref = useRef<THREE.Mesh>(null);
  const crackMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  // Install procedural offline crimson-steel environment map so PBR metalness reflects crisp highlights on every armor scale
  useEffect(() => {
    const prevEnv = scene.environment;
    const rawEnv = createCrimsonSteelEnvTexture();
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromEquirectangular(rawEnv);
    scene.environment = rt.texture;
    rawEnv.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = prevEnv;
      rt.dispose();
    };
  }, [scene, gl]);

  useEffect(() => {
    return () => mistTex.dispose();
  }, [mistTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (mist1Ref.current) {
      mist1Ref.current.position.x = -0.35 + Math.sin(t * 0.35) * 0.22;
      mist1Ref.current.rotation.z = Math.sin(t * 0.18) * 0.15;
    }
    if (mist2Ref.current) {
      mist2Ref.current.position.x = 0.45 + Math.cos(t * 0.28) * 0.25;
      mist2Ref.current.rotation.z = -t * 0.06;
    }
    if (mist3Ref.current) {
      mist3Ref.current.position.y = 0.8 + Math.sin(t * 0.42) * 0.12;
    }
    if (crackMatRef.current) {
      if (isRainbow) {
        tmpColor.setHSL((t * 0.24) % 1, 0.92, 0.55);
        crackMatRef.current.emissive.copy(tmpColor);
        crackMatRef.current.color.copy(tmpColor);
      } else {
        const pulse = 2.0 + Math.sin(t * 2.6) * 0.55;
        crackMatRef.current.emissive.set('#dc2626');
        crackMatRef.current.color.set('#ff1a1a');
        crackMatRef.current.emissiveIntensity = pulse;
      }
    }
  });

  return (
    <group>
      {/* Dedicated Crimson Fog */}
      <fog attach="fog" args={['#140307', 4.8, 12.5]} />

      {/* Dramatic Crimson & Steel Rim + Key Lights sculpting every obsidian armor plate edge */}
      <directionalLight position={[-3.2, 2.8, -1.5]} intensity={3.8} color="#ff3b4e" />
      <directionalLight position={[3.4, 2.4, 1.4]} intensity={2.8} color="#fda4af" />
      <directionalLight position={[-2.4, 2.6, 3.2]} intensity={2.6} color="#e2e8f0" />
      <pointLight position={[-2.2, 1.5, 1.8]} intensity={4.2} color="#ff2a3a" distance={10} />
      <pointLight position={[1.8, 2.3, 2.2]} intensity={3.0} color="#fecdd3" distance={9} />
      <pointLight position={[-0.8, 0.3, 2.2]} intensity={2.6} color="#94a3b8" distance={7} />

      {/* Layered Volumetric Crimson Smoke Clouds behind the Berserker (recreating illustration bg) */}
      <mesh ref={mist1Ref} position={[-0.35, 1.15, -1.95]}>
        <planeGeometry args={[5.8, 4.4]} />
        <meshBasicMaterial
          map={mistTex}
          transparent
          opacity={isUltra ? 0.78 : 0.62}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={mist2Ref} position={[0.45, 1.4, -2.25]}>
        <planeGeometry args={[5.4, 4.2]} />
        <meshBasicMaterial
          map={mistTex}
          transparent
          opacity={isUltra ? 0.55 : 0.4}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {isUltra && (
        <mesh ref={mist3Ref} position={[-0.85, 0.8, -1.55]}>
          <planeGeometry args={[3.9, 3.2]} />
          <meshBasicMaterial
            map={mistTex}
            transparent
            opacity={0.44}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {/* Dark Cracked Obsidian Rock & Iron Pedestal with Crimson Ember Ring */}
      <group position={[0, -0.06, 0]}>
        <mesh position={[0, -0.14, 0]} receiveShadow={isUltra}>
          <cylinderGeometry args={[1.45, 1.72, 0.26, 9]} />
          <meshStandardMaterial color="#0b090e" metalness={0.75} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.01, 0]} receiveShadow={isUltra}>
          <cylinderGeometry args={[1.22, 1.38, 0.07, 9]} />
          <meshStandardMaterial color="#120d14" metalness={0.82} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.052, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.26, 0.022, 8, 40]} />
          <meshStandardMaterial
            ref={crackMatRef}
            color="#ff1a1a"
            emissive="#dc2626"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Rising Crimson Embers & Dark Ash Particles */}
      <Sparkles
        count={isUltra ? 72 : 26}
        scale={[5.0, 3.8, 4.2]}
        position={[-0.2, 1.3, -0.3]}
        size={isUltra ? 3.2 : 2.3}
        speed={0.65}
        color="#ff3b3b"
      />
      {isUltra && (
        <Sparkles
          count={36}
          scale={[4.4, 3.4, 3.8]}
          position={[0.1, 1.2, 0.2]}
          size={2.1}
          speed={0.42}
          color="#fb923c"
        />
      )}
    </group>
  );
}

/** Complete Sculpted Guts Berserker Armor 3D Character + Heavy Dragonslayer Cleave VFX + Camera Shake */
export function BerserkerArmor3D({ abilityTimeRef, isRainbow, isUltra }: BerserkerArmor3DProps) {
  const { camera } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const upperBodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const visorGlowRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const eyeTrailRef = useRef<THREE.Mesh | null>(null);

  // Heavy Cleave Slash Trail & Impact Ring Refs
  const slashOuterRef = useRef<THREE.Mesh>(null);
  const slashInnerRef = useRef<THREE.Mesh>(null);
  const groundSlamRef = useRef<THREE.Mesh>(null);
  const lastShakeOffset = useRef(new THREE.Vector3());

  // Obsidian PBR Metallic Materials (metalness 0.85, roughness 0.25, #0b0b0f + crimson-tinted specular bevels)
  const armorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#141219',
        metalness: 0.85,
        roughness: 0.25,
        envMapIntensity: 1.55,
      }),
    [],
  );

  const trimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2d2029',
        metalness: 0.88,
        roughness: 0.22,
        envMapIntensity: 1.85,
      }),
    [],
  );

  const visorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ff1a1a',
        emissive: '#ff1a1a',
        emissiveIntensity: 3.5,
        toneMapped: false,
      }),
    [],
  );

  const starAccentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3a222b',
        metalness: 0.92,
        roughness: 0.18,
        emissive: '#5a101b',
        emissiveIntensity: 0.45,
      }),
    [],
  );

  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    return () => {
      armorMat.dispose();
      trimMat.dispose();
      visorMat.dispose();
      starAccentMat.dispose();
    };
  }, [armorMat, trimMat, visorMat, starAccentMat]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // Remove previous frame's camera shake offset before applying a new one
    if (lastShakeOffset.current.lengthSq() > 0) {
      camera.position.sub(lastShakeOffset.current);
      lastShakeOffset.current.set(0, 0, 0);
    }

    // Advance heavy attack animation timer (0..1.35s)
    if (abilityTimeRef.current >= 0) {
      abilityTimeRef.current += delta;
      if (abilityTimeRef.current > 1.35) {
        abilityTimeRef.current = -1;
      }
    }
    const atk = abilityTimeRef.current;
    const isAttacking = atk >= 0;

    // Heavy ominous breathing + crimson visor pulse
    const breath = Math.sin(t * 2.15);
    const visorPulse = 3.2 + Math.sin(t * 3.8) * 0.65 + (isAttacking ? 1.8 : 0);
    visorMat.emissiveIntensity = visorPulse;
    if (visorGlowRef.current) {
      visorGlowRef.current.opacity = 0.34 + Math.sin(t * 3.8) * 0.12 + (isAttacking ? 0.32 : 0);
    }
    if (eyeTrailRef.current) {
      const trailScale = isAttacking ? 1.85 : 0.85 + Math.sin(t * 2.8) * 0.25;
      eyeTrailRef.current.scale.set(trailScale, isAttacking ? 1.35 : 1, 1);
      (eyeTrailRef.current.material as THREE.MeshBasicMaterial).opacity = isAttacking
        ? 0.72
        : 0.24 + Math.sin(t * 3.8) * 0.1;
    }

    // Subtle iridescent rim on chest X-emblem when upgraded to Rainbow Stars
    if (isRainbow) {
      tmpColor.setHSL((t * 0.28) % 1, 0.9, 0.58);
      starAccentMat.emissive.copy(tmpColor);
      starAccentMat.emissiveIntensity = 1.35;
    } else {
      starAccentMat.emissive.set('#6b101d');
      starAccentMat.emissiveIntensity = 0.45 + Math.max(0, breath) * 0.2;
    }

    // Body, Head & Heavy Dragonslayer Cleave Choreography
    if (rootRef.current && upperBodyRef.current && headRef.current && rightArmRef.current && leftArmRef.current) {
      if (!isAttacking) {
        // EXACT GUARD POSE FROM REFERENCE ARTWORK:
        // Body angled 3/4 left, right arm lowered holding giant Dragonslayer diagonally down-left,
        // left arm tense with armored claw hand.
        rootRef.current.position.set(0.38, 0.03, 0);
        rootRef.current.rotation.set(0, -0.22 + Math.sin(t * 0.6) * 0.025, 0);

        upperBodyRef.current.rotation.set(0.05 + breath * 0.025, 0, 0);
        upperBodyRef.current.position.y = 1.05 + breath * 0.015;

        headRef.current.rotation.set(0.14 + breath * 0.03, -0.26 + Math.sin(t * 0.9) * 0.04, 0.04);

        // Right arm extends slightly left-down, sword pitched diagonally toward bottom-left floor
        rightArmRef.current.rotation.set(0.18, 0.12, -0.34 + breath * 0.02);
        // Left arm tense guard pose with armored claw
        leftArmRef.current.rotation.set(0.14, -0.08, 0.16 - breath * 0.02);
      } else if (atk < 0.28) {
        // PHASE 1: Heavy Wind-Up — raise Dragonslayer high overhead
        const p = atk / 0.28;
        const ease = 1 - Math.pow(1 - p, 2);
        rootRef.current.position.set(0.38, 0.03 + ease * 0.08, -ease * 0.12);
        rootRef.current.rotation.set(0, -0.22 + ease * 0.42, 0);
        upperBodyRef.current.rotation.set(-0.22 * ease, 0.28 * ease, 0);
        headRef.current.rotation.set(-0.08 * ease, -0.18, 0);
        rightArmRef.current.rotation.set(-2.35 * ease, 0.35 * ease, -0.25);
        leftArmRef.current.rotation.set(-0.65 * ease, 0.3 * ease, 0.35);
      } else if (atk < 0.56) {
        // PHASE 2: Brutal Downward Cleave Impact!
        const p = (atk - 0.28) / 0.28;
        const slamEase = Math.pow(p, 0.55);
        rootRef.current.position.set(0.38 - slamEase * 0.16, 0.11 - slamEase * 0.1, -0.12 + slamEase * 0.38);
        rootRef.current.rotation.set(0, 0.2 - slamEase * 0.72, 0);
        upperBodyRef.current.rotation.set(-0.22 + slamEase * 0.68, 0.28 - slamEase * 0.65, 0);
        headRef.current.rotation.set(0.28 * slamEase, -0.1, 0);
        rightArmRef.current.rotation.set(-2.35 + slamEase * 3.15, 0.35 - slamEase * 0.55, -0.25 - slamEase * 0.22);
        leftArmRef.current.rotation.set(-0.65 + slamEase * 1.15, 0, 0.38);

        // Camera Shake on Impact!
        const shakeStrength = (1 - p) * 0.095;
        lastShakeOffset.current.set(
          (Math.random() - 0.5) * shakeStrength * 2,
          (Math.random() - 0.5) * shakeStrength * 2,
          0,
        );
        camera.position.add(lastShakeOffset.current);
      } else {
        // PHASE 3: Heavy Return to Iconic Stance
        const p = Math.min(1, (atk - 0.56) / 0.79);
        const ease = 1 - Math.pow(1 - p, 3);
        rootRef.current.position.set(0.22 + ease * 0.16, 0.01 + ease * 0.02, 0.26 * (1 - ease));
        rootRef.current.rotation.set(0, -0.52 + ease * 0.3, 0);
        upperBodyRef.current.rotation.set(0.46 * (1 - ease) + 0.05 * ease, -0.37 * (1 - ease), 0);
        headRef.current.rotation.set(0.28 * (1 - ease) + 0.14 * ease, -0.1 - ease * 0.16, 0.04 * ease);
        rightArmRef.current.rotation.set(0.8 * (1 - ease) + 0.18 * ease, -0.2 * (1 - ease) + 0.12 * ease, -0.47 + ease * 0.13);
        leftArmRef.current.rotation.set(0.5 * (1 - ease) + 0.14 * ease, -0.08 * ease, 0.38 - ease * 0.22);
      }
    }

    // Red/Black Heavy Cleave Arc Trail & Ground Shockwave VFX
    const slashActive = atk >= 0.28 && atk <= 1.12;
    const sp = slashActive ? Math.min(1, (atk - 0.28) / 0.84) : 0;

    if (slashOuterRef.current && slashInnerRef.current) {
      slashOuterRef.current.visible = slashActive;
      slashInnerRef.current.visible = slashActive;
      if (slashActive) {
        const arcScale = 0.8 + Math.sin(Math.min(1, sp * 1.4) * Math.PI * 0.5) * 0.85;
        slashOuterRef.current.scale.set(arcScale, arcScale, arcScale);
        slashInnerRef.current.scale.set(arcScale * 0.94, arcScale * 0.94, arcScale * 0.94);
        const fade = Math.max(0, 1 - sp);
        (slashOuterRef.current.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;
        (slashInnerRef.current.material as THREE.MeshBasicMaterial).opacity = fade * 0.88;
      }
    }

    if (groundSlamRef.current) {
      const slamActive = atk >= 0.38 && atk <= 1.18;
      groundSlamRef.current.visible = slamActive;
      if (slamActive) {
        const gp = Math.min(1, (atk - 0.38) / 0.8);
        const gs = 0.4 + gp * 3.1;
        groundSlamRef.current.scale.set(gs, gs, gs);
        (groundSlamRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - gp) * 0.88);
      }
    }
  });

  return (
    <group>
      {/* MAIN BERSERKER CHARACTER RIG (Exact Reference Silhouette & Pose) */}
      <group ref={rootRef} position={[0.38, 0.03, 0]} rotation={[0, -0.22, 0]}>
        {/* ===== SEGMENTED ARMORED LEGS (Long Athletic Proportions) ===== */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.145, 0.96, side === -1 ? 0.04 : -0.02]}
            rotation={[side === -1 ? -0.04 : 0.05, side * -0.06, side * 0.03]}
          >
            {/* Layered Diagonal Thigh Armor Scales */}
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[0, -0.08 - i * 0.11, 0.01]}
                rotation={[0.08, 0, side * -0.14]}
                material={i % 2 === 0 ? armorMat : trimMat}
                castShadow={isUltra}
              >
                <cylinderGeometry args={[0.105 - i * 0.008, 0.095 - i * 0.008, 0.125, 6]} />
              </mesh>
            ))}

            {/* Sharp Pointed Knee Guard */}
            <mesh position={[0, -0.49, 0.095]} rotation={[0.18, 0, 0]} material={trimMat} castShadow={isUltra}>
              <coneGeometry args={[0.085, 0.2, 4]} />
            </mesh>

            {/* Faceted Armored Greaves (Shin Plates) */}
            <mesh position={[0, -0.71, 0]} material={armorMat} castShadow={isUltra}>
              <cylinderGeometry args={[0.084, 0.064, 0.42, 6]} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                position={[0, -0.6 - i * 0.11, 0.048]}
                rotation={[0.12, 0, 0]}
                material={trimMat}
              >
                <boxGeometry args={[0.08, 0.085, 0.05]} />
              </mesh>
            ))}

            {/* Armored Sabaton Boot */}
            <mesh position={[0, -0.92, 0.055]} material={armorMat} castShadow={isUltra}>
              <boxGeometry args={[0.12, 0.1, 0.24]} />
            </mesh>
            <mesh position={[0, -0.93, 0.19]} rotation={[Math.PI / 2, 0, 0]} material={trimMat}>
              <coneGeometry args={[0.058, 0.09, 4]} />
            </mesh>
          </group>
        ))}

        {/* ===== PELVIC V-PLATES ===== */}
        <mesh position={[0, 0.99, 0.03]} rotation={[0.12, 0, 0]} material={armorMat} castShadow={isUltra}>
          <coneGeometry args={[0.24, 0.28, 4]} />
        </mesh>
        <mesh position={[-0.18, 1.0, 0.04]} rotation={[0.1, 0, 0.38]} material={trimMat}>
          <boxGeometry args={[0.12, 0.24, 0.18]} />
        </mesh>
        <mesh position={[0.18, 1.0, 0.04]} rotation={[0.1, 0, -0.38]} material={trimMat}>
          <boxGeometry args={[0.12, 0.24, 0.18]} />
        </mesh>

        {/* ===== UPPER BODY (Segmented Rib-Plated Abdomen + Star-Faceted Chest + Spiked Pauldrons) ===== */}
        <group ref={upperBodyRef} position={[0, 1.05, 0]}>
          {/* 5 Layered Segmented Abdominal Scale Plates */}
          {[0, 1, 2, 3, 4].map((i) => {
            const y = 0.04 + i * 0.075;
            const w = 0.29 + i * 0.03;
            const d = 0.2 + i * 0.015;
            return (
              <mesh
                key={i}
                position={[0, y, 0.01]}
                rotation={[0.08, 0, 0]}
                material={i % 2 === 0 ? armorMat : trimMat}
                castShadow={isUltra}
              >
                <boxGeometry args={[w, 0.068, d]} />
              </mesh>
            );
          })}

          {/* Broad Angular Sculpted Chestplate */}
          <mesh position={[0, 0.46, 0.02]} material={armorMat} castShadow={isUltra}>
            <boxGeometry args={[0.48, 0.28, 0.28]} />
          </mesh>
          {/* Left & Right Angled Pectoral Plates converging to the iconic center X-Star crest */}
          <mesh position={[-0.12, 0.48, 0.15]} rotation={[0.12, 0.22, -0.25]} material={trimMat}>
            <boxGeometry args={[0.24, 0.18, 0.06]} />
          </mesh>
          <mesh position={[0.12, 0.48, 0.15]} rotation={[0.12, -0.22, 0.25]} material={trimMat}>
            <boxGeometry args={[0.24, 0.18, 0.06]} />
          </mesh>
          {/* Converging X-Star Sternum Crest */}
          <mesh position={[0, 0.45, 0.185]} rotation={[0, 0, Math.PI / 4]} material={starAccentMat}>
            <boxGeometry args={[0.14, 0.032, 0.035]} />
          </mesh>
          <mesh position={[0, 0.45, 0.185]} rotation={[0, 0, -Math.PI / 4]} material={starAccentMat}>
            <boxGeometry args={[0.14, 0.032, 0.035]} />
          </mesh>

          {/* High Jagged Collar & Shoulder Cloak Wrap */}
          <mesh position={[0, 0.62, -0.02]} material={trimMat}>
            <cylinderGeometry args={[0.19, 0.25, 0.12, 6]} />
          </mesh>

          {/* SHARP MULTI-TIERED SPIKED PAULDRONS (Left & Right) */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.34, 0.56, 0]}>
              {/* Top Sharp Winged Pauldron */}
              <mesh rotation={[0.12, 0, side * -0.42]} material={trimMat} castShadow={isUltra}>
                <boxGeometry args={[0.28, 0.14, 0.3]} />
              </mesh>
              {/* Outward Sharp Spike Tip */}
              <mesh
                position={[side * 0.16, 0.08, 0]}
                rotation={[0, 0, side * -1.05]}
                material={trimMat}
                castShadow={isUltra}
              >
                <coneGeometry args={[0.085, 0.24, 4]} />
              </mesh>
              {/* Secondary Layered Scale below Pauldron */}
              <mesh position={[side * 0.06, -0.1, 0]} rotation={[0.08, 0, side * -0.25]} material={armorMat}>
                <boxGeometry args={[0.22, 0.11, 0.24]} />
              </mesh>
            </group>
          ))}

          {/* ===== RIGHT ARM (Holding Colossal Dragonslayer Diagonally Toward Floor-Left) ===== */}
          <group ref={rightArmRef} position={[-0.36, 0.48, 0.02]}>
            {/* Segmented Bicep Laminar Plates (4 overlapping layers) */}
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[-0.02, -0.08 - i * 0.08, 0]}
                rotation={[0, 0, 0.18]}
                material={i % 2 === 0 ? armorMat : trimMat}
                castShadow={isUltra}
              >
                <cylinderGeometry args={[0.088 - i * 0.005, 0.078 - i * 0.005, 0.09, 6]} />
              </mesh>
            ))}
            {/* Spiked Elbow Guard */}
            <mesh position={[-0.08, -0.37, -0.04]} rotation={[-0.3, 0, 0.8]} material={trimMat}>
              <coneGeometry args={[0.06, 0.14, 4]} />
            </mesh>
            {/* Armored Forearm & Gauntlet */}
            <mesh position={[-0.05, -0.54, 0.06]} rotation={[0.28, 0, 0.14]} material={armorMat} castShadow={isUltra}>
              <cylinderGeometry args={[0.074, 0.06, 0.34, 6]} />
            </mesh>
            <mesh position={[-0.08, -0.71, 0.11]} material={trimMat}>
              <boxGeometry args={[0.11, 0.13, 0.12]} />
            </mesh>

            {/* COLOSSAL DRAGONSLAYER HELD DIAGONALLY DOWN-LEFT SHOWING BROAD FACE + SILVER BEVELED EDGES */}
            <group position={[-0.12, -0.72, 0.14]} rotation={[0.08, 0.08, -1.16]}>
              <Dragonslayer3D isUltra={isUltra} />
            </group>
          </group>

          {/* ===== LEFT ARM (Tense Guard Pose + Articulated Armored Claw Hand) ===== */}
          <group ref={leftArmRef} position={[0.36, 0.48, 0.02]}>
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[0.02, -0.08 - i * 0.08, 0]}
                rotation={[0, 0, -0.18]}
                material={i % 2 === 0 ? armorMat : trimMat}
                castShadow={isUltra}
              >
                <cylinderGeometry args={[0.088 - i * 0.005, 0.078 - i * 0.005, 0.09, 6]} />
              </mesh>
            ))}
            {/* Spiked Elbow Guard */}
            <mesh position={[0.09, -0.37, -0.04]} rotation={[-0.3, 0, -0.8]} material={trimMat}>
              <coneGeometry args={[0.06, 0.14, 4]} />
            </mesh>
            {/* Armored Forearm */}
            <mesh position={[0.06, -0.54, 0.05]} rotation={[0.2, 0, -0.15]} material={armorMat} castShadow={isUltra}>
              <cylinderGeometry args={[0.074, 0.06, 0.34, 6]} />
            </mesh>
            {/* Armored Claw Hand (5 Articulated Sharp Metallic Fingers) */}
            <group position={[0.09, -0.72, 0.09]} rotation={[0.15, -0.2, -0.15]}>
              <mesh material={trimMat}>
                <boxGeometry args={[0.095, 0.11, 0.09]} />
              </mesh>
              {[-0.036, -0.012, 0.012, 0.036].map((x, idx) => (
                <mesh
                  key={idx}
                  position={[x, -0.095, 0.025]}
                  rotation={[0.38, 0, -x * 3.5]}
                  material={trimMat}
                >
                  <coneGeometry args={[0.013, 0.115, 4]} />
                </mesh>
              ))}
              {/* Thumb Claw */}
              <mesh position={[-0.055, -0.05, 0.045]} rotation={[0.5, 0, 0.6]} material={trimMat}>
                <coneGeometry args={[0.014, 0.09, 4]} />
              </mesh>
            </group>
          </group>

          {/* ===== BEAST OF DARKNESS BERSERKER HELMET ===== */}
          <group ref={headRef} position={[0, 0.78, 0.03]}>
            <BeastHelmet3D
              armorMat={armorMat}
              trimMat={trimMat}
              visorMat={visorMat}
              visorGlowRef={visorGlowRef}
              eyeTrailRef={eyeTrailRef}
              isUltra={isUltra}
            />
          </group>
        </group>

        {/* ===== TATTERED BLACK WIND-BLOWN CAPE (Vertex-Animated) ===== */}
        <TatteredWindCape3D abilityTimeRef={abilityTimeRef} isUltra={isUltra} />
      </group>

      {/* ===== HEAVY DRAGONSLAYER RED/BLACK CLEAVE SLASH TRAIL VFX ===== */}
      <group position={[0.05, 1.02, 0.42]}>
        {/* Outer Fiery Crimson Slash Arc */}
        <mesh ref={slashOuterRef} rotation={[0.32, 0.22, -0.78]} visible={false}>
          <torusGeometry args={[1.65, 0.12, 8, 42, Math.PI * 1.18]} />
          <meshBasicMaterial
            color="#ff1a1a"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {/* Inner Pitch-Black Abyssal Core of the Slash */}
        <mesh ref={slashInnerRef} rotation={[0.32, 0.22, -0.78]} visible={false}>
          <torusGeometry args={[1.55, 0.07, 8, 36, Math.PI * 1.12]} />
          <meshBasicMaterial color="#070205" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Ground Seismic Impact Shockwave Ring */}
      <mesh ref={groundSlamRef} position={[-0.45, 0.06, 0.35]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.92, 0.065, 10, 44]} />
        <meshBasicMaterial
          color="#ff1a1a"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
