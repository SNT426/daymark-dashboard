"use client";
import {
  createRoot,
  events,
  extend,
  useFrame,
  useLoader,
  useThree,
} from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { assetPath } from "../lib/auth";

extend({ Mesh, MeshBasicMaterial, PlaneGeometry });

function Dial() {
  const face = useLoader(TextureLoader, assetPath("/images/daymark-dial.svg"));
  face.colorSpace = SRGBColorSpace;
  const ref = useRef<Mesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const timer = setInterval(invalidate, 1000 / 24);
    return () => clearInterval(timer);
  }, [invalidate]);
  useFrame(({ clock, pointer, gl }) => {
    if (!ref.current) return;
    ref.current.rotation.y =
      Math.sin(clock.elapsedTime * 0.4) * 0.08 + pointer.x * 0.06;
    ref.current.rotation.x = -pointer.y * 0.04;
    gl.domElement.dataset.painted = "true";
  });
  return (
    <mesh ref={ref}>
      <planeGeometry args={[3.6, 2.25]} />
      <meshBasicMaterial map={face} transparent toneMapped={false} />
    </mesh>
  );
}

export default function CoinScene({
  unavailable,
}: {
  unavailable: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = host.current!;
    const canvas = document.createElement("canvas");
    let active = true;
    let root: ReturnType<typeof createRoot> | undefined;
    const lost = () => {
      if (active) unavailable();
    };
    canvas.addEventListener("webglcontextlost", lost);
    async function start() {
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
      if (!context || context.isContextLost()) return lost();
      root = createRoot(canvas);
      await root.configure({
        gl: { context, alpha: true },
        camera: { position: [0, 0, 3.2], fov: 40 },
        frameloop: "demand",
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        size: { width: 320, height: 200, top: 0, left: 0 },
        events,
      });
      if (!active || context.isContextLost()) return lost();
      container.appendChild(canvas);
      root.render(<Dial />);
    }
    void start().catch(lost);
    return () => {
      active = false;
      canvas.removeEventListener("webglcontextlost", lost);
      root?.unmount();
      canvas.remove();
    };
  }, [unavailable]);
  return <div className="coin-scene" ref={host} />;
}
