import React, {useMemo, useState} from 'react';
import {motion} from 'framer-motion';
import {GitBranch, Loader2, RefreshCw, ZoomIn, ZoomOut} from 'lucide-react';
import type {MindMapData} from '../types';
import {getBranchHex} from '../lib/colors';

interface MindMapViewProps {
  data: MindMapData | null;
  loading: boolean;
  onGenerate: () => void;
  hasContent: boolean;
}

interface SelectedNode {
  label: string;
  detail: string;
  color: string;
}

export const MindMapView: React.FC<MindMapViewProps> = ({
  data,
  loading,
  onGenerate,
  hasContent,
}) => {
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<SelectedNode | null>(null);

  const layout = useMemo(() => {
    if (!data) return null;
    const width = 920;
    const height = 580;
    const cx = width / 2;
    const cy = height / 2;
    const branches = data.branches.slice(0, 6);
    const count = Math.max(branches.length, 1);

    const nodes = branches.map((b, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const rx = Math.cos(angle) * 215;
      const ry = Math.sin(angle) * 165;
      const bx = cx + rx;
      const by = cy + ry;
      const hex = getBranchHex(b.color);
      const children = (b.children || []).slice(0, 3);
      const spread = 0.42;

      const childNodes = children.map((c, j) => {
        const offset = children.length === 1 ? 0 : (j - (children.length - 1) / 2) * spread;
        const cAngle = angle + offset;
        const dist = 128;
        return {
          ...c,
          x: Math.max(85, Math.min(width - 85, bx + Math.cos(cAngle) * dist)),
          y: Math.max(46, Math.min(height - 46, by + Math.sin(cAngle) * (dist * 0.72))),
          hex,
        };
      });

      return {
        ...b,
        x: bx,
        y: by,
        hex,
        children: childNodes,
      };
    });

    return {width, height, cx, cy, nodes};
  }, [data]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-sky-500" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Mapping concepts and connections...
        </p>
      </div>
    );
  }

  if (!data || !layout) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-4">
          <GitBranch className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Visual Mind Map
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xs">
          Turn your note into an interactive color-coded map of core topics and supporting ideas.
        </p>
        <button
          type="button"
          disabled={!hasContent}
          onClick={onGenerate}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
        >
          Generate Mind Map
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {data.branches.length} branches · tap any node for details
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out mind map"
            className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono tabular-nums text-xs text-slate-500 w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in mind map"
            className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGenerate}
            className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rebuild</span>
          </button>
        </div>
      </div>

      <div className="relative overflow-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1326] min-h-[360px] max-h-[520px]">
        <div
          style={{
            width: `${layout.width * zoom}px`,
            height: `${layout.height * zoom}px`,
          }}
          className="relative mx-auto transition-all duration-150"
        >
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full h-full select-none"
          >
            {/* Connections: root -> branches */}
            {layout.nodes.map((branch, i) => (
              <g key={`links-${i}`}>
                <path
                  d={`M ${layout.cx} ${layout.cy} C ${(layout.cx + branch.x) / 2} ${layout.cy}, ${(layout.cx + branch.x) / 2} ${branch.y}, ${branch.x} ${branch.y}`}
                  fill="none"
                  stroke={branch.hex}
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {branch.children.map((child, j) => (
                  <path
                    key={`clink-${i}-${j}`}
                    d={`M ${branch.x} ${branch.y} Q ${(branch.x + child.x) / 2} ${branch.y}, ${child.x} ${child.y}`}
                    fill="none"
                    stroke={branch.hex}
                    strokeOpacity="0.3"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ))}
              </g>
            ))}

            {/* Child nodes */}
            {layout.nodes.map((branch, i) =>
              branch.children.map((child, j) => (
                <motion.g
                  key={`child-${i}-${j}`}
                  initial={{opacity: 0, scale: 0.85}}
                  animate={{opacity: 1, scale: 1}}
                  transition={{delay: 0.12 + i * 0.04 + j * 0.02, duration: 0.28}}
                  onClick={() =>
                    setSelected({label: child.label, detail: child.detail, color: child.hex})
                  }
                  className="cursor-pointer"
                >
                  <rect
                    x={child.x - 68}
                    y={child.y - 18}
                    width={136}
                    height={36}
                    rx={12}
                    fill="currentColor"
                    className="text-white dark:text-[#16203A]"
                    stroke={child.hex}
                    strokeWidth="1.5"
                    strokeOpacity="0.55"
                  />
                  <text
                    x={child.x}
                    y={child.y + 4}
                    textAnchor="middle"
                    fill="currentColor"
                    className="text-[11px] font-medium text-slate-800 dark:text-slate-100"
                  >
                    {child.label.length > 20 ? `${child.label.slice(0, 19)}…` : child.label}
                  </text>
                </motion.g>
              ))
            )}

            {/* Primary branch nodes */}
            {layout.nodes.map((branch, i) => (
              <motion.g
                key={`branch-${i}`}
                initial={{opacity: 0, scale: 0.8}}
                animate={{opacity: 1, scale: 1}}
                transition={{delay: i * 0.05, duration: 0.3}}
                onClick={() =>
                  setSelected({label: branch.label, detail: branch.detail, color: branch.hex})
                }
                className="cursor-pointer"
              >
                <rect
                  x={branch.x - 76}
                  y={branch.y - 22}
                  width={152}
                  height={44}
                  rx={14}
                  fill={branch.hex}
                />
                <text
                  x={branch.x}
                  y={branch.y + 5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  className="text-[12px] font-semibold"
                >
                  {branch.label.length > 19 ? `${branch.label.slice(0, 18)}…` : branch.label}
                </text>
              </motion.g>
            ))}

            {/* Root node */}
            <motion.g
              initial={{opacity: 0, scale: 0.75}}
              animate={{opacity: 1, scale: 1}}
              transition={{duration: 0.32}}
              onClick={() =>
                setSelected({
                  label: data.rootLabel,
                  detail: 'Central topic generated from your active note.',
                  color: '#4F46E5',
                })
              }
              className="cursor-pointer"
            >
              <rect
                x={layout.cx - 94}
                y={layout.cy - 28}
                width={188}
                height={56}
                rx={18}
                fill="#1E1B4B"
                stroke="#6366F1"
                strokeWidth="2.5"
              />
              <text
                x={layout.cx}
                y={layout.cy + 5}
                textAnchor="middle"
                fill="#FFFFFF"
                className="text-[13px] font-bold"
              >
                {data.rootLabel.length > 22 ? `${data.rootLabel.slice(0, 21)}…` : data.rootLabel}
              </text>
            </motion.g>
          </svg>
        </div>
      </div>

      {selected && (
        <motion.div
          initial={{opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-4"
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{backgroundColor: selected.color}}
            />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {selected.label}
            </h4>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {selected.detail}
          </p>
        </motion.div>
      )}
    </div>
  );
};
