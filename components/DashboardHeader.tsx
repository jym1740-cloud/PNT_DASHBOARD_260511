'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, HelpCircle, RefreshCw, Clock } from 'lucide-react';
import Image from 'next/image';

interface DashboardHeaderProps {
  query: string;
  onQueryChange: (query: string) => void;
  statusFilter: string | undefined;
  onStatusFilterChange: (status: string | undefined) => void;
  onCreate: () => void;
  onHelpOpen: () => void;
  lastUpdateTime: Date;
  onManualUpdate: () => void;
}

export default function DashboardHeader({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  onCreate,
  onHelpOpen,
  lastUpdateTime,
  onManualUpdate
}: DashboardHeaderProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  // 수동 업데이트 함수
  const handleManualUpdate = () => {
    setIsUpdating(true);
    onManualUpdate();
    setTimeout(() => {
      setIsUpdating(false);
    }, 500);
  };

  // 시간 포맷팅 함수
  const formatDateTime = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  // 상대적 시간 표시 (예: 2분 전, 1시간 전)
  const getRelativeTime = (date: Date) => {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return '방금 전';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}분 전`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}시간 전`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}일 전`;
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/20 glassmorphism shadow-sm transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
        {/* 메인 헤더 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="relative">
              <div className="absolute inset-0 bg-blue-500 rounded-full blur opacity-20 group-hover:opacity-30 transition-opacity"></div>
              <Image
                src="/pnt_logo.png"
                alt="PNT 로고"
                width={64}
                height={64}
                className="relative h-12 w-12 sm:h-14 sm:w-14 object-contain transition-transform group-hover:scale-105"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 drop-shadow-sm">Project Operation Dashboard</h1>
              <p className="text-xs sm:text-sm text-gray-500 font-medium hidden sm:block">Global Project Management & Monitoring System</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden sm:block group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
              </div>
              <Input
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Search projects..."
                className="pl-10 w-48 lg:w-80 h-10 border-gray-200/60 bg-white/40 backdrop-blur-sm focus:bg-white/80 focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/10 transition-all rounded-xl shadow-sm"
              />
            </div>
            <Select onValueChange={(v) => onStatusFilterChange(v)} value={statusFilter}>
              <SelectTrigger className="w-32 sm:w-40 h-10 border-gray-200/60 bg-white/40 backdrop-blur-sm focus:bg-white/80 rounded-xl shadow-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="glassmorphism border-white/40">
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="계획">Planning</SelectItem>
                <SelectItem value="진행 중">In Progress</SelectItem>
                <SelectItem value="진행 중(관리필요)">Needs Care</SelectItem>
                <SelectItem value="일시 중단">Paused</SelectItem>
                <SelectItem value="완료">Completed</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={onCreate} className="h-10 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md hover:shadow-lg transition-all rounded-xl border border-white/20">
              <Plus className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline font-medium">New Project</span>
            </Button>
            <Button
              onClick={onHelpOpen}
              variant="ghost"
              size="icon"
              className="h-10 w-10 text-gray-500 hover:text-blue-600 hover:bg-blue-50/50 rounded-xl transition-colors"
              title="Help"
            >
              <HelpCircle className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* 업데이트 상태 바 */}
        <div className="flex items-center justify-between bg-white/30 backdrop-blur-md rounded-xl px-4 py-2.5 border border-white/40 shadow-sm">
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <div className="flex items-center gap-1.5 bg-white/50 px-2 py-1 rounded-lg border border-white/50">
              <Clock className="h-3.5 w-3.5 text-blue-500" />
              <span className="font-semibold text-gray-700 text-xs text-nowrap">Last Update</span>
            </div>
            <span className="font-mono text-gray-800 hidden sm:inline text-xs sm:text-sm">
              {formatDateTime(lastUpdateTime)}
            </span>
            <span className="text-gray-500 text-xs sm:text-sm font-medium">
              ({getRelativeTime(lastUpdateTime)})
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-green-600 bg-green-50/50 px-2 py-1 rounded-lg border border-green-100/50 hidden sm:flex">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span>Live Sync</span>
            </div>
            <Button
              onClick={handleManualUpdate}
              variant="outline"
              size="sm"
              className="h-8 px-3 text-xs border-gray-200/60 bg-white/50 hover:bg-white hover:text-blue-600 transition-all rounded-lg shadow-sm"
              disabled={isUpdating}
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isUpdating ? 'animate-spin text-blue-500' : 'text-gray-500'}`} />
              {isUpdating ? 'Updating...' : 'Manual Sync'}
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}