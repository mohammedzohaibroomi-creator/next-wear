import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

function createNShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.15, -0.9);
  s.lineTo(-0.82, -0.9);
  s.lineTo(-0.82, 0.25);
  s.lineTo(-0.08, -0.9);
  s.lineTo(0.24, -0.9);
  s.lineTo(0.24, 0.9);
  s.lineTo(-0.09, 0.9);
  s.lineTo(-0.09, -0.25);
  s.lineTo(-0.83, 0.9);
  s.lineTo(-1.15, 0.9);
  s.closePath();
  return s;
}

function createWShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.9);
  s.lineTo(0.11, 0.9);
  s.lineTo(0.32, -0.22);
  s.lineTo(0.54, 0.58);
  s.lineTo(0.78, 0.58);
  s.lineTo(0.99, -0.22);
  s.lineTo(1.2, 0.9);
  s.lineTo(1.52, 0.9);
  s.lineTo(1.16, -0.9);
  s.lineTo(0.84, -0.9);
  s.lineTo(0.66, -0.14);
  s.lineTo(0.47, -0.9);
  s.lineTo(0.15, -0.9);
  s.closePath();
  return s;
}

function InterlockingNWMesh({ interactive = true }) {
  const groupRef = useRef(null);
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);

  const { nGeo, wGeo } = useMemo(() => {
    const extrudeSettings = {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.035,
      bevelThickness: 0.04,
    };
    const nGeometry = new THREE.ExtrudeGeometry(createNShape(), extrudeSettings);
    nGeometry.center();
    const wGeometry = new THREE.ExtrudeGeometry(createWShape(), extrudeSettings);
    wGeometry.center();
    return { nGeo: nGeometry, wGeo: wGeometry };
  }, []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    if (interactive) {
      const targetY = Math.sin(t * 0.45) * 0.35 + state.pointer.x * 0.55;
      const targetX = Math.cos(t * 0.35) * 0.1 - state.pointer.y * 0.3;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, delta * 3);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, delta * 3);
    } else {
      groupRef.current.rotation.y += delta * 0.45;
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.35;
      ring1Ref.current.rotation.x = Math.PI / 2.6 + Math.sin(t * 0.6) * 0.08;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.25;
      ring2Ref.current.rotation.y = Math.cos(t * 0.4) * 0.2;
    }
  });

  return (
    <Float speed={2.2} rotationIntensity={0.25} floatIntensity={0.55}>
      <group ref={groupRef} scale={1.08}>
        {/* N Letterform in Brushed Champagne Silver */}
        <mesh geometry={nGeo} position={[-0.46, 0.04, 0.06]} castShadow receiveShadow>
          <meshStandardMaterial
            color="#E8DFD3"
            metalness={0.92}
            roughness={0.18}
            envMapIntensity={1.6}
          />
        </mesh>

        {/* W Letterform Interlocked in Deep Metallic Burgundy */}
        <mesh geometry={wGeo} position={[0.48, -0.04, -0.06]} castShadow receiveShadow>
          <meshStandardMaterial
            color="#681629"
            metalness={0.85}
            roughness={0.22}
            emissive="#3b0815"
            emissiveIntensity={0.45}
            envMapIntensity={1.8}
          />
        </mesh>

        {/* Interlocking Obsidian Architectural Spine */}
        <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.09, 2.35, 0.36]} />
          <meshStandardMaterial color="#181818" metalness={0.95} roughness={0.15} />
        </mesh>

        {/* Orbiting Gyro Rings */}
        <mesh ref={ring1Ref} rotation={[Math.PI / 2.6, 0.25, 0]}>
          <torusGeometry args={[2.05, 0.018, 16, 120]} />
          <meshStandardMaterial color="#858585" metalness={0.95} roughness={0.15} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[Math.PI / 3.2, -0.4, 0]}>
          <torusGeometry args={[2.32, 0.012, 16, 120]} />
          <meshStandardMaterial
            color="#681629"
            emissive="#681629"
            emissiveIntensity={0.8}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    </Float>
  );
}

export function NWMonogramSVG({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 44" fill="none" className={className} aria-label="NEXTWEAR NW Monogram">
      <path
        d="M4 38V6H11.5L23.5 25V6H30.5V38H23L11 19V38H4Z"
        fill="#E8DFD3"
      />
      <path
        d="M27 6H34.2L38.5 25.5L43.2 11H48.8L53.5 25.5L57.8 6H64L56.8 38H50L46 24.5L42 38H35.2L27 6Z"
        fill="#681629"
        stroke="#E8DFD3"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export default function NWMonogram3D({
  className = 'w-full h-full',
  interactive = true,
  orbit = false,
}) {
  const [webglError, setWebglError] = useState(false);

  if (webglError) {
    return (
      <div className={`${className} flex items-center justify-center`}>
        <NWMonogramSVG className="w-40 h-28 drop-shadow-[0_0_32px_rgba(104,22,41,0.7)]" />
      </div>
    );
  }

  return (
    <div className={className} aria-label="Interactive 3D NEXTWEAR NW Monogram">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 5.4], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => setWebglError(true));
        }}
      >
        <ambientLight intensity={0.45} />
        <spotLight position={[5, 6, 6]} angle={0.45} penumbra={0.8} intensity={3.2} color="#E8DFD3" />
        <pointLight position={[-5, -3, 4]} intensity={4.5} color="#8a2139" />
        <pointLight position={[0, 4, -4]} intensity={2.2} color="#858585" />

        <Suspense fallback={null}>
          <Environment resolution={128}>
            <Lightformer
              form="rect"
              intensity={2.5}
              color="#E8DFD3"
              scale={[8, 2, 1]}
              position={[0, 4, 3]}
              rotation={[Math.PI / 3, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={3}
              color="#681629"
              scale={[6, 4, 1]}
              position={[-5, 0, 2]}
              rotation={[0, Math.PI / 2, 0]}
            />
            <Lightformer
              form="ring"
              intensity={1.8}
              color="#858585"
              scale={4}
              position={[5, -2, 2]}
              rotation={[0, -Math.PI / 2, 0]}
            />
          </Environment>
          <InterlockingNWMesh interactive={orbit ? false : interactive} />
          <Sparkles count={42} scale={6.5} size={1.6} speed={0.35} color="#E8DFD3" opacity={0.45} />
          {orbit && (
            <OrbitControls
              enableZoom={true}
              minDistance={3.2}
              maxDistance={7.5}
              enablePan={false}
            />
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
