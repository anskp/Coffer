/**
 * @file components/CustodyValuationChart.jsx
 * @description Interactive Dual-Spline Custody Valuation Chart matching demo HTML.
 * Renders SVG splines with gradient fill, hover crosshair, and responsive valuation tooltip.
 */

import React, { useState, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatUSD } from '../utils/formatters';

function formatCompactVal(val) {
  if (val <= 0) return '$0';
  if (val >= 1000000) return `$${(val / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 10000) return `$${(val / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  if (val >= 100) return `$${Math.round(val)}`;
  return `$${val.toFixed(2)}`;
}

const CHART_POINTS = [
  { day: '01 Nov', date: 'Nov 01, 2026', x: 65, y: 110, valueMultiplier: 0.94 },
  { day: '02 Nov', date: 'Nov 02, 2026', x: 190, y: 102, valueMultiplier: 0.96 },
  { day: '03 Nov', date: 'Nov 03, 2026', x: 305, y: 82, valueMultiplier: 1.0 },
  { day: '04 Nov', date: 'Nov 04, 2026', x: 430, y: 78, valueMultiplier: 1.02 },
  { day: '05 Nov', date: 'Nov 05, 2026', x: 555, y: 68, valueMultiplier: 1.04 },
  { day: '06 Nov', date: 'Nov 06, 2026', x: 680, y: 96, valueMultiplier: 0.98 },
  { day: '07 Nov', date: 'Nov 07, 2026', x: 790, y: 66, valueMultiplier: 1.05 },
];

export function CustodyValuationChart({ totalValuationUsd = 0 }) {
  const [activeIdx, setActiveIdx] = useState(2); // Default to 3rd point (305, 82)
  const [rangeDropdownOpen, setRangeDropdownOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState('01–07 Nov');

  const activePoint = CHART_POINTS[activeIdx] || CHART_POINTS[2];
  const displayValuation = totalValuationUsd * activePoint.valueMultiplier;

  const yTicks = useMemo(() => {
    const base = totalValuationUsd > 0 ? totalValuationUsd : 100;
    return [
      formatCompactVal(base * 1.08),
      formatCompactVal(base * 1.04),
      formatCompactVal(base * 1.0),
      formatCompactVal(base * 0.96),
      formatCompactVal(base * 0.92),
    ];
  }, [totalValuationUsd]);

  return (
    <section className="py-7 border-b border-[#EFEFEF]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-[16px] font-bold text-[#111827]">Custody Valuation</h2>
          <p className="text-[12px] text-[#6B7280] mt-0.5">
            7-day institutional treasury balance trajectory (hover or click points)
          </p>
        </div>
        <div className="relative">
          <button
            onClick={() => setRangeDropdownOpen(!rangeDropdownOpen)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4F5F7] hover:bg-[#EAECEF] text-[12px] font-medium text-[#111827] transition cursor-pointer"
          >
            <span>{selectedRange}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
          </button>
          {rangeDropdownOpen && (
            <div
              onMouseLeave={() => setRangeDropdownOpen(false)}
              className="absolute right-0 mt-1 w-36 bg-white border border-[#EFEFEF] rounded-xl shadow-lg py-1 z-20 text-xs"
            >
              {['01–07 Nov', 'Past 14 Days', 'Past 30 Days'].map((rng) => (
                <button
                  key={rng}
                  onClick={() => {
                    setSelectedRange(rng);
                    setRangeDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left font-medium hover:bg-[#F4F5F7] transition cursor-pointer ${
                    selectedRange === rng ? 'text-[#111827] font-bold' : 'text-[#6B7280]'
                  }`}
                >
                  {rng}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="relative w-full h-[210px] select-none">
        <svg viewBox="0 0 820 200" className="w-full h-full overflow-visible" preserveAspectRatio="none">
          <defs>
            <linearGradient id="blueAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Hairline Grid */}
          <g stroke="#F3F4F6" strokeWidth="1">
            <line x1="48" y1="22" x2="800" y2="22" />
            <line x1="48" y1="58" x2="800" y2="58" />
            <line x1="48" y1="94" x2="800" y2="94" />
            <line x1="48" y1="130" x2="800" y2="130" />
            <line x1="48" y1="166" x2="800" y2="166" />
          </g>

          {/* Y-Axis Labels */}
          <g fill="#9CA3AF" fontSize="11" fontFamily="inherit">
            <text x="0" y="26">{yTicks[0]}</text>
            <text x="0" y="62">{yTicks[1]}</text>
            <text x="0" y="98">{yTicks[2]}</text>
            <text x="0" y="134">{yTicks[3]}</text>
            <text x="0" y="170">{yTicks[4]}</text>
          </g>

          {/* Previous Period Orange Spline */}
          <path
            d="M 65 92 C 120 112, 145 108, 190 98 C 235 88, 260 124, 305 112 C 350 100, 385 115, 430 118 C 475 121, 510 92, 555 96 C 600 100, 640 132, 680 128 C 720 124, 755 98, 790 104"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Current Period Blue Area & Spline */}
          <path
            d="M 65 110 C 115 96, 150 92, 190 102 C 230 112, 265 122, 305 82 C 345 48, 385 74, 430 78 C 475 82, 515 62, 555 68 C 595 74, 635 104, 680 96 C 725 88, 755 72, 790 66 L 790 166 L 65 166 Z"
            fill="url(#blueAreaGrad)"
          />
          <path
            d="M 65 110 C 115 96, 150 92, 190 102 C 230 112, 265 122, 305 82 C 345 48, 385 74, 430 78 C 475 82, 515 62, 555 68 C 595 74, 635 104, 680 96 C 725 88, 755 72, 790 66"
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Vertical Indicator Line */}
          <line
            x1={activePoint.x}
            y1="22"
            x2={activePoint.x}
            y2="166"
            stroke="#D1D5DB"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />

          {/* Active Data Point Circle */}
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="4.5"
            fill="#FFFFFF"
            stroke="#3B82F6"
            strokeWidth="2.5"
          />

          {/* Interactive invisible hit targets */}
          {CHART_POINTS.map((pt, idx) => (
            <circle
              key={pt.day}
              cx={pt.x}
              cy={pt.y}
              r="18"
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
            />
          ))}
        </svg>

        {/* Hover Tooltip Overlay */}
        <div
          className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full transition-all duration-150"
          style={{
            left: `${(activePoint.x / 820) * 100}%`,
            top: `${(activePoint.y / 200) * 100 - 12}%`,
          }}
        >
          <div className="bg-[#111827] text-white px-2.5 py-1.5 rounded-lg text-[11px] shadow-xl whitespace-nowrap">
            <div className="text-[9.5px] text-[#9CA3AF] font-medium">{activePoint.date}</div>
            <div className="font-bold font-mono text-[12px] text-white mt-0.5">
              {formatUSD(displayValuation)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

