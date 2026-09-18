import React from "react";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";

export interface ShaderGradientViewProps {
  type?: "plane" | "sphere" | "waterPlane";
  animate?: "on" | "off";
  uSpeed?: number;
  uStrength?: number;
  uDensity?: number;
  uFrequency?: number;
  uAmplitude?: number;
  color1?: string;
  color2?: string;
  color3?: string;
  grain?: "on" | "off";
  grainBlending?: number;
  brightness?: number;
  cAzimuthAngle?: number;
  cPolarAngle?: number;
  cDistance?: number;
  cameraZoom?: number;
  wireframe?: boolean;
  className?: string;
  style?: React.CSSProperties;
  pointerEvents?: "none" | "auto";
  canvasRef?: React.RefObject<HTMLCanvasElement>;
}

export function ShaderGradientView({
  type = "waterPlane",
  animate = "on",
  uSpeed = 0.05,
  uStrength = 2.4,
  uDensity = 1.3,
  uFrequency = 5.5,
  uAmplitude = 0,
  color1 = "#ff007f",
  color2 = "#7f00ff",
  color3 = "#00ffff",
  grain = "on",
  grainBlending = 0.5,
  brightness = 1.2,
  cAzimuthAngle = 180,
  cPolarAngle = 90,
  cDistance = 3.6,
  cameraZoom = 1,
  wireframe = false,
  className = "w-full h-full",
  style,
  pointerEvents = "none",
}: ShaderGradientViewProps) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      <ShaderGradientCanvas
        pointerEvents={pointerEvents}
        pixelDensity={1.5}
        fov={45}
        preserveDrawingBuffer={true}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents,
        }}
      >
        <ShaderGradient
          control="props"
          type={type}
          animate={animate}
          uSpeed={uSpeed}
          uStrength={uStrength}
          uDensity={uDensity}
          uFrequency={uFrequency}
          uAmplitude={uAmplitude}
          color1={color1}
          color2={color2}
          color3={color3}
          grain={grain}
          grainBlending={grainBlending}
          brightness={brightness}
          cAzimuthAngle={cAzimuthAngle}
          cPolarAngle={cPolarAngle}
          cDistance={cDistance}
          cameraZoom={cameraZoom}
          wireframe={wireframe}
          lightType="3d"
          envPreset="city"
        />
      </ShaderGradientCanvas>
    </div>
  );
}
