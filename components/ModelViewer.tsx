import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useCallback } from 'react';
import { Canvas, useThree, ThreeEvent, useLoader } from '@react-three/fiber';
import { OrbitControls, Html, ContactShadows, TransformControls, Environment, GizmoHelper, GizmoViewcube, Bvh, Grid, Sphere } from '@react-three/drei';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader';
import * as THREE from 'three';
import { Move, Rotate3D, Eye, EyeOff, Lock, Unlock, Layers, Minus, Maximize2, GripHorizontal, LocateFixed, MonitorPlay, Palette, ScanEye, Loader2 } from 'lucide-react';
import { ViewerRef, Point3D, Measurement, ToolMode, RenderedModel } from '../types';

interface ModelViewerProps {
  models: RenderedModel[];
  measurements: Measurement[];
  tempPoint: Point3D | null;
  activeTool: ToolMode;
  highlightedMeasurementId?: string | null;
  onPointClick: (point: Point3D, modelId?: string) => void;
  onModelUpdate?: (id: string, updates: Partial<RenderedModel>) => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: (err: Error) => void;
}

type MaterialMode = 'standard' | 'clay' | 'xray' | 'occlusion';
type TransformMode = 'translate' | 'rotate';

interface CameraHandler {
    setView: (pos: THREE.Vector3) => void;
    getPosition: () => THREE.Vector3;
}

// --- LIGHTING COMPONENT ---
// Headlight: A directional light that follows the camera to ensure the model is always lit from the viewer's perspective.
const Headlight = () => {
    const { camera } = useThree();
    const lightRef = useRef<THREE.DirectionalLight>(null);
    
    useLayoutEffect(() => {
        if (lightRef.current) {
            const light = lightRef.current;
            camera.add(light);
            // Position relative to camera: 
            // 0,0,0 is inside camera. +Z is 'behind' camera (since camera looks down -Z).
            // Placing at 5,5,10 puts it slightly top-right and behind the camera lens, shining forward.
            light.position.set(5, 5, 10); 
            return () => {
                camera.remove(light);
            };
        }
    }, [camera]);

    return <directionalLight ref={lightRef} intensity={0.8} castShadow={false} />;
};

// --- HELPER COMPONENTS ---

interface MeasurementLabelProps {
  start: Point3D;
  end: Point3D;
  distance: number;
  color: string;
  label?: string;
  isHighlighted?: boolean;
  scale?: number;
}

const MeasurementLabel: React.FC<MeasurementLabelProps> = React.memo(({ start, end, distance, color, label, isHighlighted, scale = 1 }) => {
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const midZ = (start.z + end.z) / 2;

  return (
    <Html position={[midX, midY, midZ]} center distanceFactor={35} zIndexRange={[100, 0]}>
      <div 
        className={`flex flex-col items-center transition-transform duration-200 ${isHighlighted ? 'z-50' : ''}`}
        style={{ transform: `scale(${scale * (isHighlighted ? 1.1 : 1)})` }}
      >
        <div className={`px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-md whitespace-nowrap pointer-events-none select-none border border-white/20 backdrop-blur-md flex items-center gap-1.5 transition-colors duration-200
             ${isHighlighted ? 'border-yellow-300 shadow-yellow-500/30' : ''}`}
             style={{ backgroundColor: isHighlighted ? '#eab308' : color }}>
          {label && (
            <span className="bg-black/20 px-1 rounded text-[9px] mr-0.5 font-mono">
              {label.replace('Dente ', '#')}
            </span>
          )}
          {distance.toFixed(1)} mm
        </div>
      </div>
    </Html>
  );
});

interface MeasurementConnectionProps {
  start: Point3D;
  end: Point3D;
  color: string;
  scale?: number;
}

const MeasurementConnection: React.FC<MeasurementConnectionProps> = React.memo(({ start, end, color, scale = 1 }) => {
  const { position, quaternion, height } = useMemo(() => {
      const startVec = new THREE.Vector3(start.x, start.y, start.z);
      const endVec = new THREE.Vector3(end.x, end.y, end.z);
      const direction = new THREE.Vector3().subVectors(endVec, startVec);
      const h = direction.length();
      const pos = new THREE.Vector3().addVectors(startVec, endVec).multiplyScalar(0.5);
      
      const quat = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      if (h > 0.0001) quat.setFromUnitVectors(up, direction.normalize());
      
      return { position: pos, quaternion: quat, height: h };
  }, [start, end]);

  const radius = 0.06 * scale;

  return (
    <mesh position={position} quaternion={quaternion}>
        <cylinderGeometry args={[radius, radius, height, 8]} />
        <meshBasicMaterial color={color} depthTest={false} toneMapped={false} />
    </mesh>
  );
});

const MeasurementsRenderer = React.memo(({ measurements, highlightedId, scale = 1 }: { measurements: Measurement[], highlightedId?: string | null, scale?: number }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const tempObject = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    let instanceIdx = 0;

    measurements.forEach((m) => {
      const isHighlighted = m.id === highlightedId;
      const colorHex = isHighlighted ? '#eab308' : (m.type === 'required' ? '#f43f5e' : '#10b981');
      const baseScale = isHighlighted ? 0.5 : 0.35;
      const finalScale = baseScale * scale;
      
      tempColor.set(colorHex);

      tempObject.position.set(m.start.x, m.start.y, m.start.z);
      tempObject.scale.set(finalScale, finalScale, finalScale); 
      tempObject.updateMatrix();
      meshRef.current!.setMatrixAt(instanceIdx, tempObject.matrix);
      meshRef.current!.setColorAt(instanceIdx, tempColor);
      instanceIdx++;

      tempObject.position.set(m.end.x, m.end.y, m.end.z);
      tempObject.scale.set(finalScale, finalScale, finalScale);
      tempObject.updateMatrix();
      meshRef.current!.setMatrixAt(instanceIdx, tempObject.matrix);
      meshRef.current!.setColorAt(instanceIdx, tempColor);
      instanceIdx++;
    });

    for (let i = instanceIdx; i < 1000; i++) {
        tempObject.scale.set(0, 0, 0);
        tempObject.updateMatrix();
        meshRef.current!.setMatrixAt(i, tempObject.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;

  }, [measurements, highlightedId, tempObject, tempColor, scale]);

  return (
    <>
      <instancedMesh ref={meshRef} args={[undefined, undefined, 1000]} frustumCulled={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial toneMapped={false} depthTest={false} />
      </instancedMesh>
      
      {measurements.map((m) => {
        const isHighlighted = m.id === highlightedId;
        return (
            <MeasurementConnection
                key={m.id}
                start={m.start}
                end={m.end}
                color={isHighlighted ? '#eab308' : (m.type === 'required' ? '#f43f5e' : '#10b981')}
                scale={scale}
            />
        )
      })}
      
      {measurements.map(m => (
        <MeasurementLabel 
           key={m.id} 
           start={m.start} 
           end={m.end} 
           distance={m.distance} 
           label={m.label}
           isHighlighted={m.id === highlightedId}
           color={m.type === 'required' ? '#f43f5e' : '#10b981'}
           scale={scale} 
        />
      ))}
    </>
  );
});

const SuspenseModel = ({ 
    url, 
    model, 
    isSelected, 
    activeTool, 
    onUpdate, 
    materialMode,
    heatmapColors,
    transformMode
}: { 
    url: string, 
    model: RenderedModel, 
    isSelected: boolean, 
    activeTool: ToolMode, 
    onUpdate?: (updates: Partial<RenderedModel>) => void,
    materialMode: MaterialMode,
    heatmapColors: Float32Array | null,
    transformMode: TransformMode
}) => {
    const geometry = useLoader(STLLoader, url);
    const meshRef = useRef<THREE.Mesh>(null);
    
    useLayoutEffect(() => {
        if(meshRef.current) {
            meshRef.current.position.set(...model.position);
            meshRef.current.rotation.set(...model.rotation);
            meshRef.current.scale.set(...model.scale);
        }
    }, [model.position, model.rotation, model.scale]);

    useLayoutEffect(() => {
        if (materialMode === 'occlusion' && heatmapColors && isSelected && meshRef.current) {
             const geo = meshRef.current.geometry;
             if (!geo.attributes.color) {
                 geo.setAttribute('color', new THREE.BufferAttribute(heatmapColors, 3));
             } else {
                 geo.attributes.color.array = heatmapColors;
             }
             geo.attributes.color.needsUpdate = true;
        }
    }, [materialMode, heatmapColors, isSelected]);

    const handleTransformChange = useCallback(() => {
        if(meshRef.current && onUpdate) {
            onUpdate({
                position: meshRef.current.position.toArray(),
                rotation: [meshRef.current.rotation.x, meshRef.current.rotation.y, meshRef.current.rotation.z],
                scale: meshRef.current.scale.toArray()
            });
        }
    }, [onUpdate]);

    const material = useMemo(() => {
        if (materialMode === 'occlusion' && isSelected && heatmapColors) {
             return <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.5} />;
        } else if (materialMode === 'clay') {
             return <meshPhysicalMaterial color="#f5f5f5" roughness={0.9} metalness={0.0} side={THREE.DoubleSide} flatShading={false} />;
        } else if (materialMode === 'xray') {
             return <meshPhysicalMaterial color="#88ccff" transparent opacity={0.5} roughness={0.1} metalness={0.5} transmission={0.2} side={THREE.DoubleSide} depthWrite={false} />;
        } else {
             return <meshPhysicalMaterial color={model.color} roughness={0.4} metalness={0.15} clearcoat={0.8} clearcoatRoughness={0.25} reflectivity={0.7} side={THREE.DoubleSide} transparent={model.opacity < 1} opacity={model.opacity} depthWrite={model.opacity > 0.5} />;
        }
    }, [materialMode, isSelected, heatmapColors, model.color, model.opacity]);

    return (
        <>
            <Bvh firstHitOnly>
                <mesh 
                    ref={meshRef}
                    geometry={geometry} 
                    visible={model.visible}
                    userData={{ modelId: model.id }}
                    castShadow={materialMode !== 'xray'}
                    receiveShadow={materialMode !== 'xray'}
                >
                    {material}
                </mesh>
            </Bvh>
            {activeTool === 'orientation' && isSelected && !model.locked && (
                <TransformControls 
                    object={meshRef} 
                    mode={transformMode} 
                    onChange={handleTransformChange}
                    onMouseUp={handleTransformChange}
                    space="local" 
                />
            )}
        </>
    );
};

const SingleModel: React.FC<any> = React.memo((props) => {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        const objectUrl = URL.createObjectURL(props.model.file);
        setUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [props.model.file]);
    if (!url) return null;
    return <SuspenseModel url={url} {...props} />;
});

// --- INNER SCENE CONTENT ---

const SceneContent = forwardRef<ViewerRef, any>((props, ref) => {
  const { models, measurements, tempPoint, activeTool, onPointClick, highlightedMeasurementId, selectedModelId, onModelUpdate, materialMode, setMaterialMode, transformMode, measurementScale, cameraHandler, heatmapColors, setHeatmapColors, setIsCalculatingOcclusion } = props;
  const { gl, scene, camera, controls } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  
  useLayoutEffect(() => {
      if (cameraHandler) {
          cameraHandler.current = {
              setView: (pos: THREE.Vector3) => {
                  camera.position.copy(pos);
                  if (controls) {
                      // @ts-ignore
                      controls.target.set(0, 0, 0);
                      // @ts-ignore
                      controls.update();
                  }
              },
              getPosition: () => camera.position.clone()
          };
      }
  }, [camera, controls, cameraHandler]);

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      } catch (e) {
        console.error("Screenshot failed", e);
        return null;
      }
    }
  }));

  const calculateOcclusion = useCallback(async () => {
      if (!selectedModelId || models.length < 2 || !groupRef.current) return;
      
      setIsCalculatingOcclusion(true);
      setMaterialMode('occlusion');
      await new Promise(r => setTimeout(r, 100));

      if (!groupRef.current) {
         setIsCalculatingOcclusion(false);
         return;
      }

      const meshes: THREE.Mesh[] = [];
      groupRef.current.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh);
      });
      
      const selectedIndex = models.findIndex((m: RenderedModel) => m.id === selectedModelId);
      if (selectedIndex === -1 || !meshes[selectedIndex]) {
          setIsCalculatingOcclusion(false);
          return;
      }

      const sourceMesh = meshes[selectedIndex];
      const targetMeshes = meshes.filter((_, i) => i !== selectedIndex);

      if (targetMeshes.length === 0) {
          setIsCalculatingOcclusion(false);
          return;
      }

      const originalVisibility = targetMeshes.map(m => m.visible);
      targetMeshes.forEach(m => { m.visible = true; m.updateMatrixWorld(); });

      const raycaster = new THREE.Raycaster();
      const posAttribute = sourceMesh.geometry.attributes.position;
      const count = posAttribute.count;
      const colors = new Float32Array(count * 3);
      const vertex = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const matrixWorld = sourceMesh.matrixWorld;

      if (!sourceMesh.geometry.attributes.normal) sourceMesh.geometry.computeVertexNormals();
      const normalAttribute = sourceMesh.geometry.attributes.normal;
      
      for (let i = 0; i < count; i++) {
          vertex.fromBufferAttribute(posAttribute, i).applyMatrix4(matrixWorld);
          normal.fromBufferAttribute(normalAttribute, i).transformDirection(matrixWorld).normalize();
          
          raycaster.set(vertex, normal);
          let intersects = raycaster.intersectObjects(targetMeshes, true);
          let dist = 999;
          
          if (intersects.length > 0) {
              dist = intersects[0].distance;
          } else {
               raycaster.set(vertex, normal.negate());
               intersects = raycaster.intersectObjects(targetMeshes, true);
               if (intersects.length > 0) dist = intersects[0].distance;
          }
          
          const color = new THREE.Color();
          if (dist < 0.5) color.setRGB(1, 0, 0);
          else if (dist < 2.0) {
              if (dist < 1.0) color.setRGB(1, (dist - 0.5) * 2, 0); 
              else color.setRGB(1 - (dist - 1.0), 1 - (dist - 1.0) * 0.5, (dist - 1.0));
          } else color.setRGB(0.9, 0.9, 1.0);

          colors[i * 3] = color.r;
          colors[i * 3 + 1] = color.g;
          colors[i * 3 + 2] = color.b;
      }

      targetMeshes.forEach((m, i) => { m.visible = originalVisibility[i]; });
      setHeatmapColors(colors);
      setIsCalculatingOcclusion(false);

  }, [models, selectedModelId, setMaterialMode, setIsCalculatingOcclusion, setHeatmapColors]);

  useEffect(() => {
      if (materialMode === 'occlusion' && !heatmapColors) {
          calculateOcclusion();
      }
  }, [materialMode]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    // Only used for hover states if needed, intentionally left empty for performance as not required for current features
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!activeTool || activeTool === 'orientation') return;
    if (e.nativeEvent.button === 0) {
      e.stopPropagation();
      // Use intersections to find the specific mesh and convert to its local space
      if (e.intersections.length > 0) {
         // Filter for the first valid mesh that has modelId
         const hit = e.intersections.find(i => i.object.userData.modelId);
         if (hit) {
            const localPoint = hit.object.worldToLocal(hit.point.clone());
            onPointClick(localPoint, hit.object.userData.modelId);
            return;
         }
      }
      
      // Fallback if no specific model hit (unlikely if clicking on model)
      if (groupRef.current) {
         onPointClick(groupRef.current.worldToLocal(e.point.clone()));
      }
    }
  };

  return (
    <>
      <ambientLight intensity={0.5} />
      <Headlight />
      <Environment preset="city" />
      <group ref={groupRef} onPointerMove={handlePointerMove} onPointerDown={handlePointerDown}>
          {models.map((model: RenderedModel) => (
              <SingleModel 
                  key={model.id}
                  model={model}
                  isSelected={selectedModelId === model.id}
                  activeTool={activeTool}
                  onUpdate={(u: any) => onModelUpdate?.(model.id, u)}
                  materialMode={materialMode}
                  heatmapColors={heatmapColors}
                  transformMode={transformMode}
              />
          ))}
      </group>
      <MeasurementsRenderer measurements={measurements} highlightedId={highlightedMeasurementId} scale={measurementScale} />
      {tempPoint && (
          <mesh position={[tempPoint.x, tempPoint.y, tempPoint.z]}>
            <sphereGeometry args={[0.3, 32, 32]} />
            <meshBasicMaterial color="#fbbf24" depthTest={false} transparent opacity={0.8} />
          </mesh>
      )}
      <Grid 
        position={[0, -50, 0]} 
        args={[200, 200]} 
        cellSize={10} 
        sectionSize={50} 
        fadeDistance={250} 
        sectionColor="#94a3b8" 
        cellColor="#cbd5e1" 
      />
      <ContactShadows 
        position={[0, -50.1, 0]} 
        opacity={0.4} 
        scale={200} 
        blur={2} 
        far={100} 
        resolution={512} 
      />
    </>
  );
});

// --- MAIN COMPONENT ---

const ViewModeSelector = ({ mode, setMode, scale, setScale }: { mode: MaterialMode, setMode: (m: MaterialMode) => void, scale: number, setScale: (s: number) => void }) => {
  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 bg-white/90 backdrop-blur shadow-lg border border-slate-200 p-2 rounded-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4">
       <div className="flex bg-slate-100 p-1 rounded-xl">
          {(['standard', 'clay', 'xray', 'occlusion'] as MaterialMode[]).map((m) => (
              <button 
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${mode === m ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                {m === 'standard' ? 'Padrão' : m === 'clay' ? 'Argila' : m === 'xray' ? 'Raio-X' : 'Oclusão'}
              </button>
          ))}
       </div>
       <div className="w-px h-6 bg-slate-200"></div>
       <div className="flex items-center gap-3 px-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Marcadores</span>
          <input 
             type="range" 
             min="0.2" 
             max="2.5" 
             step="0.1" 
             value={scale} 
             onChange={(e) => setScale(parseFloat(e.target.value))}
             className="w-24 h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-indigo-600"
          />
       </div>
    </div>
  );
};

const ModelViewer = forwardRef<ViewerRef, ModelViewerProps>((props, ref) => {
  const [materialMode, setMaterialMode] = useState<MaterialMode>('standard');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [measurementScale, setMeasurementScale] = useState(1);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [heatmapColors, setHeatmapColors] = useState<Float32Array | null>(null);
  const [isCalculatingOcclusion, setIsCalculatingOcclusion] = useState(false);
  
  // Layers State
  const [isLayersMinimized, setIsLayersMinimized] = useState(false);
  const [layersPosition, setLayersPosition] = useState<{x: number, y: number} | null>(null);
  const layersPanelRef = useRef<HTMLDivElement>(null);
  
  // Dragging
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const cameraHandler = useRef<CameraHandler>(null);
  const innerRef = useRef<ViewerRef>(null);

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => innerRef.current?.captureScreenshot() || null
  }));

  const handleFrontView = () => {
     cameraHandler.current?.setView(new THREE.Vector3(0, 0, 100));
  };
  
  const handleSetFront = () => {
     handleFrontView();
  };

  const handleDragStart = (e: React.MouseEvent) => {
    if (layersPanelRef.current) {
       const rect = layersPanelRef.current.getBoundingClientRect();
       setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
       setIsDragging(true);
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (isDragging) {
           setLayersPosition({ x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y });
        }
    };
    const handleMouseUp = () => setIsDragging(false);
    if (isDragging) {
       window.addEventListener('mousemove', handleMouseMove);
       window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
       window.removeEventListener('mousemove', handleMouseMove);
       window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  useEffect(() => {
    if (props.models.length > 0) {
      if (!selectedModelId || !props.models.find(m => m.id === selectedModelId)) {
        setSelectedModelId(props.models[0].id);
      }
    } else {
        setSelectedModelId(null);
    }
  }, [props.models, selectedModelId]);

  // Intercept model updates to handle side effects like clearing occlusion
  const handleModelUpdate = useCallback((id: string, updates: Partial<RenderedModel>) => {
      // 1. Pass update to parent
      props.onModelUpdate?.(id, updates);

      // 2. Invalidate occlusion if map exists or we are in occlusion mode
      // This forces the user to recalculate after moving, ensuring accuracy
      if (heatmapColors !== null || materialMode === 'occlusion') {
          setHeatmapColors(null);
          setMaterialMode('standard');
      }
  }, [props.onModelUpdate, heatmapColors, materialMode]);

  return (
    <div className="relative w-full h-full bg-slate-50">
        {/* Toolbar */}
        <div className="absolute top-24 right-6 z-10 flex flex-col gap-2">
            <div className="bg-white/90 backdrop-blur shadow-sm border border-slate-200 p-1.5 rounded-xl flex flex-col gap-1">
                <button onClick={() => setMaterialMode('standard')} className={`p-2 rounded-lg transition-colors ${materialMode === 'standard' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}><Eye className="w-5 h-5" /></button>
                <button onClick={() => setMaterialMode('occlusion')} className={`p-2 rounded-lg transition-colors ${materialMode === 'occlusion' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}><Layers className="w-5 h-5" /></button>
                <button onClick={() => setMaterialMode('xray')} className={`p-2 rounded-lg transition-colors ${materialMode === 'xray' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}><ScanEye className="w-5 h-5" /></button>
                <div className="h-px bg-slate-100 my-0.5 w-full"></div>
                <button onClick={handleFrontView} className="p-2 rounded-lg transition-colors text-slate-400 hover:bg-slate-50 hover:text-indigo-600"><MonitorPlay className="w-5 h-5" /></button>
                <button onClick={handleSetFront} className="p-2 rounded-lg transition-colors text-slate-400 hover:bg-slate-50 hover:text-emerald-600"><LocateFixed className="w-5 h-5" /></button>
            </div>
            {props.activeTool === 'orientation' && (
                <div className="bg-white/90 backdrop-blur shadow-sm border border-slate-200 p-1.5 rounded-xl flex flex-col gap-1">
                     <button onClick={() => setTransformMode('translate')} className={`p-2 rounded-lg transition-colors ${transformMode === 'translate' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}><Move className="w-5 h-5" /></button>
                     <button onClick={() => setTransformMode('rotate')} className={`p-2 rounded-lg transition-colors ${transformMode === 'rotate' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}><Rotate3D className="w-5 h-5" /></button>
                </div>
            )}
        </div>

        <ViewModeSelector mode={materialMode} setMode={setMaterialMode} scale={measurementScale} setScale={setMeasurementScale} />

        {/* Layers Panel */}
        <div 
             ref={layersPanelRef}
             className={`absolute z-20 w-64 bg-white/90 backdrop-blur shadow-xl border border-slate-200 rounded-2xl overflow-hidden transition-all duration-200 ${!layersPosition ? 'bottom-6 right-6' : ''}`}
             style={layersPosition ? { left: layersPosition.x, top: layersPosition.y } : {}}
        >
             <div onMouseDown={handleDragStart} className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 cursor-move select-none">
                <div className="flex items-center gap-2">
                    <GripHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Camadas</span>
                    <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-1.5 rounded-md">{props.models.length}</span>
                </div>
                <button onMouseDown={(e) => e.stopPropagation()} onClick={() => setIsLayersMinimized(!isLayersMinimized)} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
                    {isLayersMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
             </div>
             {!isLayersMinimized && (
                 <div className="max-h-[200px] overflow-y-auto custom-scrollbar p-2 space-y-1">
                    {props.models.map((model: RenderedModel) => (
                        <div key={model.id} onClick={() => setSelectedModelId(model.id)} className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-all border ${selectedModelId === model.id ? 'bg-indigo-50 border-indigo-100' : 'hover:bg-slate-50 border-transparent'}`}>
                             <div className="w-1.5 h-8 rounded-full" style={{ backgroundColor: model.color }}></div>
                             <div className="flex-1 min-w-0">
                                 <p className={`text-xs font-bold truncate ${selectedModelId === model.id ? 'text-indigo-900' : 'text-slate-700'}`}>{model.name}</p>
                             </div>
                             <button onClick={(e) => { e.stopPropagation(); props.onModelUpdate?.(model.id, { visible: !model.visible }); }} className={`p-1.5 rounded-lg transition-colors ${model.visible ? 'text-slate-400 hover:text-slate-700' : 'text-slate-300'}`}>
                                {model.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                             </button>
                             <button onClick={(e) => { e.stopPropagation(); props.onModelUpdate?.(model.id, { locked: !model.locked }); }} className={`p-1.5 rounded-lg transition-colors ${model.locked ? 'text-rose-400' : 'text-slate-300 hover:text-slate-500'}`}>
                                {model.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                             </button>
                        </div>
                    ))}
                 </div>
             )}
        </div>
        
        {isCalculatingOcclusion && (
            <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
                <div className="bg-slate-900/80 backdrop-blur-md text-white px-6 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-3 border border-white/10">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                    <div className="text-center">
                    <p className="font-bold text-sm">Calculando Mapa de Oclusão</p>
                    <p className="text-[10px] text-slate-400 mt-1">Analisando milhares de pontos de contato...</p>
                    </div>
                </div>
            </div>
        )}

        <Canvas shadows camera={{ position: [0, 80, 100], fov: 45 }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true }}>
            <SceneContent 
                ref={innerRef}
                {...props}
                selectedModelId={selectedModelId}
                materialMode={materialMode}
                setMaterialMode={setMaterialMode}
                transformMode={transformMode}
                measurementScale={measurementScale}
                cameraHandler={cameraHandler}
                heatmapColors={heatmapColors}
                setHeatmapColors={setHeatmapColors}
                setIsCalculatingOcclusion={setIsCalculatingOcclusion}
                onModelUpdate={handleModelUpdate}
            />
            <OrbitControls makeDefault enableDamping dampingFactor={0.05} />
            <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
                <GizmoViewcube color="white" strokeColor="#94a3b8" textColor="#0f172a" hoverColor="#6366f1" />
            </GizmoHelper>
        </Canvas>
    </div>
  );
});

export default ModelViewer;