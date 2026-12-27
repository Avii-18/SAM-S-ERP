import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import {
  ArrowLeft,
  Box,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Compass,
  Download,
  Edit3,
  Expand,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  Home,
  Layers,
  ListTodo,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Wrench,
  AlertTriangle,
  GitCompare,
  Info,
  MapPin,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { Project } from '../../types/erp';
import {
  BIMModelVersion,
  BIMViewScope,
  BuildingType,
  CameraPreset,
  FlatComponentStatusEntry,
  FlatDrawingRecord,
  FlatMEPEAComponent,
  MEPEAComponentStatus,
  MEPEALayerKey,
  ProjectBIMBundle,
} from '../../types/bim3d';
import {
  BIM_STATUS_COLORS,
  computeBudgetUtilizationPct,
  computeScheduleProgressPct,
  computeWeightedPhysicalProgress,
  deriveProjectHealth,
  getActiveConstructionPhase,
} from '../../utils/bimAnalytics';
import {
  buildFloorLayoutSpec,
  getFlatMergedComponents,
} from '../../utils/flatInteriorBuilder';
import {
  formatFileSizeKB,
  parseIFCStepText,
  readFileAsDataURL,
  readFileAsText,
} from '../../utils/ifcParser';
import { formatCrores } from '../../utils/formatters';
import { createProjectBIMBundle } from '../../data/bim3dData';
import { apiFetch } from '../../services/api';
import { CameraFocusTarget, CameraRig3D, StudioEnvironment, checkWebGLSupport } from './CameraRig3D';
import { BuildingModel3D, CanvasErrorBoundary } from './BuildingModel3D';
import { FloorInterior3D, FlatInterior3D } from './FloorFlatInterior3D';
import { FlatDrawingsAndBOQPanel } from './FlatDrawingsAndBOQPanel';
import { Software3DBIMViewport } from './Software3DBIMViewport';
import { ProjectComparisonView } from './ProjectComparisonView';
import { ProjectGanttBottomPanel } from './ProjectGanttBottomPanel';
import { SamsConstructionIntelligencePanel } from './SamsConstructionIntelligencePanel';
import { ProjectLocationMapWorkspace } from '../location/ProjectLocationMapWorkspace';
import { ProjectCard3DPreview } from './ProjectCard3DPreview';
import { ProjectFormModal } from './ProjectFormModal';
import { DrawingTo3DModal } from './DrawingTo3DModal';
import { ProjectTasksScheduler } from './ProjectTasksScheduler';
import { MEPFloorWiseViewer3D } from './MEPFloorWiseViewer3D';
import { usePrefersReducedMotion } from './useBimRuntime';

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Isometric' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'interior', label: 'Interior' },
  { id: 'walkthrough', label: 'Walkthrough' },
  { id: 'top', label: 'Top' },
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'ground', label: 'Ground' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'section', label: 'Section' },
  { id: 'floor', label: 'Floor View' },
];

const BUILDING_TYPES: BuildingType[] = [
  'Township',
  'Residential',
  'Commercial',
  'Office',
  'Villa',
  'Industrial',
  'Mixed-Use',
  'Infrastructure',
  'Institutional',
  'Custom',
];

interface Project3DIntelligenceWorkspaceProps {
  initialViewMode?: 'cards' | 'compare' | 'sitemap' | 'workspace';
}

export const Project3DIntelligenceWorkspace: React.FC<Project3DIntelligenceWorkspaceProps> = ({
  initialViewMode = 'cards',
}) => {
  const {
    projects,
    activeProjectId,
    setActiveProjectId,
    bimRegistry,
    dprs,
    equipmentLogs,
    mrs,
    ncrs,
    wirs,
    ptws,
    raBills,
    panrcmApprovals,
    erpDbData,
    updateElementProgress,
    togglePhaseApplicability,
    updatePhase15,
    updateProject3DConfig,
    uploadProjectBIMModel,
    switchProjectBIMModelVersion,
    mapBIMElementToTarget,
    approveProgressRecord,
    setRecommendationApproval,
    upsertFullProject,
    deleteCustomProject,
    createProjectTask,
    updateProjectTask,
    deleteProjectTask,
    uploadProjectDocs,
    deleteProjectDoc,
    createBimSnapshot,
    applyBackendSyncPayload,
  } = useERP();

  // Top-level screen mode: 'cards' | 'compare' | 'sitemap' | 'workspace'
  const [viewMode, setViewMode] = useState<'cards' | 'compare' | 'sitemap' | 'workspace'>(
    initialViewMode
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [healthFilter, setHealthFilter] = useState<string>('All');
  const [pmFilter, setPmFilter] = useState<string>('All');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [startDateFilter, setStartDateFilter] = useState<string>('');
  const [endDateFilter, setEndDateFilter] = useState<string>('');

  // Modals State
  const [showProjectFormModal, setShowProjectFormModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showDrawingTo3DModal, setShowDrawingTo3DModal] = useState(false);

  // 3D Workspace State
  const [workspaceCenterMode, setWorkspaceCenterMode] = useState<'bim' | 'tasks' | 'mep'>('bim');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [zoomDeltaRequest, setZoomDeltaRequest] = useState({ seq: 0, factor: 1 });
  const [selectedFloorIdByProject, setSelectedFloorIdByProject] = useState<Record<string, string>>({});
  const [selectedElementIdByProject, setSelectedElementIdByProject] = useState<Record<string, string>>({});
  const [focusedBuildingCode, setFocusedBuildingCode] = useState<string | null>(null);
  const [explodedGap, setExplodedGap] = useState<number>(0);
  const [isolateSelectedFloor, setIsolateSelectedFloor] = useState<boolean>(false);
  const [sectionCutRatio, setSectionCutRatio] = useState<number>(0.62);
  const [dayNight, setDayNight] = useState<'day' | 'night'>('day');
  const [measureMode, setMeasureMode] = useState<boolean>(false);
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number, number]>>([]);
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [leftTab, setLeftTab] = useState<'floors' | 'phases' | 'documents' | 'projects'>('floors');
  const [rightTab, setRightTab] = useState<'inspector' | 'flat' | 'ai' | 'dashboard'>('inspector');
  const [bottomCollapsed, setBottomCollapsed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedPhaseNo, setSelectedPhaseNo] = useState<number | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [webglLostWarning, setWebglLostWarning] = useState(false);
  const [webglSupport, setWebglSupport] = useState(() => checkWebGLSupport());
  const [renderEngine, setRenderEngine] = useState<'auto' | 'webgl' | 'compatibility'>('auto');
  const [canvasKey, setCanvasKey] = useState(0);

  // Floor-wise & Flat-wise Interior BIM State
  const [bimViewScope, setBimViewScope] = useState<BIMViewScope>('building');
  const [selectedFlatIdByFloor, setSelectedFlatIdByFloor] = useState<Record<string, string>>({});
  const [activeMEPEALayers, setActiveMEPEALayers] = useState<Record<MEPEALayerKey, boolean>>({
    A: true,
    M: true,
    E: true,
    P: true,
    E2: true,
  });
  const [interiorWallOpacity, setInteriorWallOpacity] = useState<number>(0.88);
  const [showInteriorCeiling, setShowInteriorCeiling] = useState<boolean>(false);
  const [showInteriorLabels, setShowInteriorLabels] = useState<boolean>(true);
  const [animateCeilingFans, setAnimateCeilingFans] = useState<boolean>(true);
  const [flatDrawings, setFlatDrawings] = useState<FlatDrawingRecord[]>([]);
  const [flatComponentStatuses, setFlatComponentStatuses] = useState<Record<string, FlatComponentStatusEntry>>({});
  const [selectedMEPEAComponent, setSelectedMEPEAComponent] = useState<FlatMEPEAComponent | null>(null);

  // Undo / Redo Snapshot Stacks for 3D BIM workspace edits
  const [undoStack, setUndoStack] = useState<ProjectBIMBundle[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectBIMBundle[]>([]);

  // Progress Edit Form State
  const [editProgressPct, setEditProgressPct] = useState<number>(0);
  const [editDelayDays, setEditDelayDays] = useState<number>(0);
  const [editCritical, setEditCritical] = useState<boolean>(false);
  const [editCriticalNote, setEditCriticalNote] = useState<string>('');
  const [editUpdatedBy, setEditUpdatedBy] = useState<string>('Anil Deshpande (Site Lead)');
  const [editEvidence, setEditEvidence] = useState<string>('Site Physical Inspection & WIR');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const workspaceContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docUploadInputRef = useRef<HTMLInputElement>(null);
  const canvasCleanupRef = useRef<(() => void) | null>(null);

  const isSoftwareGl = webglSupport.isSoftwareGl;
  const isLegacyGpu = webglSupport.isLegacyGpu;
  const isLowPowerMode = isSoftwareGl || isLegacyGpu;
  const prefersReducedMotion = usePrefersReducedMotion();
  const useCompatibilityViewport =
    renderEngine === 'compatibility' ||
    (renderEngine === 'auto' && (!webglSupport.supported || webglLostWarning));

  const canvasGlConfig = useMemo(
    () => ({
      antialias: !isLowPowerMode,
      powerPreference: (isLowPowerMode ? 'low-power' : 'default') as WebGLPowerPreference,
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    }),
    [isLowPowerMode]
  );

  const retryWebGL = useCallback(() => {
    const fresh = checkWebGLSupport(true);
    setWebglSupport(fresh);
    setWebglLostWarning(!fresh.supported);
    setRenderEngine(fresh.supported ? 'auto' : 'compatibility');
    setCanvasKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    if (viewMode !== 'workspace' || workspaceCenterMode !== 'bim' || useCompatibilityViewport) {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    }
    return () => {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    };
  }, [viewMode, workspaceCenterMode, useCompatibilityViewport]);

  // Resolve Active Project & Isolated BIM Bundle
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const activeBundle = useMemo(() => {
    if (!activeProject) return null;
    return bimRegistry[activeProject.id] || createProjectBIMBundle(activeProject);
  }, [activeProject, bimRegistry]);

  const activeFloors = activeBundle?.floors || [];
  const activeElements = activeBundle?.elements || [];
  const activePhases = activeBundle?.phases || [];
  const activeActivities = activeBundle?.activities || [];

  const selectedFloorId =
    (activeProject && selectedFloorIdByProject[activeProject.id]) ||
    activeFloors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.id ||
    activeFloors[1]?.id ||
    activeFloors[0]?.id ||
    null;

  const selectedFloor = useMemo(
    () => activeFloors.find((f) => f.id === selectedFloorId) || activeFloors[0] || null,
    [activeFloors, selectedFloorId]
  );

  const floorElements = useMemo(
    () => (selectedFloor ? activeElements.filter((e) => e.floorId === selectedFloor.id) : []),
    [activeElements, selectedFloor]
  );

  const selectedElementId = useMemo(() => {
    if (!activeProject) return null;
    const stored = selectedElementIdByProject[activeProject.id];
    if (stored && activeElements.some((e) => e.id === stored)) return stored;
    return floorElements[0]?.id || activeElements[0]?.id || null;
  }, [activeProject, selectedElementIdByProject, activeElements, floorElements]);

  const selectedElement = useMemo(
    () => activeElements.find((e) => e.id === selectedElementId) || floorElements[0] || null,
    [activeElements, selectedElementId, floorElements]
  );

  // Sync edit form values when selecting a different element
  const syncFormToElement = (elId: string, flId?: string) => {
    if (!activeProject) return;
    const el = activeElements.find((x) => x.id === elId);
    if (flId) {
      setSelectedFloorIdByProject((prev) => ({ ...prev, [activeProject.id]: flId }));
    }
    setSelectedElementIdByProject((prev) => ({ ...prev, [activeProject.id]: elId }));
    if (el) {
      setEditProgressPct(el.progressPct);
      setEditDelayDays(el.delayDays);
      setEditCritical(el.status === 'Critical');
      setEditCriticalNote(el.criticalIssueNote || '');
    }
  };

  const handleSelectFloor = (floorId: string) => {
    if (!activeProject) return;
    setSelectedFloorIdByProject((prev) => ({ ...prev, [activeProject.id]: floorId }));
    const firstEl = activeElements.find((e) => e.floorId === floorId);
    if (firstEl) {
      syncFormToElement(firstEl.id, floorId);
    }
    setSelectedMEPEAComponent(null);
  };

  // Load persisted flat-wise drawings & component statuses for the active project
  useEffect(() => {
    if (!activeProject?.id) return;
    setBimViewScope('building');
    setSelectedMEPEAComponent(null);
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/bim/flats/${encodeURIComponent(activeProject.id)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setFlatDrawings(Array.isArray(data?.drawings) ? data.drawings : []);
        setFlatComponentStatuses(data?.componentStatuses && typeof data.componentStatuses === 'object' ? data.componentStatuses : {});
      } catch {
        // Keep current state cleanly if offline/unauthenticated
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  // Deterministic Floor & Flat interior layout strictly inside existing building coordinates
  const activeFloorLayout = useMemo(() => {
    if (!activeBundle || !selectedFloor) return null;
    return buildFloorLayoutSpec(activeBundle.config, selectedFloor);
  }, [activeBundle, selectedFloor]);

  const activeFlat = useMemo(() => {
    if (!activeFloorLayout) return null;
    const savedId = selectedFlatIdByFloor[activeFloorLayout.floorId];
    return (
      activeFloorLayout.flats.find((fl) => fl.id === savedId) ||
      activeFloorLayout.flats[0] ||
      null
    );
  }, [activeFloorLayout, selectedFlatIdByFloor]);

  const activeFlatMergedComponents = useMemo(() => {
    if (!activeFlat || !selectedFloor) return [];
    return getFlatMergedComponents(activeFlat, selectedFloor.id, flatDrawings);
  }, [activeFlat, selectedFloor, flatDrawings]);

  const enterFloorInterior = (floorId?: string) => {
    const targetId = floorId || selectedFloor?.id;
    if (!targetId) return;
    handleSelectFloor(targetId);
    setBimViewScope('floor');
    setIsolateSelectedFloor(true);
    setCameraPreset('isometric');
    setPresetTrigger((n) => n + 1);
    setRightTab('flat');
  };

  const enterFlatInterior = (flatId: string) => {
    if (!selectedFloor) return;
    setSelectedFlatIdByFloor((prev) => ({ ...prev, [selectedFloor.id]: flatId }));
    setBimViewScope('flat');
    setSelectedMEPEAComponent(null);
    setCameraPreset('isometric');
    setPresetTrigger((n) => n + 1);
    setRightTab('flat');
  };

  const returnToCompleteBuilding = () => {
    setBimViewScope('building');
    setIsolateSelectedFloor(false);
    setSelectedMEPEAComponent(null);
    setCameraPreset('isometric');
    setPresetTrigger((n) => n + 1);
  };

  const handleUpdateFlatComponentStatus = useCallback(
    async (floorId: string, flatId: string, componentId: string, status: MEPEAComponentStatus) => {
      if (!activeProject?.id) return;
      const key = `${floorId}::${flatId}::${componentId}`;
      setFlatComponentStatuses((prev) => ({
        ...prev,
        [key]: {
          status,
          note: '',
          updatedAt: new Date().toISOString(),
          updatedBy: 'You',
        },
      }));
      try {
        const res = await apiFetch(`/api/bim/flats/${encodeURIComponent(activeProject.id)}/component-status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ floorId, flatId, componentId, status }),
        });
        if (res.ok) {
          const updated = await res.json();
          if (updated?.key) {
            setFlatComponentStatuses((prev) => ({
              ...prev,
              [updated.key]: {
                status: updated.status,
                note: updated.note || '',
                updatedAt: updated.updatedAt,
                updatedBy: updated.updatedBy,
              },
            }));
          }
        }
      } catch {
        // Optimistic value stays visible; next fetch reconciles
      }
    },
    [activeProject?.id]
  );

  const cameraFocusTarget: CameraFocusTarget | null = useMemo(() => {
    if (bimViewScope === 'floor' && activeFloorLayout) {
      return {
        x: 0,
        y: activeFloorLayout.elevationMeters,
        z: 0,
        span: Math.max(activeFloorLayout.footprintWidthM, activeFloorLayout.footprintDepthM),
        height: activeFloorLayout.heightMeters,
        mode: 'floor',
      };
    }
    if (bimViewScope === 'flat' && activeFlat && selectedFloor) {
      return {
        x: activeFlat.offsetX,
        y: selectedFloor.elevationMeters,
        z: activeFlat.offsetZ,
        span: Math.max(activeFlat.widthM, activeFlat.depthM),
        height: activeFlat.heightM,
        mode: 'flat',
      };
    }
    return null;
  }, [bimViewScope, activeFloorLayout, activeFlat, selectedFloor]);

  const activeBuildings = useMemo(
    () => erpDbData.projectBuildings.filter((b) => b.projectId === activeProject?.id),
    [erpDbData.projectBuildings, activeProject?.id]
  );

  const activeTasks = useMemo(
    () => erpDbData.projectTasks.filter((t) => t.projectId === activeProject?.id),
    [erpDbData.projectTasks, activeProject?.id]
  );

  const activeDocuments = useMemo(
    () => erpDbData.projectDocuments.filter((d) => d.projectId === activeProject?.id),
    [erpDbData.projectDocuments, activeProject?.id]
  );

  const activeSnapshots = useMemo(
    () => erpDbData.bimSnapshots.filter((s) => s.projectId === activeProject?.id),
    [erpDbData.bimSnapshots, activeProject?.id]
  );

  const pushUndoSnapshot = useCallback(() => {
    if (!activeBundle) return;
    setUndoStack((prev) => [...prev.slice(-14), JSON.parse(JSON.stringify(activeBundle))]);
    setRedoStack([]);
  }, [activeBundle]);

  const handleUndo = useCallback(() => {
    if (!activeProject || !activeBundle || undoStack.length === 0) return;
    const prevBundle = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, JSON.parse(JSON.stringify(activeBundle))]);
    applyBackendSyncPayload({ bimRegistry: { [activeProject.id]: prevBundle } });
  }, [activeProject, activeBundle, undoStack, applyBackendSyncPayload]);

  const handleRedo = useCallback(() => {
    if (!activeProject || !activeBundle || redoStack.length === 0) return;
    const nextBundle = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, JSON.parse(JSON.stringify(activeBundle))]);
    applyBackendSyncPayload({ bimRegistry: { [activeProject.id]: nextBundle } });
  }, [activeProject, activeBundle, redoStack, applyBackendSyncPayload]);

  const openProjectWorkspace = (
    projectId: string,
    opts?: { initialLeftTab?: 'floors' | 'phases' | 'documents' | 'projects'; centerMode?: 'bim' | 'tasks' }
  ) => {
    setActiveProjectId(projectId);
    setFocusedBuildingCode(null);
    setExplodedGap(0);
    setIsolateSelectedFloor(false);
    setMeasureMode(false);
    setMeasurePoints([]);
    setUndoStack([]);
    setRedoStack([]);
    const b = bimRegistry[projectId];
    const targetFloor =
      b?.floors.find((f) => f.completionPct > 0 && f.completionPct < 100) || b?.floors[1] || b?.floors[0];
    const firstEl = targetFloor ? b?.elements.find((e) => e.floorId === targetFloor.id) : b?.elements[0];
    if (targetFloor) {
      setSelectedFloorIdByProject((prev) => ({ ...prev, [projectId]: targetFloor.id }));
    }
    if (firstEl) {
      setSelectedElementIdByProject((prev) => ({ ...prev, [projectId]: firstEl.id }));
      setEditProgressPct(firstEl.progressPct);
      setEditDelayDays(firstEl.delayDays);
      setEditCritical(firstEl.status === 'Critical');
      setEditCriticalNote(firstEl.criticalIssueNote || '');
    }
    if (opts?.initialLeftTab) {
      setLeftTab(opts.initialLeftTab);
      setLeftPanelOpen(true);
    } else {
      setLeftTab('floors');
    }
    setWorkspaceCenterMode(opts?.centerMode || 'bim');
    setCameraPreset('isometric');
    setPresetTrigger((n) => n + 1);
    setViewMode('workspace');
  };

  const toggleFullscreen = async () => {
    const el = workspaceContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleBIMUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProject || !activeBundle) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    const versionNo = `v${activeBundle.modelVersions.length + 1}.0`;

    try {
      if (file.size > 18 * 1024 * 1024) {
        setUploadNotice({
          text: `BIM file "${file.name}" (${Math.round(file.size / (1024 * 1024))} MB) exceeds the 18 MB inline model upload limit.`,
          isError: true,
        });
        e.target.value = '';
        return;
      }

      if (ext === 'glb' || ext === 'gltf') {
        if (ext === 'glb') {
          const magic = await file.slice(0, 4).text();
          if (magic !== 'glTF') {
            setUploadNotice({
              text: `"${file.name}" does not have a valid binary glTF (.glb) header.`,
              isError: true,
            });
            e.target.value = '';
            return;
          }
        } else {
          const rawJson = await readFileAsText(file);
          let parsedGltf: { buffers?: Array<{ uri?: string }>; images?: Array<{ uri?: string }> };
          try {
            parsedGltf = JSON.parse(rawJson);
          } catch {
            setUploadNotice({
              text: `"${file.name}" is not valid JSON glTF syntax.`,
              isError: true,
            });
            e.target.value = '';
            return;
          }
          const hasExternalRefs = [...(parsedGltf.buffers || []), ...(parsedGltf.images || [])].some(
            (res) => res?.uri && !res.uri.startsWith('data:')
          );
          if (hasExternalRefs) {
            setUploadNotice({
              text: `"${file.name}" references external .bin/texture files. Export as a self-contained .glb or embedded .gltf.`,
              isError: true,
            });
            e.target.value = '';
            return;
          }
        }

        const dataUrl = await readFileAsDataURL(file);
        const mapping: Record<string, string> = {};
        activeElements.slice(0, 12).forEach((el) => {
          mapping[el.bimGuid] = el.id;
        });
        const newModel: BIMModelVersion = {
          id: `MOD-${activeProject.code}-${Date.now()}`,
          projectId: activeProject.id,
          version: versionNo,
          fileName: file.name,
          format: ext === 'glb' ? 'GLB' : 'GLTF',
          isConceptual: false,
          uploadedBy: 'Rajesh Sharma (Director)',
          uploadedAt: new Date().toISOString().slice(0, 10),
          fileSizeKB: formatFileSizeKB(file.size),
          notes: `Uploaded architectural ${ext.toUpperCase()} BIM model (${formatFileSizeKB(file.size)} KB).`,
          modelUrl: dataUrl,
          elementMapping: mapping,
        };
        uploadProjectBIMModel(activeProject.id, newModel);
        setUploadNotice({
          text: `Loaded ${file.name} (${versionNo}) as verified 3D BIM model.`,
        });
      } else if (ext === 'ifc') {
        const text = await readFileAsText(file);
        const parsed = parseIFCStepText(text);
        const mapping: Record<string, string> = {};
        parsed.meshElements.forEach((m, idx) => {
          const targetEl = activeElements[idx % Math.max(1, activeElements.length)];
          if (targetEl) mapping[m.guid] = targetEl.id;
        });
        const newModel: BIMModelVersion = {
          id: `MOD-${activeProject.code}-${Date.now()}`,
          projectId: activeProject.id,
          version: versionNo,
          fileName: file.name,
          format: 'IFC',
          isConceptual: false,
          uploadedBy: 'Rajesh Sharma (Director)',
          uploadedAt: new Date().toISOString().slice(0, 10),
          fileSizeKB: formatFileSizeKB(file.size),
          notes: `Parsed IFC ${parsed.schema} STEP file (${parsed.totalEntities} entities, ${parsed.storeys.length} storeys).`,
          ifcSummary: parsed,
          elementMapping: mapping,
        };
        uploadProjectBIMModel(activeProject.id, newModel);
        setUploadNotice({
          text: `Parsed IFC file ${file.name} (${parsed.schema}, ${parsed.meshElements.length} 3D structural components mapped).`,
        });
      } else {
        setUploadNotice({
          text: 'Please upload a .glb, .gltf, or .ifc BIM file.',
          isError: true,
        });
      }
    } catch (err: unknown) {
      setUploadNotice({
        text: err instanceof Error ? err.message : 'Unable to process the uploaded BIM file. Check file encoding.',
        isError: true,
      });
    }
    e.target.value = '';
  };

  const uniquePMs = useMemo(
    () =>
      Array.from(
        new Set(projects.map((p) => p.projectManager || p.consultant).filter(Boolean))
      ),
    [projects]
  );

  const uniqueDepts = useMemo(
    () => Array.from(new Set(projects.map((p) => p.department || 'Executive & PMO').filter(Boolean))),
    [projects]
  );

  // Filtered project cards for landing screen
  const projectCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .map((project) => {
        const bundle = bimRegistry[project.id] || createProjectBIMBundle(project);
        const weightedPct = computeWeightedPhysicalProgress(bundle.elements);
        const schedulePct = computeScheduleProgressPct(project);
        const budgetPct = computeBudgetUtilizationPct(project);
        const activePhase = getActiveConstructionPhase(bundle.phases);
        const health = deriveProjectHealth(bundle);
        const completedActs = bundle.activities.filter((a) => a.progressPct >= 100).length;
        const pendingActs = bundle.activities.length - completedActs;
        const projTasksCount = erpDbData.projectTasks.filter((t) => t.projectId === project.id).length;
        const projDocsCount = erpDbData.projectDocuments.filter((d) => d.projectId === project.id).length;
        return {
          project,
          bundle,
          weightedPct,
          schedulePct,
          budgetPct,
          activePhase,
          health,
          completedActs,
          pendingActs,
          projTasksCount,
          projDocsCount,
        };
      })
      .filter((item) => {
        const pmName = item.project.projectManager || item.project.consultant || '';
        const deptName = item.project.department || 'Executive & PMO';
        const matchQ =
          !q ||
          item.project.name.toLowerCase().includes(q) ||
          item.project.code.toLowerCase().includes(q) ||
          item.project.id.toLowerCase().includes(q) ||
          item.project.location.toLowerCase().includes(q) ||
          (item.project.clientName || '').toLowerCase().includes(q) ||
          pmName.toLowerCase().includes(q);
        const matchType =
          typeFilter === 'All' || item.bundle.config.buildingType === typeFilter;
        const matchHealth = healthFilter === 'All' || item.health === healthFilter;
        const matchPM = pmFilter === 'All' || pmName === pmFilter;
        const matchDept = deptFilter === 'All' || deptName === deptFilter;
        const matchStart = !startDateFilter || (item.project.startDate || '') >= startDateFilter;
        const matchEnd = !endDateFilter || (item.project.targetDate || '') <= endDateFilter;
        return matchQ && matchType && matchHealth && matchPM && matchDept && matchStart && matchEnd;
      });
  }, [
    projects,
    bimRegistry,
    erpDbData.projectTasks,
    erpDbData.projectDocuments,
    searchQuery,
    typeFilter,
    healthFilter,
    pmFilter,
    deptFilter,
    startDateFilter,
    endDateFilter,
  ]);

  const portfolioStats = useMemo(() => {
    const totalBudget = projects.reduce((s, p) => s + (p.baselineBudget || 0), 0);
    const avgPct =
      projectCards.length > 0
        ? Math.round(projectCards.reduce((s, c) => s + c.weightedPct, 0) / projectCards.length)
        : 0;
    return {
      totalProjects: projects.length,
      totalBudget,
      avgPct,
      totalTasks: erpDbData.projectTasks.length,
      totalDocs: erpDbData.projectDocuments.length,
    };
  }, [projects, projectCards, erpDbData.projectTasks.length, erpDbData.projectDocuments.length]);

  const handleDownloadProjectDoc = async (docId: string, fileName: string) => {
    if (!activeProject) return;
    try {
      const res = await apiFetch(
        `/api/projects/${encodeURIComponent(activeProject.id)}/documents/${encodeURIComponent(docId)}/download`
      );
      if (!res.ok) {
        setUploadNotice({
          text: 'Document file preview is seeded metadata only. Upload a real file to download.',
          isError: true,
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setUploadNotice({ text: 'Unable to download document.', isError: true });
    }
  };

  // =========================================================================
  // RENDER VIEW A / B: Strictly 2-Column Project Cards Grid OR Comparison / Map
  // =========================================================================
  if (viewMode !== 'workspace' || !activeProject || !activeBundle) {
    return (
      <div className="space-y-5">
        {/* Top Module Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C] uppercase tracking-wider">
              <Box className="w-4 h-4" />
              <span>Project Management &amp; 3D BIM Command Center</span>
            </div>
            <h1 className="text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] mt-1">
              Projects &amp; 3D Masterplan Portfolio
            </h1>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
              Unified project directory with live 3D previews, drawing-to-3D generation, scheduling, and cross-module ERP synchronization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowDrawingTo3DModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#B99A65] bg-[#FAF7F2] dark:bg-[#133A2F] text-[#062B23] dark:text-[#E8C58C] hover:bg-[#EFE6D5] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Upload Drawings → 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'sitemap' ? 'cards' : 'sitemap')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                viewMode === 'sitemap'
                  ? 'bg-[#062B23] text-white border-[#062B23]'
                  : 'bg-[#FAF7F2] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>{viewMode === 'sitemap' ? 'Back to Projects' : 'Site Map'}</span>
            </button>

            <button
              onClick={() => setViewMode(viewMode === 'compare' ? 'cards' : 'compare')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                viewMode === 'compare'
                  ? 'bg-[#062B23] text-white border-[#062B23]'
                  : 'bg-[#FAF7F2] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
              }`}
            >
              <GitCompare className="w-4 h-4" />
              <span>{viewMode === 'compare' ? 'Back to Projects' : 'Compare Projects'}</span>
            </button>

            <button
              onClick={() => {
                setEditingProject(null);
                setShowProjectFormModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4 text-[#E8C58C]" />
              <span>+ Add New Project</span>
            </button>
          </div>
        </div>

        {/* Portfolio Analytics Overview Strip */}
        {viewMode === 'cards' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Active Portfolio', value: `${portfolioStats.totalProjects} Projects`, sub: 'Towers, Townships & Infra' },
              { label: 'Combined Baseline Budget', value: formatCrores(portfolioStats.totalBudget), sub: 'Across all active sites' },
              { label: 'Avg Physical Completion', value: `${portfolioStats.avgPct}%`, sub: 'Weighted BIM progress' },
              { label: 'Scheduled Deliverables', value: `${portfolioStats.totalTasks} Tasks`, sub: 'Linked to 3D elements' },
              { label: 'Controlled Documents', value: `${portfolioStats.totalDocs} Files`, sub: 'Drawings, NOCs & Specs' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]"
              >
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">{kpi.label}</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                  {kpi.value}
                </div>
                <div className="text-[10px] text-[#B99A65] dark:text-[#E8C58C]">{kpi.sub}</div>
              </div>
            ))}
          </div>
        )}

        {/* Expanded Filter Strip */}
        {viewMode === 'cards' && (
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project name, ID, client, PM, or location..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23]"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Project Types</option>
                {BUILDING_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>

              <select
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Statuses</option>
                <option value="In Progress">In Progress</option>
                <option value="Delayed">Delayed</option>
                <option value="Critical">Critical Issue</option>
                <option value="Completed">Completed</option>
                <option value="Not Started">Not Started</option>
              </select>

              <select
                value={pmFilter}
                onChange={(e) => setPmFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Project Managers</option>
                {uniquePMs.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              >
                <option value="All">All Departments</option>
                {uniqueDepts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 text-[11px] text-[#718078]">
                <span>Start ≥</span>
                <input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F] text-xs"
                />
                <span>End ≤</span>
                <input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F] text-xs"
                />
              </div>

              <div className="text-xs font-mono text-[#718078] dark:text-[#9BB1A7] ml-auto">
                {projectCards.length} / {projects.length} shown
              </div>
            </div>
          </div>
        )}

        {/* Site Map OR Compare View OR STRICTLY 2-COLUMN DESKTOP PROJECT CARDS GRID */}
        {viewMode === 'sitemap' ? (
          <ProjectLocationMapWorkspace
            embedded
            onOpen3DBim={(projectId) =>
              openProjectWorkspace(projectId || activeProject?.id || projects[0]?.id)
            }
          />
        ) : viewMode === 'compare' ? (
          <ProjectComparisonView
            projects={projects}
            bimRegistry={bimRegistry}
            onOpenProject3D={openProjectWorkspace}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {projectCards.map((item) => {
              const {
                project,
                bundle,
                weightedPct,
                schedulePct,
                budgetPct,
                activePhase,
                health,
                projTasksCount,
                projDocsCount,
              } = item;
              const healthStyle = BIM_STATUS_COLORS[health];
              const pmLabel = project.projectManager || project.consultant || 'Assigned PM';
              const clientLabel = project.clientName || 'SAMS Enterprise Client';
              const categoryLabel = project.category || project.type || bundle.config.buildingType;

              return (
                <div
                  key={project.id}
                  className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#062B23] dark:hover:border-[#E8C58C] rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                >
                  {/* Card Top Header */}
                  <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="font-bold text-[#B99A65] dark:text-[#E8C58C]">
                          {project.code}
                        </span>
                        <span className="text-[#718078] dark:text-[#9BB1A7]">· {project.id}</span>
                        {project.isIllustrative && (
                          <span className="text-[10px] font-sans font-semibold text-[#D69A28]">
                            · Illustrative Demonstration Data
                          </span>
                        )}
                      </div>
                      <h3
                        onClick={() => openProjectWorkspace(project.id)}
                        className="text-base font-bold text-[#26352F] dark:text-[#F0ECE3] truncate mt-0.5 cursor-pointer hover:text-[#062B23] dark:hover:text-[#E8C58C]"
                      >
                        {project.name}
                      </h3>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7] truncate">
                        {categoryLabel} · {project.location}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded border text-[11px] font-semibold ${healthStyle.bgClass} ${healthStyle.textClass} ${healthStyle.borderClass}`}
                    >
                      {project.status || healthStyle.label}
                    </span>
                  </div>

                  {/* Animated 3D Preview Band */}
                  <ProjectCard3DPreview
                    project={project}
                    bundle={bundle}
                    weightedPct={weightedPct}
                    healthColorHex={healthStyle.hex}
                    onOpenViewer={() => openProjectWorkspace(project.id)}
                    onOpenDrawingUpload={() => {
                      setActiveProjectId(project.id);
                      setShowDrawingTo3DModal(true);
                    }}
                  />

                  {/* Comprehensive Metadata Grid */}
                  <div className="p-4 space-y-3 flex-1 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Client Name</div>
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                          {clientLabel}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Project Manager</div>
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                          {pmLabel}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Total Budget</div>
                        <div className="font-semibold font-mono tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                          {formatCrores(project.baselineBudget)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Start Date</div>
                        <div className="font-mono text-[#26352F] dark:text-[#F0ECE3]">
                          {project.startDate}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Expected Completion</div>
                        <div className="font-mono text-[#26352F] dark:text-[#F0ECE3]">
                          {project.targetDate}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Scope &amp; Tasks</div>
                        <div className="font-mono text-[#26352F] dark:text-[#F0ECE3]">
                          {project.isTownship
                            ? `${project.numBuildings || 6} Towers · ${project.numVillas || 12} Villas`
                            : `${bundle.config.basements}B+${bundle.config.totalFloors}F · ${projTasksCount} Tasks`}
                        </div>
                      </div>
                    </div>

                    {/* Completion Progress Bar */}
                    <div className="space-y-1.5 pt-1 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34]">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                          Completion ({activePhase ? `P${activePhase.phaseNumber}: ${activePhase.name}` : 'Execution'})
                        </span>
                        <span className="font-mono font-bold text-[#062B23] dark:text-[#E8C58C] tabular-nums">
                          {weightedPct}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFEAE1] dark:bg-[#1F2D29] overflow-hidden">
                        <div
                          style={{
                            width: `${weightedPct}%`,
                            backgroundColor: healthStyle.hex,
                          }}
                          className="h-full rounded-full transition-all duration-300"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                        <span>Schedule Elapsed: {schedulePct}%</span>
                        <span>Budget Utilized: {budgetPct}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="px-4 py-2.5 bg-[#F8F5EF] dark:bg-[#133A2F] border-t border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProjectWorkspace(project.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white font-semibold"
                      >
                        <Box className="w-3.5 h-3.5 text-[#E8C58C]" />
                        <span>View Project</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingProject(project);
                          setShowProjectFormModal(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] text-[#26352F] dark:text-[#F0ECE3] font-semibold hover:border-[#B99A65]"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#B99A65]" />
                        <span>Edit Project</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openProjectWorkspace(project.id, { initialLeftTab: 'documents' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] text-[#26352F] dark:text-[#F0ECE3] font-semibold hover:border-[#B99A65]"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[#B99A65]" />
                        <span>Documents ({projDocsCount})</span>
                      </button>
                    </div>

                    {project.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomProject(project.id)}
                        title="Delete Custom Project"
                        className="p-1.5 rounded-lg border border-[#DC5555]/40 text-[#DC5555] hover:bg-[#DC5555]/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Complete 4-Section Create / Edit Project Modal */}
        {showProjectFormModal && (
          <ProjectFormModal
            initialProject={editingProject}
            onClose={() => {
              setShowProjectFormModal(false);
              setEditingProject(null);
            }}
            onSaveProject={upsertFullProject}
            onSaved={(projId) => openProjectWorkspace(projId)}
          />
        )}

        {/* Drawing-to-3D Studio Modal */}
        {showDrawingTo3DModal && activeProject && (
          <DrawingTo3DModal
            project={activeProject}
            nextVersionNumber={`v${(bimRegistry[activeProject.id]?.modelVersions.length || 1) + 1}.0`}
            onClose={() => setShowDrawingTo3DModal(false)}
            onSaveGeneratedModel={async (modelVersion, sourceFile) => {
              uploadProjectBIMModel(activeProject.id, modelVersion);
              if (sourceFile) {
                await uploadProjectDocs(activeProject.id, [sourceFile], {
                  category: 'Architectural Drawing',
                });
              }
              openProjectWorkspace(activeProject.id);
            }}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER VIEW C: Dedicated 3D Project Monitoring Workspace
  // =========================================================================
  const weightedPhysicalPct = computeWeightedPhysicalProgress(activeElements);
  const scheduleElapsedPct = computeScheduleProgressPct(activeProject);
  const budgetUtilizedPct = computeBudgetUtilizationPct(activeProject);
  const projectHealth = deriveProjectHealth(activeBundle);
  const healthBadge = BIM_STATUS_COLORS[projectHealth];
  const activeModel =
    activeBundle.modelVersions.find((m) => m.id === activeBundle.config.activeModelId) ||
    activeBundle.modelVersions[0];

  const minY = activeFloors[0]?.elevationMeters ?? -4;
  const topFloor = activeFloors[activeFloors.length - 1];
  const maxY = (topFloor?.elevationMeters ?? 30) + (topFloor?.heightMeters ?? 3);

  return (
    <div
      ref={workspaceContainerRef}
      className={`flex flex-col gap-3 ${
        isFullscreen ? 'fixed inset-0 z-50 bg-[#F4EEE4] dark:bg-[#061814] p-3 overflow-y-auto' : ''
      }`}
    >
      {/* TOP BAR: Project Selector, 10 Camera Views, Controls, Health & Fullscreen */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setViewMode('cards')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#062B23]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>

          <select
            value={activeProject.id}
            onChange={(e) => openProjectWorkspace(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold border border-[#2C4B42]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>

          <span className={`px-2 py-1 rounded border text-[11px] font-semibold ${healthBadge.bgClass} ${healthBadge.textClass} ${healthBadge.borderClass}`}>
            {healthBadge.label} · {weightedPhysicalPct}% Physical
          </span>

          {/* Mode Toggle: 3D BIM Viewport vs MEP Coordination vs Tasks & Schedule */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
            <button
              onClick={() => setWorkspaceCenterMode('bim')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                workspaceCenterMode === 'bim'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D BIM Twin</span>
            </button>
            <button
              onClick={() => setWorkspaceCenterMode('mep')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                workspaceCenterMode === 'mep'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>MEP Coordination</span>
            </button>
            <button
              onClick={() => setWorkspaceCenterMode('tasks')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                workspaceCenterMode === 'tasks'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span>Tasks &amp; Schedule ({activeTasks.length})</span>
            </button>
          </div>

          {activeBuildings.length > 0 && (
            <select
              value={focusedBuildingCode || ''}
              onChange={(e) => setFocusedBuildingCode(e.target.value || null)}
              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold"
            >
              <option value="">All Township ({activeBuildings.length} Buildings)</option>
              {activeBuildings.map((b) => (
                <option key={b.id} value={b.buildingCode}>
                  Focus: {b.buildingCode} — {b.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowDrawingTo3DModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#B99A65] text-xs font-semibold text-[#062B23] dark:text-[#E8C58C]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Drawings → 3D</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              }
              setIsFullscreen(false);
              setViewMode('sitemap');
            }}
            title="View Site Map & Live GPS inside 3D BIM"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#062B23] cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#062B23] dark:text-[#E8C58C]" />
            <span>Site Map</span>
          </button>
        </div>

        {/* 13 Architectural Camera Views Toolbar */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-semibold text-[#718078] dark:text-[#9BB1A7] mr-1 flex items-center gap-1">
            <Camera className="w-3 h-3" /> Views:
          </span>
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.id}
              onClick={() => {
                setWorkspaceCenterMode('bim');
                setCameraPreset(view.id);
                setPresetTrigger((n) => n + 1);
              }}
              className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                cameraPreset === view.id
                  ? 'bg-[#062B23] text-white border-[#062B23]'
                  : 'bg-[#FAF7F2] dark:bg-[#133A2F] text-[#26352F] dark:text-[#C4D2CB] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
              }`}
            >
              {view.label}
            </button>
          ))}
        </div>

        {/* Day/Night, Distance Ruler, Undo/Redo, Zoom, Fit, Reset, Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setDayNight((d) => (d === 'day' ? 'night' : 'day'))}
            title="Toggle Day / Night Lighting"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold ${
              dayNight === 'night'
                ? 'bg-[#062B23] text-[#E8C58C] border-[#B99A65]'
                : 'border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF]'
            }`}
          >
            {dayNight === 'night' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{dayNight === 'night' ? 'Night' : 'Day'}</span>
          </button>

          <button
            onClick={() => {
              setMeasureMode((m) => !m);
              if (measureMode) setMeasurePoints([]);
            }}
            title="Measure Distance Between 2 Points"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold ${
              measureMode
                ? 'bg-[#B99A65] text-white border-[#B99A65]'
                : 'border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{measureMode ? `Ruler (${measurePoints.length}/2)` : 'Measure'}</span>
          </button>

          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo Last 3D Progress Change"
            className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] disabled:opacity-40 hover:bg-[#F8F5EF]"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo 3D Progress Change"
            className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] disabled:opacity-40 hover:bg-[#F8F5EF]"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setZoomDeltaRequest((z) => ({ seq: z.seq + 1, factor: 0.78 }))}
            title="Zoom In"
            className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoomDeltaRequest((z) => ({ seq: z.seq + 1, factor: 1.25 }))}
            title="Zoom Out"
            className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setFitTrigger((n) => n + 1)}
            title="Fit Model to Screen"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <Expand className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit</span>
          </button>
          <button
            onClick={() => {
              setCameraPreset('isometric');
              setExplodedGap(0);
              setIsolateSelectedFloor(false);
              setFocusedBuildingCode(null);
              setMeasureMode(false);
              setMeasurePoints([]);
              setPresetTrigger((n) => n + 1);
              if (webglLostWarning && renderEngine !== 'compatibility') {
                retryWebGL();
              }
            }}
            title="Reset Camera & Model"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
          <button
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* MAIN WORKSPACE: Task Scheduler, MEP Coordination Viewer, OR 3-Column 3D BIM Canvas */}
      {workspaceCenterMode === 'tasks' ? (
        <ProjectTasksScheduler
          project={activeProject}
          tasks={activeTasks}
          buildings={activeBuildings}
          floors={activeFloors}
          elements={activeElements}
          onCreateTask={createProjectTask}
          onUpdateTask={updateProjectTask}
          onDeleteTask={deleteProjectTask}
          onLocateIn3D={(bCode, flId, elId) => {
            if (bCode) setFocusedBuildingCode(bCode);
            if (flId) handleSelectFloor(flId);
            if (elId) syncFormToElement(elId, flId);
            setWorkspaceCenterMode('bim');
          }}
        />
      ) : workspaceCenterMode === 'mep' ? (
        <MEPFloorWiseViewer3D />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* LEFT PANEL: Floors, 15 Phases, Documents, Quick Project List */}
        {leftPanelOpen && (
          <div className="lg:col-span-3 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl flex flex-col overflow-hidden max-h-[600px]">
            <div className="flex items-center justify-between px-2.5 py-2 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <div className="flex items-center gap-1 flex-wrap">
                {(['floors', 'phases', 'documents', 'projects'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setLeftTab(tab)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold capitalize transition-colors ${
                      leftTab === tab
                        ? 'bg-[#062B23] text-white'
                        : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
                    }`}
                  >
                    {tab === 'phases' ? 'Phases' : tab === 'documents' ? `Docs (${activeDocuments.length})` : tab}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setLeftPanelOpen(false)}
                title="Collapse Left Panel"
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {leftTab === 'floors' && (
                <>
                  {/* Exploded Floor & Isolate Controls */}
                  <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-[#B99A65]" />
                        Exploded Floor View
                      </span>
                      <span className="font-mono">{explodedGap.toFixed(1)}m</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4.5}
                      step={0.3}
                      value={explodedGap}
                      onChange={(e) => setExplodedGap(Number(e.target.value))}
                      className="w-full accent-[#062B23]"
                    />
                    <label className="flex items-center justify-between text-[11px] cursor-pointer pt-1">
                      <span className="flex items-center gap-1 font-medium">
                        <Eye className="w-3.5 h-3.5 text-[#3B82F6]" />
                        Isolate Selected Floor
                      </span>
                      <input
                        type="checkbox"
                        checked={isolateSelectedFloor}
                        onChange={(e) => setIsolateSelectedFloor(e.target.checked)}
                        className="accent-[#062B23]"
                      />
                    </label>
                  </div>

                  {/* Floor Navigation Stack (Top Down) */}
                  <div className="space-y-1.5">
                    {[...activeFloors].reverse().map((fl) => {
                      const st = BIM_STATUS_COLORS[fl.status];
                      const isSel = selectedFloor?.id === fl.id;
                      return (
                        <button
                          key={fl.id}
                          onClick={() => handleSelectFloor(fl.id)}
                          className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                            isSel
                              ? 'bg-[#062B23]/8 dark:bg-[#0B382D] border-[#062B23] dark:border-[#E8C58C]'
                              : 'bg-[#FAF7F2] dark:bg-[#192421] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                              {fl.name}
                            </span>
                            <span className="font-mono text-xs font-bold tabular-nums" style={{ color: st.hex }}>
                              {fl.completionPct}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-[#EFEAE1] dark:bg-[#0B221D] overflow-hidden">
                            <div
                              style={{ width: `${fl.completionPct}%`, backgroundColor: st.hex }}
                              className="h-full rounded-full"
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                            <span>{st.label}</span>
                            <span>{fl.pendingActivitiesCount} pending · {fl.workforceCount} workforce</span>
                          </div>
                          {fl.floorNumber >= 0 && fl.floorNumber < 900 && (
                            <div className="mt-2 pt-1.5 border-t border-[#E8DFD2]/70 dark:border-[#1C3D34] flex items-center justify-between">
                              <span className="text-[10px] text-[#B99A65] font-medium">Interior Floor Plan</span>
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  enterFloorInterior(fl.id);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    enterFloorInterior(fl.id);
                                  }
                                }}
                                className="px-2 py-0.5 rounded bg-[#062B23] text-[#E8C58C] text-[10px] font-semibold hover:bg-[#0D3C30]"
                              >
                                Explore Floor →
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {leftTab === 'phases' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    Toggle applicability &amp; inspect dates, dependencies, and QA state for all 15 phases.
                  </div>
                  {activePhases.map((ph) => {
                    const st = BIM_STATUS_COLORS[ph.status];
                    return (
                      <div
                        key={ph.id}
                        onClick={() => setSelectedPhaseNo(ph.phaseNumber)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer ${
                          !ph.isApplicable
                            ? 'opacity-50 bg-[#F8F5EF] dark:bg-[#101715] border-[#E8DFD2] dark:border-[#1C3D34]'
                            : selectedPhaseNo === ph.phaseNumber
                            ? 'bg-[#FBF7F0] dark:bg-[#192623] border-[#062B23] dark:border-[#E8C58C]'
                            : 'bg-[#FAF7F2] dark:bg-[#192421] border-[#E8DFD2] dark:border-[#1C3D34]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                            P{ph.phaseNumber}. {ph.name}
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePhaseApplicability(activeProject.id, ph.phaseNumber);
                            }}
                            className="px-1.5 py-0.5 rounded border border-[#D4C7B5] dark:border-[#1C3D34] text-[10px] shrink-0"
                          >
                            {ph.isApplicable ? 'Active' : 'N/A'}
                          </button>
                        </div>

                        {ph.isApplicable && (
                          <>
                            <div className="mt-1.5 flex items-center justify-between text-[10px]">
                              <span className={st.textClass}>{st.label} ({ph.completionPct}%)</span>
                              <span className="font-mono text-[#718078] dark:text-[#9BB1A7]">
                                QA: {ph.qualityInspectionStatus}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={ph.completionPct}
                                onChange={(e) =>
                                  updatePhase15(activeProject.id, ph.phaseNumber, {
                                    completionPct: Number(e.target.value),
                                  })
                                }
                                className="flex-1 accent-[#062B23]"
                              />
                              <span className="font-mono text-[10px] w-8 text-right">
                                {ph.completionPct}%
                              </span>
                            </div>
                            <div className="mt-1 text-[10px] text-[#718078] dark:text-[#9BB1A7] flex justify-between">
                              <span>{ph.plannedStartDate} → {ph.plannedEndDate}</span>
                              {ph.delayDays > 0 && (
                                <span className="text-[#F97316] font-semibold">+{ph.delayDays}d slip</span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {leftTab === 'documents' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      Project Documents ({activeDocuments.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => docUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold"
                    >
                      <FileUp className="w-3 h-3" />
                      <span>Upload</span>
                    </button>
                    <input
                      ref={docUploadInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.dwg,.dxf,.ifc,.png,.jpg,.jpeg,.xlsx,.docx"
                      onChange={async (e) => {
                        const fls = Array.from(e.target.files || []);
                        if (fls.length > 0 && activeProject) {
                          await uploadProjectDocs(activeProject.id, fls, {
                            category: 'Project Drawing',
                          });
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </div>

                  {activeDocuments.length === 0 ? (
                    <div className="p-4 text-center text-[11px] text-[#718078] border border-dashed border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg">
                      No project documents uploaded yet. Upload drawings, structural specs, or BOQs.
                    </div>
                  ) : (
                    activeDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate flex items-center gap-1">
                              <FileText className="w-3 h-3 text-[#B99A65] shrink-0" />
                              <span className="truncate">{doc.title || doc.fileName}</span>
                            </div>
                            <div className="text-[10px] font-mono text-[#718078]">
                              {doc.category} · {doc.revision} · {Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDownloadProjectDoc(doc.id, doc.fileName)}
                              title="Download Document"
                              className="p-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-white dark:hover:bg-[#0B221D]"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProjectDoc(activeProject.id, doc.id)}
                              title="Delete Document"
                              className="p-1 rounded border border-[#DC5555]/40 text-[#DC5555] hover:bg-[#DC5555]/10"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {leftTab === 'projects' && (
                <div className="space-y-1.5">
                  {projects.map((p) => {
                    const b = bimRegistry[p.id];
                    const wPct = b ? computeWeightedPhysicalProgress(b.elements) : p.progress;
                    return (
                      <button
                        key={p.id}
                        onClick={() => openProjectWorkspace(p.id)}
                        className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                          p.id === activeProject.id
                            ? 'bg-[#062B23] text-white border-[#062B23]'
                            : 'bg-[#FAF7F2] dark:bg-[#192421] border-[#E8DFD2] dark:border-[#1C3D34]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] opacity-80">{p.code}</span>
                          <span className="font-mono font-bold">{wPct}%</span>
                        </div>
                        <div className="font-semibold truncate mt-0.5">{p.name}</div>
                        <div className="text-[10px] opacity-75 truncate">{p.location}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CENTER 3D VIEWPORT */}
        <div
          className={`${
            leftPanelOpen ? 'lg:col-span-5' : 'lg:col-span-8'
          } flex flex-col bg-[#0D2620] border border-[#1C3D34] rounded-xl overflow-hidden min-h-[360px] h-[420px] sm:h-[520px] lg:h-[600px] relative`}
        >
          {/* Top Non-Blurred Solid HUD Bar inside Viewport */}
          <div className="px-3 py-2 bg-[#061814] border-b border-[#1C3D34] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F0ECE3]">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              {!leftPanelOpen && (
                <button
                  onClick={() => setLeftPanelOpen(true)}
                  className="p-1 rounded bg-[#182320] border border-[#1C3D34] hover:border-[#E8C58C]"
                  title="Show Left Panel"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={returnToCompleteBuilding}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                  bimViewScope === 'building'
                    ? 'bg-[#B99A65] text-[#062B23] border-[#B99A65]'
                    : 'bg-[#133A2F] text-[#E8C58C] border-[#2C4B42] hover:border-[#B99A65]'
                }`}
              >
                <Building2 className="w-3 h-3" />
                <span>Building</span>
              </button>
              {selectedFloor && selectedFloor.floorNumber >= 0 && selectedFloor.floorNumber < 900 && (
                <>
                  <ChevronRight className="w-3 h-3 text-[#718078]" />
                  <button
                    type="button"
                    onClick={() => enterFloorInterior(selectedFloor.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                      bimViewScope === 'floor'
                        ? 'bg-[#B99A65] text-[#062B23] border-[#B99A65]'
                        : 'bg-[#133A2F] text-[#F0ECE3] border-[#2C4B42] hover:border-[#B99A65]'
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>Floor {selectedFloor.floorNumber}</span>
                  </button>
                </>
              )}
              {bimViewScope === 'flat' && activeFlat && (
                <>
                  <ChevronRight className="w-3 h-3 text-[#718078]" />
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#B99A65] text-[#062B23] border border-[#B99A65] text-[10px] font-bold">
                    <Home className="w-3 h-3" />
                    <span>Flat {activeFlat.flatNumber}</span>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {bimViewScope === 'flat' && activeFloorLayout && activeFlat && (
                <select
                  value={activeFlat.id}
                  onChange={(e) => enterFlatInterior(e.target.value)}
                  className="px-2 py-0.5 rounded bg-[#133A2F] border border-[#2C4B42] text-[10px] font-semibold text-[#E8C58C]"
                >
                  {activeFloorLayout.flats.map((fl) => (
                    <option key={fl.id} value={fl.id}>
                      Switch: Flat {fl.flatNumber} ({fl.unitType})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  if (useCompatibilityViewport) {
                    retryWebGL();
                  } else {
                    setRenderEngine('compatibility');
                  }
                }}
                title="Switch between Hardware WebGL 3D and Universal Compatibility 3D (for older OS / graphics)"
                className="px-2 py-0.5 rounded bg-[#133A2F] hover:bg-[#194B3D] border border-[#2C4B42] text-[10px] font-semibold text-[#E8C58C] cursor-pointer"
              >
                {useCompatibilityViewport ? 'Universal 3D Engine' : `WebGL ${webglSupport.version || 2} 3D`}
              </button>

              {bimViewScope === 'building' && (
                activeModel?.isConceptual ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D97706]/20 border border-[#D97706]/50 text-[#FCD34D] text-[10px] font-medium">
                    <Info className="w-3 h-3 shrink-0" />
                    Conceptual Representation
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/40 text-[#4ADE80] text-[10px] font-medium">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    Uploaded BIM ({activeModel?.format})
                  </span>
                )
              )}
            </div>
          </div>

          {/* Interior View Controls Strip (Solid opaque bar, NO backdrop-blur) */}
          {(bimViewScope === 'floor' || bimViewScope === 'flat') && (
            <div className="px-3 py-1.5 bg-[#0B221D] border-b border-[#1C3D34] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#E6E0D6]">
              <div className="flex items-center gap-1.5 flex-wrap">
                {bimViewScope === 'floor' ? (
                  <>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isolateSelectedFloor}
                        onChange={(e) => setIsolateSelectedFloor(e.target.checked)}
                        className="accent-[#B99A65]"
                      />
                      <span>Isolate Floor</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showInteriorLabels}
                        onChange={(e) => setShowInteriorLabels(e.target.checked)}
                        className="accent-[#B99A65]"
                      />
                      <span>Labels</span>
                    </label>
                    <span className="text-[#9BB1A7]">· Click any flat to open interior &amp; drawings</span>
                  </>
                ) : (
                  <>
                    <label className="inline-flex items-center gap-1">
                      <span>Walls</span>
                      <input
                        type="range"
                        min={0.18}
                        max={1}
                        step={0.05}
                        value={interiorWallOpacity}
                        onChange={(e) => setInteriorWallOpacity(Number(e.target.value))}
                        className="w-16 accent-[#B99A65]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showInteriorCeiling}
                        onChange={(e) => setShowInteriorCeiling(e.target.checked)}
                        className="accent-[#B99A65]"
                      />
                      <span>Ceiling</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showInteriorLabels}
                        onChange={(e) => setShowInteriorLabels(e.target.checked)}
                        className="accent-[#B99A65]"
                      />
                      <span>Rooms</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={animateCeilingFans}
                        onChange={(e) => setAnimateCeilingFans(e.target.checked)}
                        className="accent-[#B99A65]"
                      />
                      <span>Fans</span>
                    </label>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'isometric', label: '3D Iso' },
                    { id: 'top', label: 'Top Plan' },
                    { id: 'section', label: 'Cutaway' },
                    ...(bimViewScope === 'flat' ? [{ id: 'interior', label: 'Inside' }] : []),
                  ] as Array<{ id: CameraPreset; label: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCameraPreset(p.id);
                      setPresetTrigger((n) => n + 1);
                    }}
                    className={`px-1.5 py-0.5 rounded border font-semibold cursor-pointer ${
                      cameraPreset === p.id
                        ? 'bg-[#B99A65] text-[#062B23] border-[#B99A65]'
                        : 'bg-[#133A2F] border-[#2C4B42] text-[#E6E0D6] hover:border-[#B99A65]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {cameraPreset === 'walkthrough' && (
            <div className="px-3 py-1 bg-[#0B382D] border-b border-[#1C3D34] text-[11px] text-[#E8C58C] flex items-center justify-between">
              <span>Walkthrough Mode: Use WASD or Arrow Keys to walk at 1.8m eye level · Drag mouse to look around</span>
              <span className="font-mono text-[10px] text-[#9BB1A7]">ESC / Reset to exit</span>
            </div>
          )}

          {measureMode && (
            <div className="px-3 py-1 bg-[#263C34] border-b border-[#B99A65]/50 text-[11px] text-[#F8F5EF] flex items-center justify-between">
              <span>Distance Ruler Active: Click any 2 points on slabs, towers, roads, or ground to measure span in meters.</span>
              <button
                onClick={() => setMeasurePoints([])}
                className="px-2 py-0.5 rounded bg-[#062B23] text-[#E8C58C] text-[10px] font-semibold"
              >
                Clear Points
              </button>
            </div>
          )}

          {/* Section Slice Slider when Section View active */}
          {cameraPreset === 'section' && (
            <div className="px-3 py-1.5 bg-[#121A18] border-b border-[#1C3D34] flex items-center gap-3 text-[11px] text-[#F0ECE3]">
              <span className="flex items-center gap-1 font-semibold text-[#FBBF24] shrink-0">
                <Scissors className="w-3.5 h-3.5" />
                Section Elevation Slice:
              </span>
              <input
                type="range"
                min={0.12}
                max={0.98}
                step={0.02}
                value={sectionCutRatio}
                onChange={(e) => setSectionCutRatio(Number(e.target.value))}
                className="flex-1 accent-[#FBBF24]"
              />
              <span className="font-mono text-[10px]">{Math.round(sectionCutRatio * 100)}% Height</span>
            </div>
          )}

          {/* R3F WebGL Canvas OR Zero-WebGL Universal 3D Compatibility Viewport */}
          <div className="flex-1 min-h-0 relative">
            {useCompatibilityViewport ? (
              <>
                {(webglLostWarning || !webglSupport.supported) && (
                  <div className="px-3 py-1 bg-[#133A2F] border-b border-[#1C3D34] text-[10px] text-[#E8C58C] flex items-center justify-between gap-2">
                    <span>
                      Universal 3D Mode active — full interactive BIM without WebGL driver limits.
                    </span>
                    <button
                      type="button"
                      onClick={retryWebGL}
                      className="px-2 py-0.5 rounded bg-[#062B23] border border-[#B99A65] text-[#E8C58C] font-semibold hover:bg-[#0B382D] shrink-0 cursor-pointer"
                    >
                      Retry WebGL
                    </button>
                  </div>
                )}
                <Software3DBIMViewport
                  config={activeBundle.config}
                  floors={activeFloors}
                  elements={activeElements}
                  activeModel={activeModel}
                  selectedFloorId={selectedFloor?.id || null}
                  selectedElementId={selectedElement?.id || null}
                  explodedGap={explodedGap}
                  isolateSelectedFloor={isolateSelectedFloor}
                  sectionCutActive={cameraPreset === 'section'}
                  sectionCutRatio={sectionCutRatio}
                  cranesCount={activeProject.cranesCount}
                  dayNight={dayNight}
                  buildings={activeBuildings}
                  focusedBuildingCode={focusedBuildingCode}
                  measureMode={measureMode}
                  measurePoints={measurePoints}
                  preset={cameraPreset}
                  presetTrigger={presetTrigger}
                  fitTrigger={fitTrigger}
                  zoomDeltaRequest={zoomDeltaRequest}
                  prefersReducedMotion={prefersReducedMotion}
                  onMeasurePoint={(pt) => {
                    setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
                  }}
                  onSelectBuilding={(bCode) => setFocusedBuildingCode(bCode)}
                  onSelectFloor={handleSelectFloor}
                  onSelectElement={(elId, flId) => syncFormToElement(elId, flId)}
                />
              </>
            ) : (
              <CanvasErrorBoundary
                onError={() => setWebglLostWarning(true)}
                onReset={retryWebGL}
                fallbackRender={() => (
                  <Software3DBIMViewport
                    config={activeBundle.config}
                    floors={activeFloors}
                    elements={activeElements}
                    activeModel={activeModel}
                    selectedFloorId={selectedFloor?.id || null}
                    selectedElementId={selectedElement?.id || null}
                    explodedGap={explodedGap}
                    isolateSelectedFloor={isolateSelectedFloor}
                    sectionCutActive={cameraPreset === 'section'}
                    sectionCutRatio={sectionCutRatio}
                    cranesCount={activeProject.cranesCount}
                    dayNight={dayNight}
                    buildings={activeBuildings}
                    focusedBuildingCode={focusedBuildingCode}
                    measureMode={measureMode}
                    measurePoints={measurePoints}
                    preset={cameraPreset}
                    presetTrigger={presetTrigger}
                    fitTrigger={fitTrigger}
                    zoomDeltaRequest={zoomDeltaRequest}
                    prefersReducedMotion={prefersReducedMotion}
                    onMeasurePoint={(pt) => {
                      setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
                    }}
                    onSelectBuilding={(bCode) => setFocusedBuildingCode(bCode)}
                    onSelectFloor={handleSelectFloor}
                    onSelectElement={(elId, flId) => syncFormToElement(elId, flId)}
                  />
                )}
              >
                <Canvas
                  key={canvasKey}
                  frameloop={isLowPowerMode || prefersReducedMotion ? 'demand' : 'always'}
                  shadows={!isLowPowerMode ? 'percentage' : false}
                  dpr={isLowPowerMode ? 1 : [1, 1.5]}
                  gl={canvasGlConfig}
                  camera={{
                    position: activeBundle.config.isTownship ? [85, 58, 92] : [44, 34, 48],
                    fov: 42,
                    near: 0.5,
                    far: 1600,
                  }}
                  onCreated={({ gl }) => {
                    canvasCleanupRef.current?.();
                    gl.outputColorSpace = THREE.SRGBColorSpace;
                    if (gl.shadowMap) {
                      gl.shadowMap.enabled = !isLowPowerMode;
                      gl.shadowMap.type = THREE.PCFShadowMap;
                      gl.shadowMap.needsUpdate = true;
                    }
                    const canvasEl = gl.domElement;
                    const onLost = (ev: Event) => {
                      ev.preventDefault();
                      setWebglLostWarning(true);
                    };
                    const onRestored = () => {
                      setWebglLostWarning(false);
                    };
                    canvasEl.addEventListener('webglcontextlost', onLost);
                    canvasEl.addEventListener('webglcontextrestored', onRestored);
                    canvasCleanupRef.current = () => {
                      canvasEl.removeEventListener('webglcontextlost', onLost);
                      canvasEl.removeEventListener('webglcontextrestored', onRestored);
                      try {
                        gl.dispose();
                        gl.forceContextLoss?.();
                      } catch {
                        // ignore dispose errors on older WebGL drivers
                      }
                    };
                  }}
                >
                  <StudioEnvironment
                    isSoftwareGl={isSoftwareGl}
                    isLegacyGpu={isLegacyGpu}
                    supportsPmrem={webglSupport.supportsPmrem}
                    footprintWidth={activeBundle.config.isTownship ? 140 : activeBundle.config.footprintWidthM}
                    footprintDepth={activeBundle.config.isTownship ? 110 : activeBundle.config.footprintDepthM}
                    maxHeight={maxY - minY}
                    dayNight={dayNight}
                  />
                  {(bimViewScope === 'building' || (bimViewScope === 'floor' && !isolateSelectedFloor)) && (
                    <BuildingModel3D
                      config={activeBundle.config}
                      floors={activeFloors}
                      elements={activeElements}
                      activeModel={activeModel}
                      selectedFloorId={selectedFloor?.id || null}
                      selectedElementId={selectedElement?.id || null}
                      explodedGap={bimViewScope === 'floor' ? 0 : explodedGap}
                      isolateSelectedFloor={bimViewScope === 'floor' ? false : isolateSelectedFloor}
                      sectionCutActive={bimViewScope === 'building' && cameraPreset === 'section'}
                      sectionCutRatio={sectionCutRatio}
                      cranesCount={bimViewScope === 'building' ? activeProject.cranesCount : 0}
                      isSoftwareGl={isSoftwareGl}
                      isLegacyGpu={isLegacyGpu}
                      prefersReducedMotion={prefersReducedMotion}
                      dayNight={dayNight}
                      buildings={activeBuildings}
                      focusedBuildingCode={focusedBuildingCode}
                      measureMode={measureMode}
                      measurePoints={measurePoints}
                      onMeasurePoint={(pt) => {
                        setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
                      }}
                      onSelectBuilding={(bCode) => setFocusedBuildingCode(bCode)}
                      onSelectFloor={handleSelectFloor}
                      onSelectElement={(elId, flId) => syncFormToElement(elId, flId)}
                    />
                  )}
                  {bimViewScope === 'floor' && activeFloorLayout && (
                    <FloorInterior3D
                      layout={activeFloorLayout}
                      selectedFlatId={activeFlat?.id || null}
                      activeLayers={activeMEPEALayers}
                      showRoomLabels={showInteriorLabels}
                      onSelectFlat={enterFlatInterior}
                    />
                  )}
                  {bimViewScope === 'flat' && activeFlat && selectedFloor && (
                    <FlatInterior3D
                      flat={activeFlat}
                      elevationMeters={selectedFloor.elevationMeters}
                      components={activeFlatMergedComponents}
                      activeLayers={activeMEPEALayers}
                      selectedComponentId={selectedMEPEAComponent?.id || null}
                      wallOpacity={interiorWallOpacity}
                      showCeiling={showInteriorCeiling}
                      showRoomLabels={showInteriorLabels}
                      animateFans={animateCeilingFans}
                      sectionCutActive={cameraPreset === 'section'}
                      sectionCutRatio={sectionCutRatio}
                      prefersReducedMotion={prefersReducedMotion}
                      onSelectComponent={(c) => {
                        setSelectedMEPEAComponent(c);
                        setRightTab('flat');
                      }}
                    />
                  )}
                  <CameraRig3D
                    preset={cameraPreset}
                    presetTrigger={presetTrigger}
                    fitTrigger={fitTrigger}
                    zoomDeltaRequest={zoomDeltaRequest}
                    buildingBounds={{
                      width: activeBundle.config.isTownship ? 120 : activeBundle.config.footprintWidthM,
                      depth: activeBundle.config.isTownship ? 95 : activeBundle.config.footprintDepthM,
                      minY,
                      maxY,
                    }}
                    selectedFloorElevation={selectedFloor ? selectedFloor.elevationMeters : null}
                    selectedFloorHeight={selectedFloor?.heightMeters || activeBundle.config.floorHeightM}
                    explodedGap={explodedGap}
                    totalFloorsCount={activeFloors.length}
                    isSoftwareGl={isLowPowerMode}
                    prefersReducedMotion={prefersReducedMotion}
                    focusTarget={cameraFocusTarget}
                  />
                </Canvas>
              </CanvasErrorBoundary>
            )}
          </div>

          {/* Bottom 5-State Legend Bar (Solid opaque bar, NO backdrop-blur) */}
          <div className="px-3 py-2 bg-[#061814] border-t border-[#1C3D34] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#C4D2CB]">
            <div className="flex flex-wrap items-center gap-3">
              {(['Completed', 'In Progress', 'Not Started', 'Delayed', 'Critical'] as const).map(
                (stKey) => (
                  <span key={stKey} className="inline-flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: BIM_STATUS_COLORS[stKey].hex }}
                      className="w-2.5 h-2.5 rounded-xs inline-block"
                    />
                    <span>{BIM_STATUS_COLORS[stKey].label}</span>
                  </span>
                )
              )}
            </div>
            <div className="font-mono text-[#E8C58C] truncate">
              {selectedFloor ? `${selectedFloor.name} (${selectedFloor.completionPct}%)` : 'Click building to inspect'}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Floor/Element Inspector, Progress Update, SAMS AI, Dashboard & BIM Upload */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl flex flex-col overflow-hidden max-h-[600px]">
          <div className="flex items-center gap-1 px-2.5 py-2 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34]">
            <button
              onClick={() => setRightTab('inspector')}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded text-[10px] font-semibold transition-colors ${
                rightTab === 'inspector'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Inspect</span>
            </button>
            <button
              onClick={() => setRightTab('flat')}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded text-[10px] font-semibold transition-colors ${
                rightTab === 'flat'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Flat MEPEA</span>
            </button>
            <button
              onClick={() => setRightTab('ai')}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded text-[10px] font-semibold transition-colors ${
                rightTab === 'ai'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
            <button
              onClick={() => setRightTab('dashboard')}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded text-[10px] font-semibold transition-colors ${
                rightTab === 'dashboard'
                  ? 'bg-[#062B23] text-white'
                  : 'text-[#718078] dark:text-[#9BB1A7] hover:bg-white/60 dark:hover:bg-[#0D2620]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Specs</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {rightTab === 'flat' && activeBundle && selectedFloor && activeFloorLayout && activeFlat && (
              <FlatDrawingsAndBOQPanel
                projectId={activeProject.id}
                config={activeBundle.config}
                allFloors={activeFloors}
                activeFloor={selectedFloor}
                floorLayout={activeFloorLayout}
                activeFlat={activeFlat}
                allDrawings={flatDrawings}
                componentStatuses={flatComponentStatuses}
                activeLayers={activeMEPEALayers}
                selectedComponent={selectedMEPEAComponent}
                onToggleLayer={(layer) =>
                  setActiveMEPEALayers((prev) => ({ ...prev, [layer]: !prev[layer] }))
                }
                onSoloLayer={(layer) =>
                  setActiveMEPEALayers({
                    A: layer === 'A',
                    M: layer === 'M',
                    E: layer === 'E',
                    P: layer === 'P',
                    E2: layer === 'E2',
                  })
                }
                onSetAllLayers={(on) =>
                  setActiveMEPEALayers({ A: on, M: on, E: on, P: on, E2: on })
                }
                onDrawingAdded={(drw) =>
                  setFlatDrawings((prev) => [drw, ...prev.filter((x) => x.id !== drw.id)])
                }
                onDrawingDeleted={(drwId) =>
                  setFlatDrawings((prev) => prev.filter((x) => x.id !== drwId))
                }
                onUpdateComponentStatus={handleUpdateFlatComponentStatus}
                onSelectComponent={(c) => setSelectedMEPEAComponent(c)}
              />
            )}
            {rightTab === 'inspector' && (
              <>
                {/* Selected Floor Trade Breakdown */}
                {selectedFloor && (
                  <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                          Selected Floor Breakdown
                        </div>
                        <div className="text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                          {selectedFloor.name}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${BIM_STATUS_COLORS[selectedFloor.status].bgClass} ${BIM_STATUS_COLORS[selectedFloor.status].textClass} ${BIM_STATUS_COLORS[selectedFloor.status].borderClass}`}
                      >
                        {selectedFloor.completionPct}%
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                      {[
                        ['Slab', selectedFloor.slabProgress],
                        ['Columns', selectedFloor.columnProgress],
                        ['Beams', selectedFloor.beamProgress],
                        ['Walls', selectedFloor.wallProgress],
                        ['Electrical', selectedFloor.electricalProgress],
                        ['Plumbing', selectedFloor.plumbingProgress],
                        ['Flooring', selectedFloor.flooringProgress],
                        ['Finishing', selectedFloor.finishingProgress],
                      ].map(([lbl, pct]) => (
                        <div
                          key={lbl as string}
                          className="p-1.5 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/70 dark:border-[#1C3D34]"
                        >
                          <div className="text-[#718078] dark:text-[#9BB1A7]">{lbl}</div>
                          <div className="font-mono font-bold text-[#26352F] dark:text-[#F0ECE3]">
                            {pct}%
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-[#718078] dark:text-[#9BB1A7] pt-1 border-t border-[#E8DFD2]/60 dark:border-[#1C3D34]">
                      <div>Contractor: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{selectedFloor.assignedContractor}</strong></div>
                      <div>Workforce: <strong className="font-mono text-[#26352F] dark:text-[#F0ECE3]">{selectedFloor.workforceCount} workforce</strong></div>
                      <div>Planned End: <strong className="font-mono text-[#26352F] dark:text-[#F0ECE3]">{selectedFloor.plannedCompletionDate}</strong></div>
                      <div>Pending Acts: <strong className="font-mono text-[#26352F] dark:text-[#F0ECE3]">{selectedFloor.pendingActivitiesCount}</strong></div>
                    </div>
                  </div>
                )}

                {/* Floor Elements Selector + Live Progress Update Form */}
                <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                    Update Element Progress (Weighted Live Sync)
                  </div>

                  <select
                    value={selectedElement?.id || ''}
                    onChange={(e) => syncFormToElement(e.target.value, selectedFloor?.id)}
                    className="w-full px-2.5 py-1.5 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] text-xs font-medium"
                  >
                    {floorElements.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.category}: {el.name} ({el.progressPct}% · Wt {el.weightQty})
                      </option>
                    ))}
                  </select>

                  {selectedElement && (
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        <span>Measured Qty: <strong className="font-mono text-[#26352F] dark:text-[#F0ECE3]">{selectedElement.completedQty}/{selectedElement.plannedQty} {selectedElement.unit}</strong></span>
                        <span>Weight: <strong className="font-mono">{selectedElement.weightQty}</strong></span>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-semibold mb-1">
                          <span>Completion Percentage</span>
                          <span className="font-mono">{editProgressPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={editProgressPct}
                          onChange={(e) => setEditProgressPct(Number(e.target.value))}
                          className="w-full accent-[#062B23]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold mb-1">Delay Days</label>
                          <input
                            type="number"
                            min={0}
                            max={180}
                            value={editDelayDays}
                            onChange={(e) => setEditDelayDays(Number(e.target.value))}
                            className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                          />
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#B91C1C] dark:text-[#DC5555] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editCritical}
                              onChange={(e) => setEditCritical(e.target.checked)}
                              className="accent-[#EF4444]"
                            />
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Critical Issue
                          </label>
                        </div>
                      </div>

                      {editCritical && (
                        <input
                          type="text"
                          value={editCriticalNote}
                          onChange={(e) => setEditCriticalNote(e.target.value)}
                          placeholder="Describe critical hold (e.g. IS 516 cube hold / NCR)"
                          className="w-full px-2.5 py-1.5 rounded border border-[#EF4444]/50 bg-white dark:bg-[#0B221D] text-[11px]"
                        />
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold mb-1">Updated By</label>
                          <input
                            type="text"
                            value={editUpdatedBy}
                            onChange={(e) => setEditUpdatedBy(e.target.value)}
                            className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold mb-1">Evidence Ref</label>
                          <input
                            type="text"
                            value={editEvidence}
                            onChange={(e) => setEditEvidence(e.target.value)}
                            className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D] text-[11px]"
                          />
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          pushUndoSnapshot();
                          updateElementProgress(activeProject.id, selectedElement.id, {
                            progressPct: editProgressPct,
                            delayDays: editDelayDays,
                            hasCriticalIssue: editCritical,
                            criticalIssueNote: editCriticalNote,
                            updatedBy: editUpdatedBy,
                            supportingEvidence: editEvidence,
                          });
                          setSaveFeedback(`Updated ${selectedElement.name} to ${editProgressPct}%`);
                          setTimeout(() => setSaveFeedback(null), 3000);
                        }}
                        className="w-full py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white font-semibold transition-colors"
                      >
                        Save Progress &amp; Update 3D Twin
                      </button>

                      {saveFeedback && (
                        <div className="text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80] text-center">
                          {saveFeedback}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Linked Project Tasks for Selected Floor / Building */}
                <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                      Linked Tasks ({activeTasks.length})
                    </span>
                    <button
                      onClick={() => setWorkspaceCenterMode('tasks')}
                      className="text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline"
                    >
                      Open Scheduler →
                    </button>
                  </div>
                  {activeTasks.slice(0, 4).map((t) => (
                    <div
                      key={t.id}
                      className="p-2 rounded bg-white dark:bg-[#0B221D] border border-[#E8DFD2]/80 dark:border-[#1C3D34] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{t.title}</div>
                        <div className="text-[10px] text-[#718078]">
                          {t.buildingId || 'Site'} · {t.assignedEmployee} · Due {t.dueDate}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-semibold shrink-0 text-[#B99A65]">
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {rightTab === 'ai' && (
              <SamsConstructionIntelligencePanel
                project={activeProject}
                bundle={activeBundle}
                dprs={dprs.filter((d) => d.projectId === activeProject.id)}
                equipmentLogs={equipmentLogs.filter((e) => e.projectId === activeProject.id)}
                mrs={mrs.filter((m) => m.projectId === activeProject.id)}
                ncrs={ncrs.filter((n) => n.projectId === activeProject.id)}
                wirs={wirs.filter((w) => w.projectId === activeProject.id)}
                ptws={ptws.filter((p) => p.projectId === activeProject.id)}
                raBills={raBills.filter((r) => r.projectId === activeProject.id)}
                approvals={panrcmApprovals.filter((a) => a.projectId === activeProject.id)}
                onSetApprovalState={(key, st) =>
                  setRecommendationApproval(activeProject.id, key, st)
                }
              />
            )}

            {rightTab === 'dashboard' && (
              <div className="space-y-3">
                {/* Separated Physical vs Schedule vs Budget Metrics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Physical (Wt)</div>
                    <div className="font-mono text-sm font-bold text-[#22C55E]">{weightedPhysicalPct}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Schedule Time</div>
                    <div className="font-mono text-sm font-bold text-[#3B82F6]">{scheduleElapsedPct}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34]">
                    <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">Budget Spend</div>
                    <div className="font-mono text-sm font-bold text-[#D97706]">{budgetUtilizedPct}%</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] flex justify-between">
                  <span>Baseline: <strong>{formatCrores(activeProject.baselineBudget)}</strong></span>
                  <span>Actual: <strong>{formatCrores(activeProject.actualCost)}</strong></span>
                </div>

                {/* Parametric Building Configuration */}
                <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                    Parametric Building Configurator (Conceptual)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] mb-1">Building Type</label>
                      <select
                        value={activeBundle.config.buildingType}
                        onChange={(e) =>
                          updateProject3DConfig(activeProject.id, {
                            buildingType: e.target.value as BuildingType,
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                      >
                        {BUILDING_TYPES.map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1">Floors / Basements</label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={activeBundle.config.totalFloors}
                          onChange={(e) =>
                            updateProject3DConfig(activeProject.id, {
                              totalFloors: Math.max(1, Number(e.target.value)),
                            })
                          }
                          className="w-1/2 px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                        />
                        <input
                          type="number"
                          min={0}
                          max={4}
                          value={activeBundle.config.basements}
                          onChange={(e) =>
                            updateProject3DConfig(activeProject.id, {
                              basements: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className="w-1/2 px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1">Width (m)</label>
                      <input
                        type="number"
                        min={10}
                        max={80}
                        value={activeBundle.config.footprintWidthM}
                        onChange={(e) =>
                          updateProject3DConfig(activeProject.id, {
                            footprintWidthM: Math.max(10, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1">Depth (m)</label>
                      <input
                        type="number"
                        min={10}
                        max={80}
                        value={activeBundle.config.footprintDepthM}
                        onChange={(e) =>
                          updateProject3DConfig(activeProject.id, {
                            footprintDepthM: Math.max(10, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2 py-1 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                      />
                    </div>
                  </div>
                </div>

                {/* Upload GLB / GLTF / IFC BIM Model + Version History + Element Mapping */}
                <div className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#192421] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                      BIM Upload &amp; Model Versions
                    </span>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#062B23] text-white text-[11px] font-semibold hover:bg-[#0B382D]"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      Upload GLB/GLTF/IFC
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".glb,.gltf,.ifc"
                      onChange={handleBIMUpload}
                      className="hidden"
                    />
                  </div>

                  {uploadNotice && (
                    <div
                      className={`p-2 rounded border text-[11px] ${
                        uploadNotice.isError
                          ? 'bg-[#DC5555]/10 border-[#DC5555]/40 text-[#B91C1C] dark:text-[#FCA5A5]'
                          : 'bg-[#22C55E]/10 border-[#22C55E]/40 text-[#15803D] dark:text-[#4ADE80]'
                      }`}
                    >
                      {uploadNotice.text}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {activeBundle.modelVersions.map((ver) => (
                      <div
                        key={ver.id}
                        onClick={() => switchProjectBIMModelVersion(activeProject.id, ver.id)}
                        className={`p-2 rounded border cursor-pointer ${
                          ver.id === activeBundle.config.activeModelId
                            ? 'bg-white dark:bg-[#0B221D] border-[#062B23] dark:border-[#E8C58C]'
                            : 'border-[#E8DFD2] dark:border-[#1C3D34] opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className="truncate">{ver.version} · {ver.fileName}</span>
                          <span className="font-mono text-[10px]">{ver.format}</span>
                        </div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                          {ver.notes}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Element Mapping Preview (Links BIM Mesh/GUID -> ERP Building Element) */}
                  {activeModel && Object.keys(activeModel.elementMapping).length > 0 && (
                    <div className="pt-2 border-t border-[#E8DFD2] dark:border-[#1C3D34] space-y-1.5">
                      <div className="text-[10px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
                        BIM Mesh / GUID Mapping (First 4 Bindings)
                      </div>
                      {Object.entries(activeModel.elementMapping)
                        .slice(0, 4)
                        .map(([meshKey, elId]) => (
                          <div key={meshKey} className="flex items-center gap-1.5 text-[10px]">
                            <span className="font-mono truncate w-1/2 text-[#26352F] dark:text-[#F0ECE3]">
                              {meshKey}
                            </span>
                            <select
                              value={elId}
                              onChange={(e) =>
                                mapBIMElementToTarget(
                                  activeProject.id,
                                  activeModel.id,
                                  meshKey,
                                  e.target.value
                                )
                              }
                              className="w-1/2 px-1.5 py-0.5 rounded border border-[#D4C7B5] dark:border-[#1C3D34] bg-white dark:bg-[#0B221D]"
                            >
                              {activeElements.slice(0, 30).map((el) => (
                                <option key={el.id} value={el.id}>
                                  {el.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* BOTTOM PANEL: Interactive Gantt Timeline, Progress Audit History & Snapshots */}
      <ProjectGanttBottomPanel
        project={activeProject}
        phases={activePhases}
        activities={activeActivities}
        progressHistory={activeBundle.progressHistory}
        snapshots={activeSnapshots}
        selectedPhaseNumber={selectedPhaseNo}
        collapsed={bottomCollapsed}
        onToggleCollapse={() => setBottomCollapsed((c) => !c)}
        onSelectPhase={(phNo) => setSelectedPhaseNo(phNo)}
        onSelectFloor={(flId) => handleSelectFloor(flId)}
        onApproveRecord={(recId, st) => approveProgressRecord(activeProject.id, recId, st)}
        onCaptureSnapshot={async () => {
          const buildingStates: Record<string, number> = {};
          activeBuildings.forEach((b) => {
            buildingStates[b.buildingCode] = b.progressPct;
          });
          const floorStates: Record<string, number> = {};
          activeFloors.forEach((fl) => {
            floorStates[fl.id] = fl.completionPct;
          });
          await createBimSnapshot(activeProject.id, {
            snapshotLabel: `Snapshot · ${new Date().toISOString().slice(0, 10)} (${weightedPhysicalPct}%)`,
            overallPct: weightedPhysicalPct,
            plannedPct: scheduleElapsedPct,
            buildingStates,
            floorStates,
            notes: focusedBuildingCode ? `Focused ${focusedBuildingCode}` : 'Full site snapshot',
          });
        }}
      />

      {showDrawingTo3DModal && activeProject && (
        <DrawingTo3DModal
          project={activeProject}
          nextVersionNumber={`v${activeBundle.modelVersions.length + 1}.0`}
          onClose={() => setShowDrawingTo3DModal(false)}
          onSaveGeneratedModel={async (modelVersion, sourceFile) => {
            uploadProjectBIMModel(activeProject.id, modelVersion);
            if (sourceFile) {
              await uploadProjectDocs(activeProject.id, [sourceFile], {
                category: 'Architectural Drawing',
              });
            }
          }}
        />
      )}
    </div>
  );
};
