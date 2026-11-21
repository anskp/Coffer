/**
 * @file components/Skeleton.jsx
 * @description Institutional Wireframe Skeleton Loading Components.
 * Matches existing typography, dimensions, hairline borders, and layouts.
 */

import React from 'react';

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse bg-[#E5E7EB]/70 rounded-md select-none ${className}`}
      aria-hidden="true"
    />
  );
}

export function MetricStripSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 pb-10 border-b border-slate-200/80">
      {/* Metric 1 */}
      <div className="flex items-center gap-5 py-4 md:py-0 md:pr-8">
        <Skeleton className="w-20 h-20 rounded-2xl shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-baseline gap-2.5 pt-0.5">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-4 w-12" />
          </div>
        </div>
      </div>

      {/* Metric 2 */}
      <div className="flex items-center gap-5 py-4 md:py-0 md:px-8">
        <Skeleton className="w-20 h-20 rounded-2xl shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-28" />
          <div className="flex items-baseline gap-2.5 pt-0.5">
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </div>

      {/* Metric 3 */}
      <div className="flex items-center gap-5 py-4 md:py-0 md:pl-8">
        <Skeleton className="w-20 h-20 rounded-2xl shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-baseline gap-2.5 pt-0.5">
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="pt-6 pb-2">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <div className="flex items-baseline gap-2.5">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-7 w-12 rounded-full" />
          <Skeleton className="h-7 w-12 rounded-full" />
          <Skeleton className="h-7 w-12 rounded-full" />
          <Skeleton className="h-7 w-12 rounded-full" />
        </div>
      </div>
      <div className="h-[210px] w-full bg-[#F9FAFB]/70 border border-[#EFEFEF] rounded-2xl flex items-center justify-center p-6">
        <Skeleton className="w-full h-full rounded-xl opacity-60" />
      </div>
    </div>
  );
}

export function VaultsListSkeleton() {
  return (
    <div className="divide-y divide-[#EFEFEF] border-t border-[#EFEFEF] pt-1">
      {[1, 2].map((idx) => (
        <div key={idx} className="py-5 space-y-3">
          {/* Vault Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Skeleton className="w-10 h-10 rounded-2xl shrink-0" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
          </div>

          {/* Subtable skeleton */}
          <div className="border border-[#EFEFEF] rounded-2xl bg-white p-4 space-y-3">
            <div className="grid grid-cols-4 gap-4 pb-2 border-b border-[#F4F5F7]">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-24 ml-auto" />
              <Skeleton className="h-3 w-16 ml-auto" />
            </div>
            {[1, 2].map((rowIdx) => (
              <div key={rowIdx} className="grid grid-cols-4 items-center gap-4 py-1.5">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-6 h-6 rounded-full shrink-0" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-4 w-28 ml-auto" />
                <Skeleton className="h-6 w-18 rounded-full ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 4, columns = 6 }) {
  return (
    <tbody className="divide-y divide-[#EFEFEF]">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="py-3.5">
          {Array.from({ length: columns }).map((_, cIdx) => (
            <td key={cIdx} className="py-4 px-3">
              <Skeleton className={`h-4 ${cIdx === 0 ? 'w-28' : cIdx === 1 ? 'w-24' : 'w-20'}`} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function NftsGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pt-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white border border-[#EFEFEF] rounded-2xl overflow-hidden p-4 space-y-3">
          <Skeleton className="w-full h-44 rounded-xl" />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-14 rounded-full" />
            </div>
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="pt-2 border-t border-[#EFEFEF] flex items-center justify-between">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function WhitelistContainersSkeleton({ count = 3 }) {
  return (
    <div className="divide-y divide-[#EFEFEF] border-t border-[#EFEFEF] pt-1">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-full" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-24 rounded-full" />
                </div>
                <Skeleton className="h-3 w-56" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-28 rounded-full" />
              <Skeleton className="w-7 h-7 rounded-full" />
            </div>
          </div>
          <div className="border border-[#EFEFEF] rounded-2xl p-4 bg-[#F9FAFB]/60 space-y-2">
            <div className="grid grid-cols-5 gap-3 pb-2 border-b border-[#EFEFEF]">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16 ml-auto" />
            </div>
            {[1, 2].map((r) => (
              <div key={r} className="grid grid-cols-5 items-center gap-3 py-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3.5 w-48 font-mono" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-16 rounded-full" />
                <Skeleton className="h-6 w-16 rounded-full ml-auto" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

