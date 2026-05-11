'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Filter } from 'lucide-react';

interface Project {
  id: string;
  status: string;
}

interface StatusOverviewProps {
  projects: Project[];
}

const STATUS_CONFIG = [
  { key: "계획", color: "bg-blue-100 text-blue-700", bgColor: "bg-blue-100" },
  { key: "진행 중", color: "bg-green-100 text-green-700", bgColor: "bg-green-100" },
  { key: "진행 중(관리필요)", color: "bg-red-100 text-red-700", bgColor: "bg-red-100" },
  { key: "일시 중단", color: "bg-amber-100 text-amber-700", bgColor: "bg-amber-100" },
  { key: "완료", color: "bg-zinc-100 text-zinc-700", bgColor: "bg-zinc-100" }
] as const;

function StatusBadge({ status }: { status: string }) {
  // 상태별 색상 직접 매핑
  const getStatusColor = (status: string): string => {
    switch (status) {
      case "계획":
        return "bg-blue-100 text-blue-700";
      case "진행 중":
        return "bg-green-100 text-green-700";
      case "진행 중(관리필요)":
        return "bg-red-100 text-red-700";
      case "일시 중단":
        return "bg-amber-100 text-amber-700";
      case "완료":
        return "bg-zinc-100 text-zinc-700";
      default:
        return "bg-zinc-100 text-zinc-700";
    }
  };

  const cls = getStatusColor(status);

  if (status.includes('(관리필요)')) {
    const [line1, line2] = status.split('(');
    return (
      <Badge className={`rounded-full px-3 py-1 text-xs leading-tight ${cls}`}>
        <div className="text-center">
          <div>{line1}</div>
          <div className="text-[10px]">({line2}</div>
        </div>
      </Badge>
    );
  }

  return <Badge className={`rounded-full px-3 py-1 text-xs ${cls}`}>{status}</Badge>;
}

export default function StatusOverview({ projects }: StatusOverviewProps) {
  return (
    <div className="glassmorphism rounded-xl overflow-hidden mb-6 transition-all duration-300 hover:shadow-lg">
      <div className="p-4 border-b border-gray-200/50 flex items-center justify-between bg-white/30 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-green-100/80 text-green-700 shadow-sm">
            <Filter className="h-4 w-4" />
          </div>
          <h2 className="font-semibold text-gray-800 tracking-tight">Status Overview</h2>
        </div>
        <div className="text-xs font-medium text-gray-500 bg-white/50 px-3 py-1.5 rounded-full border border-white/60 shadow-sm">
          Total Projects: <span className="text-gray-900 font-bold ml-1">{projects.length}</span>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {STATUS_CONFIG.map(({ key, color, bgColor }) => {
            const count = projects.filter((p) => p.status === key).length;
            // Extract just the background color logic for the card hover effect
            const bgClass = bgColor.replace('bg-', '');

            return (
              <div
                key={key}
                className="group relative flex flex-col items-center justify-center p-4 rounded-xl bg-white/40 border border-white/50 hover:bg-white/60 transition-all duration-300 hover:-translate-y-1 shadow-sm hover:shadow-md cursor-pointer"
              >
                <div className="mb-3 transform group-hover:scale-105 transition-transform">
                  <StatusBadge status={key} />
                </div>
                <div className="text-3xl font-extrabold text-gray-800 tracking-tight">
                  {count}
                  <span className="text-sm font-medium text-gray-500 ml-1">건</span>
                </div>

                {/* Decorative background element */}
                <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 rounded-xl transition-opacity bg-gradient-to-br from-${bgClass}-200 to-${bgClass}-100 pointer-events-none`} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

