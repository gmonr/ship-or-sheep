"use client";

import React from "react";
import {
  ENGLISH_VOWEL_TARGETS,
  SPANISH_ANCHORS,
  VowelTarget,
} from "@/data/vowels";

interface VowelSpaceChartProps {
  selectedId: string;
  compareId?: string;
  onSelectVowel: (vowel: VowelTarget) => void;
  livePoint?: { nx: number; ny: number; voiced: boolean } | null;
  trail?: Array<{ nx: number; ny: number }>;
  inZone?: boolean;
  showAll14?: boolean;
}

const WIDTH = 360;
const HEIGHT = 280;
const PAD_L = 36;
const PAD_R = 24;
const PAD_T = 26;
const PAD_B = 30;

/**
 * Standard IPA Vowel Quadrilateral Orientation:
 * Left = Front (high F2, nx = 1.0), Right = Back (low F2, nx = 0.0)
 * Top = High / Closed (low F1, ny = 0.0), Bottom = Low / Open (high F1, ny = 1.0)
 */
function toSvg(nx: number, ny: number): { x: number; y: number } {
  const plotW = WIDTH - PAD_L - PAD_R;
  const plotH = HEIGHT - PAD_T - PAD_B;
  const x = PAD_L + (1 - nx) * plotW;
  const y = PAD_T + ny * plotH;
  return { x, y };
}

export function VowelSpaceChart({
  selectedId,
  compareId,
  onSelectVowel,
  livePoint,
  trail = [],
  inZone = false,
  showAll14 = true,
}: VowelSpaceChartProps) {
  const plotW = WIDTH - PAD_L - PAD_R;
  const plotH = HEIGHT - PAD_T - PAD_B;

  const spanishPoly = SPANISH_ANCHORS.map((a) => {
    const p = toSvg(a.nx, a.ny);
    return `${p.x},${p.y}`;
  }).join(" ");

  const visibleTargets = showAll14
    ? ENGLISH_VOWEL_TARGETS
    : ENGLISH_VOWEL_TARGETS.filter(
        (v) => v.id === selectedId || v.id === compareId
      );

  const liveSvg =
    livePoint && livePoint.voiced ? toSvg(livePoint.nx, livePoint.ny) : null;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[#E5DAC9] bg-[#FAF6F0]">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label="2D F1 and F2 Vowel Space Chart comparing 5 Spanish anchors to 14 General American English target zones"
      >
        {/* Subtle quadrant guides */}
        <line
          x1={PAD_L + plotW * 0.5}
          y1={PAD_T}
          x2={PAD_L + plotW * 0.5}
          y2={HEIGHT - PAD_B}
          stroke="#E5DAC9"
          strokeDasharray="3 4"
        />
        <line
          x1={PAD_L}
          y1={PAD_T + plotH * 0.5}
          x2={WIDTH - PAD_R}
          y2={PAD_T + plotH * 0.5}
          stroke="#E5DAC9"
          strokeDasharray="3 4"
        />

        {/* Axis labels */}
        <text x={PAD_L} y={14} fontSize="9.5" fill="#78716C" fontWeight="600">
          FRONT (High F2)
        </text>
        <text
          x={WIDTH - PAD_R}
          y={14}
          fontSize="9.5"
          fill="#78716C"
          fontWeight="600"
          textAnchor="end"
        >
          BACK (Low F2)
        </text>
        <text
          x={12}
          y={PAD_T + 14}
          fontSize="9"
          fill="#78716C"
          fontWeight="600"
          transform={`rotate(-90 12 ${PAD_T + 14})`}
          textAnchor="end"
        >
          HIGH
        </text>
        <text
          x={12}
          y={HEIGHT - PAD_B - 4}
          fontSize="9"
          fill="#78716C"
          fontWeight="600"
          transform={`rotate(-90 12 ${HEIGHT - PAD_B - 4})`}
        >
          LOW (Open Jaw)
        </text>

        {/* 5 Spanish Vowel Polygon Anchor */}
        <polygon
          points={spanishPoly}
          fill="#D4C4AE"
          fillOpacity="0.14"
          stroke="#A89882"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* 5 Spanish Anchor Diamonds */}
        {SPANISH_ANCHORS.map((anchor) => {
          const p = toSvg(anchor.nx, anchor.ny);
          return (
            <g key={anchor.id} opacity={0.75}>
              <polygon
                points={`${p.x},${p.y - 4.5} ${p.x + 4.5},${p.y} ${p.x},${p.y + 4.5} ${p.x - 4.5},${p.y}`}
                fill="#FFFDF9"
                stroke="#8C7B65"
                strokeWidth="1.3"
              />
              <text
                x={p.x}
                y={p.y + 13}
                fontSize="8.5"
                fill="#78716C"
                textAnchor="middle"
                fontWeight="600"
              >
                ES {anchor.id}
              </text>
            </g>
          );
        })}

        {/* 14 General American English Vowel Target Ellipses */}
        {visibleTargets.map((target) => {
          const p = toSvg(target.nx, target.ny);
          const rx = target.rx * plotW;
          const ry = target.ry * plotH;
          const isSelected = target.id === selectedId;
          const isCompare = target.id === compareId;

          const fill = isSelected
            ? inZone
              ? "#2E7D5B"
              : "#0F5C6E"
            : isCompare
              ? "#D95D39"
              : "#8C7B65";

          return (
            <g
              key={target.id}
              onClick={() => onSelectVowel(target)}
              className="cursor-pointer"
            >
              <ellipse
                cx={p.x}
                cy={p.y}
                rx={isSelected || isCompare ? rx : rx * 0.62}
                ry={isSelected || isCompare ? ry : ry * 0.62}
                fill={fill}
                fillOpacity={isSelected ? (inZone ? 0.28 : 0.18) : isCompare ? 0.14 : 0.08}
                stroke={fill}
                strokeWidth={isSelected ? 2.2 : isCompare ? 1.6 : 1}
                strokeOpacity={isSelected ? 0.95 : isCompare ? 0.75 : 0.35}
              />
              <text
                x={p.x}
                y={p.y + 3.5}
                fontSize={isSelected || isCompare ? "11.5" : "9.5"}
                fontWeight={isSelected || isCompare ? "700" : "600"}
                fill={isSelected ? (inZone ? "#1E593F" : "#0F5C6E") : isCompare ? "#B64424" : "#57534E"}
                textAnchor="middle"
                className="font-ipa"
              >
                {target.ipa.replace(/\//g, "")}
              </text>
            </g>
          );
        })}

        {/* Live Comet Trail */}
        {trail.length > 1 &&
          trail.map((pt, idx) => {
            const p = toSvg(pt.nx, pt.ny);
            const opacity = ((idx + 1) / trail.length) * 0.45;
            return (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r={2.5 + (idx / trail.length) * 2.5}
                fill={inZone ? "#2E7D5B" : "#D95D39"}
                fillOpacity={opacity}
              />
            );
          })}

        {/* Live Formant Cursor */}
        {liveSvg && (
          <g>
            <circle
              cx={liveSvg.x}
              cy={liveSvg.y}
              r="11"
              fill={inZone ? "#2E7D5B" : "#D95D39"}
              fillOpacity="0.22"
            />
            <circle
              cx={liveSvg.x}
              cy={liveSvg.y}
              r="5.5"
              fill={inZone ? "#2E7D5B" : "#D95D39"}
              stroke="#FFFDF9"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Footer Legend */}
        <text x={PAD_L} y={HEIGHT - 8} fontSize="8.5" fill="#78716C">
          ◇ 5 Spanish anchors · ○ 14 GA English targets (tap any vowel to hear)
        </text>
      </svg>
    </div>
  );
}
