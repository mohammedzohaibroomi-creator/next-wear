import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, OrbitControls, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';

function UploadedGLBModel({ url }) {
  const groupRef = useRef(null);
  const gltf = useGLTF(url);

  useFrame((_state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.45;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={gltf.scene} scale={1.5} position={[0, -0.5, 0]} />
    </group>
  );
}

function ProceduralClothGarment({ imageUrl, accentHex = '#681629', category = 'Oversized T-shirts' }) {
  const groupRef = useRef(null);
  const torsoRef = useRef(null);
  const texture = useTexture(imageUrl || '/images/prod-oversized-tee.jpg');

  useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
  }, [texture]);

  const isBottoms = category === 'Jeans' || category === 'Trousers';
  const isAccessory =
    category === 'Accessories' ||
    category === 'Watches' ||
    category === 'Jewellery' ||
    category === 'Sunglasses' ||
    category === 'Shoes' ||
    category === 'Sneakers' ||
    category === 'Car Collection';
  const isHoodieOrJacket = category === 'Hoodies' || category === 'Jackets' || category === "Men's Clothing" || category === "Women's Clothing";

  // Sculpted 3D Garment Torso Geometry with natural chest/waist drape
  const { torsoGeo, basePositions } = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.76, 0.84, 2.05, 48, 28, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Flatten depth slightly like an anatomical draped shirt/hoodie torso
      const normY = (y + 1.025) / 2.05; // 0 bottom -> 1 neck
      const shoulderTaper = normY > 0.78 ? 1 - (normY - 0.78) * 1.45 : 1;
      const chestCurve = 0.56 + Math.sin(normY * Math.PI) * 0.14;
      const fold = Math.sin(Math.atan2(z, x) * 6) * 0.025 * (1 - normY * 0.5);
      pos.setXYZ(i, x * shoulderTaper + fold, y, z * chestCurve + fold);
    }
    geo.computeVertexNormals();
    return { torsoGeo: geo, basePositions: Float32Array.from(pos.array) };
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.42;
    }
    if (torsoRef.current) {
      const pos = torsoRef.current.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];
        const hemWeight = Math.max(0, 1 - (by + 1.025) / 1.4);
        const ripple = Math.sin(t * 2.2 + bx * 3.0 + by * 2.0) * 0.032 * hemWeight;
        pos.setZ(i, bz + ripple);
      }
      pos.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.22}>
        {isBottoms ? (
          /* 3D Sculpted Wide-Leg Trousers / Jeans */
          <group position={[0, -0.05, 0]}>
            <mesh position={[0, 0.92, 0]} castShadow>
              <cylinderGeometry args={[0.68, 0.72, 0.42, 36]} />
              <meshStandardMaterial map={texture} color="#d6d6d6" roughness={0.62} metalness={0.08} />
            </mesh>
            <mesh position={[-0.32, -0.15, 0]} rotation={[0, 0, -0.04]} castShadow>
              <cylinderGeometry args={[0.31, 0.37, 1.95, 32]} />
              <meshStandardMaterial map={texture} color="#d6d6d6" roughness={0.65} metalness={0.08} />
            </mesh>
            <mesh position={[0.32, -0.15, 0]} rotation={[0, 0, 0.04]} castShadow>
              <cylinderGeometry args={[0.31, 0.37, 1.95, 32]} />
              <meshStandardMaterial map={texture} color="#d6d6d6" roughness={0.65} metalness={0.08} />
            </mesh>
            <mesh position={[0, 1.08, 0]}>
              <torusGeometry args={[0.67, 0.03, 12, 48]} />
              <meshStandardMaterial color={accentHex} metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ) : isAccessory ? (
          /* 3D Sculpted Luxury Medallion / Display Plaque */
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.9, 2.25, 0.24]} />
              <meshStandardMaterial map={texture} roughness={0.32} metalness={0.22} />
            </mesh>
            <mesh position={[0, 0, -0.02]}>
              <boxGeometry args={[2.0, 2.35, 0.16]} />
              <meshStandardMaterial color="#e5e5e5" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        ) : (
          /* 3D Draped Upper-Body Cloth Garment (Tees / Shirts / Hoodies / Jackets) */
          <group position={[0, -0.1, 0]}>
            <mesh ref={torsoRef} geometry={torsoGeo} castShadow receiveShadow>
              <meshStandardMaterial
                map={texture}
                roughness={0.72}
                metalness={0.06}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Left Dropped Sleeve */}
            <mesh position={[-0.95, 0.44, 0]} rotation={[0, 0, 0.62]} castShadow>
              <cylinderGeometry args={[0.29, 0.25, isHoodieOrJacket ? 1.38 : 0.86, 28]} />
              <meshStandardMaterial map={texture} roughness={0.72} metalness={0.06} />
            </mesh>

            {/* Right Dropped Sleeve */}
            <mesh position={[0.95, 0.44, 0]} rotation={[0, 0, -0.62]} castShadow>
              <cylinderGeometry args={[0.29, 0.25, isHoodieOrJacket ? 1.38 : 0.86, 28]} />
              <meshStandardMaterial map={texture} roughness={0.72} metalness={0.06} />
            </mesh>

            {/* Ribbed Collar Ring */}
            <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.38, 0.055, 16, 48]} />
              <meshStandardMaterial color={accentHex} roughness={0.6} metalness={0.2} />
            </mesh>

            {/* Sculpted Hood for Hoodies / Jackets */}
            {isHoodieOrJacket && (
              <mesh position={[0, 1.18, -0.16]} rotation={[-0.28, 0, 0]}>
                <sphereGeometry args={[0.42, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                <meshStandardMaterial
                  color={accentHex}
                  roughness={0.75}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        )}
      </Float>

      {/* Architectural Rotating Studio Plinth Rings */}
      <mesh position={[0, -1.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.45, 1.54, 64]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -1.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.82, 1.85, 64]} />
        <meshStandardMaterial color="#737373" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export default function ProductShowcase3D({
  imageUrl,
  model3dUrl = null,
  garmentCategory = "Men's Clothing",
  accentHex = '#ffffff',
  className = 'w-full h-[460px]',
}) {
  return (
    <div className={className} aria-label="360-degree 3D Product Viewer">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.25, 4.9], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.85} />
        <spotLight position={[4, 5, 5]} intensity={2.8} color="#ffffff" />
        <pointLight position={[-4, -2, 3]} intensity={2.2} color="#d4d4d4" />
        <pointLight position={[0, 3, -4]} intensity={1.8} color="#a3a3a3" />
        <Suspense fallback={null}>
          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2.2} color="#ffffff" scale={[6, 2, 1]} position={[0, 4, 2]} />
            <Lightformer form="rect" intensity={1.8} color="#a3a3a3" scale={[4, 4, 1]} position={[-4, 0, 2]} />
          </Environment>
          {model3dUrl ? (
            <UploadedGLBModel url={model3dUrl} />
          ) : (
            <ProceduralClothGarment
              imageUrl={imageUrl}
              accentHex={accentHex}
              category={garmentCategory}
            />
          )}
          <OrbitControls
            enableZoom={true}
            minDistance={3.2}
            maxDistance={7.5}
            enablePan={false}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
