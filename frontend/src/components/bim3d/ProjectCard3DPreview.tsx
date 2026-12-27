import React, { useEffect, useState } from 'react';
import { Pause, Play, Maximize2, Upload } from 'lucide-react';
import { Project } from '../../types/erp';
import { ProjectBIMBundle } from '../../types/bim3d';
import { BIM_STATUS_COLORS } from '../../utils/bimAnalytics';
import { SoftwareCard3DCanvas } from './Software3DBIMViewport';
import { usePrefersReducedMotion } from './useBimRuntime';

interface ProjectCard3DPreviewProps {
  project: Project;
  bundle: ProjectBIMBundle;
  weightedPct: number;
  healthColorHex: string;
  onOpenViewer: () => void;
  onOpenDrawingUpload?: () => void;
}

export const ProjectCard3DPreview: React.FC<ProjectCard3DPreviewProps> = ({
  project,
  bundle,
  weightedPct,
  healthColorHex,
  onOpenViewer,
  onOpenDrawingUpload,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [playing, setPlaying] = useState(() => !prefersReducedMotion);

  useEffect(() => {
    setPlaying(!prefersReducedMotion);
  }, [prefersReducedMotion]);

  const isTownship =
    Boolean(project.isTownship) ||
    bundle.config.buildingType === 'Township' ||
    (project.numBuildings ?? 1) >= 3;

  const activeModel = bundle.modelVersions.find((m) => m.id === bundle.config.activeModelId);
  const hasRealModel = Boolean(activeModel && !activeModel.isConceptual);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onOpenViewer();
      }}
      className="relative h-48 bg-[#061E18] border-b border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden cursor-pointer group/preview"
    >
      {/* Zero-WebGL 3D Isometric Preview: renders unlimited cards simultaneously on any OS without exhausting GPU WebGL contexts */}
      <SoftwareCard3DCanvas
        isTownship={isTownship}
        floors={bundle.config.totalFloors}
        progressPct={weightedPct}
        buildingType={bundle.config.buildingType}
        playing={playing}
        accentHex={healthColorHex || BIM_STATUS_COLORS['In Progress'].hex}
      />

      {/* Top Left Overlay Label (Solid, NO backdrop-blur) */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        <span className="px-2 py-0.5 rounded bg-[#062B23] border border-[#B99A65]/50 text-[10px] font-semibold text-[#F8F5EF]">
          {isTownship ? '3D Township Masterplan' : `3D ${bundle.config.buildingType} Twin`}
        </span>
        {project.isIllustrative && (
          <span className="px-2 py-0.5 rounded bg-[#B99A65] text-[10px] font-bold text-[#062B23]">
            Illustrative Demo
          </span>
        )}
      </div>

      {/* Top Right Animation Controls */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPlaying((p) => !p);
          }}
          title={playing ? 'Pause 3D Rotation' : 'Resume 3D Rotation'}
          className="p-1.5 rounded bg-[#062B23] border border-[#2C4B42] hover:border-[#E8C58C] text-[#F8F5EF] transition-colors"
        >
          {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenViewer();
          }}
          title="Open Full 3D BIM Workspace"
          className="p-1.5 rounded bg-[#062B23] border border-[#2C4B42] hover:border-[#E8C58C] text-[#E8C58C] transition-colors"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>

      {/* Bottom Preview Bar */}
      <div className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-[#061814] border-t border-[#1C3D34] flex items-center justify-between text-[10px] text-[#C4D2CB]">
        <span className="truncate">
          {hasRealModel ? `Model: ${activeModel?.fileName}` : 'Parametric 3D Twin · Click to Launch Viewer'}
        </span>
        {!hasRealModel && onOpenDrawingUpload && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDrawingUpload();
            }}
            className="inline-flex items-center gap-1 text-[#E8C58C] hover:underline font-semibold shrink-0 ml-2"
          >
            <Upload className="w-3 h-3" />
            Generate from Drawing
          </button>
        )}
      </div>
    </div>
  );
};
