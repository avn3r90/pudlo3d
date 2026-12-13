import React, { useEffect, useMemo, useRef, useState } from 'react';
import pkg from '../package.json';
import type {
  BedSize,
  BoxParams,
  MeshPartData,
  PartOffsetMap,
  ToleranceTestTarget,
  ViewMode,
  WorkerResponse,
} from './types/cad';
import { DEFAULT_BOX_PARAMS, validateBoxParams } from './utils/validation';
import { buildBinaryStlBlob, buildStlColorZipBlob, triggerFileDownload } from './utils/exportStl';
import { build3mfBlob } from './utils/export3mf';
import { vectorizeTextToPolygons } from './utils/textVectorize';
import { generateQrMatrix } from './utils/qrGenerator';
import {
  BUILTIN_CONTOUR_PRESETS,
  vectorizeImageToContour,
  type VectorizedContour,
} from './utils/contourVectorize';
import { Sidebar } from './components/Sidebar';
import type { SectionId } from './components/sections/types';
import { Viewport3D } from './components/Viewport3D';

function getExportGroupKey(partName: string): string {
  if (partName === 'Dno' || partName === 'Pasek' || partName === 'Wzór') return 'Korpus';
  if (partName === 'Wzór pokrywki') return 'Pokrywka';
  if (partName === 'Przegrody') return 'Wkładka wewnętrzna';
  return partName;
}

function applyPartOffsetsForExport(parts: MeshPartData[], offsets: PartOffsetMap): MeshPartData[] {
  return parts.map((part) => {
    const off = offsets[getExportGroupKey(part.name)] ?? offsets[part.name];
    if (!off || (off.x === 0 && off.y === 0)) return part;
    const shifted = new Float32Array(part.positions.length);
    for (let i = 0; i < part.positions.length; i += 3) {
      shifted[i] = part.positions[i] + off.x;
      shifted[i + 1] = part.positions[i + 1] + off.y;
      shifted[i + 2] = part.positions[i + 2];
    }
    return { ...part, positions: shifted };
  });
}

export const App: React.FC = () => {
  const [params, setParams] = useState<BoxParams>(DEFAULT_BOX_PARAMS);
  const [viewMode, setViewMode] = useState<ViewMode>('assembled');
  const [bedSize, setBedSize] = useState<BedSize>('256');
  const [parts, setParts] = useState<MeshPartData[]>([]);
  const [totalVolumeMm3, setTotalVolumeMm3] = useState(0);
  const [buildTimeMs, setBuildTimeMs] = useState(0);
  const [isBuilding, setIsBuilding] = useState(false);
  const [workerError, setWorkerError] = useState<string | undefined>(undefined);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  );
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>('dimensions');
  const [partOffsets, setPartOffsets] = useState<PartOffsetMap>({});
  const [projectName, setProjectName] = useState('');
  const projectNameRef = useRef('');
  projectNameRef.current = projectName;
  const partOffsetsRef = useRef<PartOffsetMap>(partOffsets);
  partOffsetsRef.current = partOffsets;
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('pudlo3d_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('pudlo3d_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const workerRef = useRef<Worker | null>(null);
  const previewReqIdRef = useRef(0);
  const exportReqIdRef = useRef(0);

  const validation = useMemo(() => validateBoxParams(params, bedSize), [params, bedSize]);

  const textVector = useMemo(() => {
    if (!params.textEngrave.enabled) return null;
    return vectorizeTextToPolygons(
      params.textEngrave.text,
      params.textEngrave.fontId,
      params.textEngrave.size
    );
  }, [
    params.textEngrave.enabled,
    params.textEngrave.text,
    params.textEngrave.fontId,
    params.textEngrave.size,
  ]);

  const qrMatrix = useMemo(() => {
    if (!params.qrCode.enabled) return null;
    return generateQrMatrix(params.qrCode.text);
  }, [params.qrCode.enabled, params.qrCode.text]);

  const [insertContour, setInsertContour] = useState<VectorizedContour | null>(null);
  useEffect(() => {
    if (!params.insertCutout.enabled) {
      setInsertContour(null);
      return;
    }
    let cancelled = false;
    const src =
      params.insertCutout.imageDataUrl || BUILTIN_CONTOUR_PRESETS[0].svgDataUrl;
    vectorizeImageToContour(src, params.insertCutout.threshold)
      .then((res) => {
        if (!cancelled) setInsertContour(res);
      })
      .catch(() => {
        if (!cancelled) setInsertContour(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    params.insertCutout.enabled,
    params.insertCutout.imageDataUrl,
    params.insertCutout.threshold,
  ]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const worker = new Worker(new URL('./worker/cad.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = async (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;

      if (
        msg.purpose === 'export-stl' ||
        msg.purpose === 'export-stl-zip' ||
        msg.purpose === 'export-3mf' ||
        msg.purpose === 'export-tolerance-stl'
      ) {
        if (msg.requestId !== exportReqIdRef.current || msg.error || msg.parts.length === 0) {
          return;
        }
        if (msg.purpose === 'export-tolerance-stl') {
          const blob = buildBinaryStlBlob(msg.parts);
          triggerFileDownload(blob, 'pudlo3d_test_luzu.stl');
          return;
        }
        const d = msg.dimensions;
        const defaultName = `pudlo3d_${d.outerWidth}x${d.outerDepth}x${d.outerHeight}`;
        const safeCustom = projectNameRef.current.trim().replace(/[\\/:*?"<>|]+/g, '_');
        const baseName = safeCustom || defaultName;
        const exportParts = applyPartOffsetsForExport(msg.parts, partOffsetsRef.current);
        if (msg.purpose === 'export-stl') {
          const blob = buildBinaryStlBlob(exportParts);
          triggerFileDownload(blob, `${baseName}.stl`);
        } else if (msg.purpose === 'export-stl-zip') {
          const blob = await buildStlColorZipBlob(exportParts);
          triggerFileDownload(blob, `${baseName}_kolory_stl.zip`);
        } else {
          const blob = await build3mfBlob(exportParts);
          triggerFileDownload(blob, `${baseName}.3mf`);
        }
        return;
      }

      if (msg.requestId !== previewReqIdRef.current) {
        return;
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
      setIsBuilding(false);
      return;
    }

    const worker = workerRef.current;
    if (!worker) return;

    setIsBuilding(true);
    const timer = window.setTimeout(() => {
      const nextId = ++previewReqIdRef.current;
      worker.postMessage({
        requestId: nextId,
        params,
        viewMode,
        purpose: 'preview',
        textVector,
        insertContour,
        qrMatrix,
      });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [params, viewMode, validation.valid, textVector, insertContour, qrMatrix]);

  const getExportBaseName = () => {
    const d = validation.dimensions;
    const defaultName = `pudlo3d_${d.outerWidth}x${d.outerDepth}x${d.outerHeight}`;
    const safeCustom = projectName.trim().replace(/[\\/:*?"<>|]+/g, '_');
    return safeCustom || defaultName;
  };

  const handleExportStl = () => {
    if (parts.length === 0) return;
    if (viewMode === 'print' || !hasSeparateParts) {
      const exportParts = applyPartOffsetsForExport(parts, partOffsets);
      const blob = buildBinaryStlBlob(exportParts);
      triggerFileDownload(blob, `${getExportBaseName()}.stl`);
      return;
    }
    const nextId = ++exportReqIdRef.current;
    workerRef.current?.postMessage({
      requestId: nextId,
      params,
      viewMode: 'print',
      purpose: 'export-stl',
      textVector,
      insertContour,
      qrMatrix,
    });
  };

  const handleExportStlZip = async () => {
    if (parts.length === 0) return;
    if (viewMode === 'print' || !hasSeparateParts) {
      const exportParts = applyPartOffsetsForExport(parts, partOffsets);
      const blob = await buildStlColorZipBlob(exportParts);
      triggerFileDownload(blob, `${getExportBaseName()}_kolory_stl.zip`);
      return;
    }
    const nextId = ++exportReqIdRef.current;
    workerRef.current?.postMessage({
      requestId: nextId,
      params,
      viewMode: 'print',
      purpose: 'export-stl-zip',
      textVector,
      insertContour,
      qrMatrix,
    });
  };

  const handleExport3mf = async () => {
    if (parts.length === 0) return;
    if (viewMode === 'print' || !hasSeparateParts) {
      const exportParts = applyPartOffsetsForExport(parts, partOffsets);
      const blob = await build3mfBlob(exportParts);
      triggerFileDownload(blob, `${getExportBaseName()}.3mf`);
      return;
    }
    const nextId = ++exportReqIdRef.current;
    workerRef.current?.postMessage({
      requestId: nextId,
      params,
      viewMode: 'print',
      purpose: 'export-3mf',
      textVector,
      insertContour,
      qrMatrix,
    });
  };

  const handleDownloadToleranceTest = (toleranceTarget: ToleranceTestTarget) => {
    const nextId = ++exportReqIdRef.current;
    workerRef.current?.postMessage({
      requestId: nextId,
      params,
      viewMode: 'print',
      purpose: 'export-tolerance-stl',
      toleranceTarget,
    });
  };

  const handleSaveJson = () => {
    const json = JSON.stringify(params, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    triggerFileDownload(blob, `${getExportBaseName()}.json`);
  };

  const canExport = validation.valid && !isBuilding && parts.length > 0 && !workerError;
  const exportBlockedReason = !canExport
    ? validation.errors[0] ??
      workerError ??
      'Popraw błędy walidacji lub poczekaj na zakończenie generowania modelu.'
    : null;
  const hasSeparateParts =
    params.lidType !== 'none' ||
    (params.skadis.enabled && params.skadis.mountMode === 'slide_in') ||
    (params.colors.dualShellEnabled && params.colors.dualShellSeparatePrint) ||
    params.drawerFrameEnabled ||
    params.insertCutout.enabled ||
    params.clips.enabled ||
    params.split5Parts;

  return (
    <div className={`app-layout ${isMobile ? 'mobile-mode' : ''}`}>
      {(!isMobile || !mobilePreviewOpen) && (
        <Sidebar
          version={pkg.version}
          params={params}
          bedSize={bedSize}
          validation={validation}
          canExport={canExport}
          isMobile={isMobile}
          activeSection={activeSection}
          onActiveSectionChange={setActiveSection}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenMobilePreview={() => setMobilePreviewOpen(true)}
          onChange={setParams}
          onExportStl={handleExportStl}
          onExportStlZip={handleExportStlZip}
          onExport3mf={handleExport3mf}
          onDownloadToleranceTest={handleDownloadToleranceTest}
          onSaveJson={handleSaveJson}
        />
      )}
      {(!isMobile || mobilePreviewOpen) && (
        <div className="viewport-wrap-mobile">
          {isMobile && (
            <button
              type="button"
              className="btn-primary mobile-back-btn"
              onClick={() => setMobilePreviewOpen(false)}
            >
              ← Wróć do kreatora
            </button>
          )}
          <Viewport3D
            parts={parts}
            dimensions={validation.dimensions}
            hasLid={hasSeparateParts}
            lidType={params.lidType}
            lidHandle={params.lidHandle}
            onMoveHandle={(offsetX, offsetY) =>
              setParams((prev) => ({
                ...prev,
                lidHandle: { ...prev.lidHandle, offsetX, offsetY },
              }))
            }
            viewMode={viewMode}
            theme={theme}
            onViewModeChange={setViewMode}
            partOffsets={partOffsets}
            onPartOffsetsChange={setPartOffsets}
            totalVolumeMm3={totalVolumeMm3}
            buildTimeMs={buildTimeMs}
            isBuilding={isBuilding}
            bedSize={bedSize}
            onBedSizeChange={setBedSize}
            isMobile={isMobile}
            projectName={projectName}
            onProjectNameChange={setProjectName}
            canExport={canExport}
            exportBlockedReason={exportBlockedReason}
            wallThickness={params.wallThickness}
            dividerThickness={params.dividersEnabled ? params.dividerThickness : undefined}
            patternRibWidth={params.patternType !== 'none' ? params.patternRibWidth : undefined}
            onExportStl={handleExportStl}
            onExportStlZip={handleExportStlZip}
            onExport3mf={handleExport3mf}
            error={workerError}
          />
        </div>
      )}
    </div>
  );
};

export default App;
