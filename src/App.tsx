import React, { useEffect, useMemo, useRef, useState } from 'react';
import pkg from '../package.json';
import type { BedSize, BoxParams, MeshPartData, WorkerResponse } from './types/cad';
import { DEFAULT_BOX_PARAMS, validateBoxParams } from './utils/validation';
import { buildBinaryStlBlob, triggerFileDownload } from './utils/exportStl';
import { build3mfBlob } from './utils/export3mf';
import { Sidebar } from './components/Sidebar';
import { Viewport3D } from './components/Viewport3D';

export const App: React.FC = () => {
  const [params, setParams] = useState<BoxParams>(DEFAULT_BOX_PARAMS);
  const [bedSize, setBedSize] = useState<BedSize>('256');
  const [parts, setParts] = useState<MeshPartData[]>([]);
  const [totalVolumeMm3, setTotalVolumeMm3] = useState(0);
  const [buildTimeMs, setBuildTimeMs] = useState(0);
  const [isBuilding, setIsBuilding] = useState(false);
  const [workerError, setWorkerError] = useState<string | undefined>(undefined);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  const validation = useMemo(() => validateBoxParams(params), [params]);

  useEffect(() => {
    const worker = new Worker(new URL('./worker/cad.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.requestId !== requestIdRef.current) {
        return; // Ignoruj nieaktualne wyniki
      }
      setIsBuilding(false);
      setBuildTimeMs(msg.buildTimeMs);
      if (msg.error) {
        setWorkerError(msg.error);
        setParts([]);
        setTotalVolumeMm3(0);
      } else {
        setWorkerError(undefined);
        setParts(msg.parts);
        setTotalVolumeMm3(msg.totalVolumeMm3);
      }
    };

    worker.onerror = (err) => {
      setIsBuilding(false);
      setWorkerError(`Błąd Web Workera: ${err.message}`);
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!validation.valid) {
      setParts([]);
      setTotalVolumeMm3(0);
      setIsBuilding(false);
      return;
    }

    const worker = workerRef.current;
    if (!worker) return;

    setIsBuilding(true);
    const timer = window.setTimeout(() => {
      const nextId = ++requestIdRef.current;
      worker.postMessage({ requestId: nextId, params });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [params, validation.valid]);

  const handleExportStl = () => {
    if (parts.length === 0) return;
    const blob = buildBinaryStlBlob(parts);
    const d = validation.dimensions;
    triggerFileDownload(blob, `pudlo3d_${d.outerWidth}x${d.outerDepth}x${d.outerHeight}.stl`);
  };

  const handleExport3mf = async () => {
    if (parts.length === 0) return;
    const blob = await build3mfBlob(parts);
    const d = validation.dimensions;
    triggerFileDownload(blob, `pudlo3d_${d.outerWidth}x${d.outerDepth}x${d.outerHeight}.3mf`);
  };

  const canExport = validation.valid && !isBuilding && parts.length > 0 && !workerError;

  return (
    <div className="app-layout">
      <Sidebar
        version={pkg.version}
        params={params}
        validation={validation}
        canExport={canExport}
        onChange={setParams}
        onExportStl={handleExportStl}
        onExport3mf={handleExport3mf}
      />
      <Viewport3D
        parts={parts}
        dimensions={validation.dimensions}
        totalVolumeMm3={totalVolumeMm3}
        buildTimeMs={buildTimeMs}
        isBuilding={isBuilding}
        bedSize={bedSize}
        onBedSizeChange={setBedSize}
        error={workerError}
      />
    </div>
  );
};

export default App;
