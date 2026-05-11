'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Edit, Trash2, Save, X, TrendingUp, DollarSign, Calendar, BarChart3, Users, Settings } from 'lucide-react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell
} from 'recharts';
import { CostHistory } from '@/lib/types';
import { safeNumber } from '@/lib/utils';

interface CostHistoryManagerProps {
  projectId: string;
  projectName: string;
  currentBudget: number;
  currentActualCost: number;
  costHistory: CostHistory[];
  onSave: (history: CostHistory[]) => void;
  onClose: () => void;
}

export default function CostHistoryManager({
  projectId,
  projectName,
  currentBudget,
  currentActualCost,
  costHistory,
  onSave,
  onClose
}: CostHistoryManagerProps) {
  const [history, setHistory] = useState<CostHistory[]>(costHistory);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<Partial<CostHistory>>({});

  // 최신 데이터에서 예산 초기값 추출
  const latestHistory = useMemo(() => {
    if (history.length === 0) return null;
    return [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  }, [history]);

  // 상단 예산 상태
  const [projectBudget, setProjectBudget] = useState(latestHistory?.budget || currentBudget || 0);
  const [mfgBudget, setMfgBudget] = useState(latestHistory?.manufacturingLaborBudget || 0);
  const [ctrlBudget, setCtrlBudget] = useState(latestHistory?.controlLaborBudget || 0);

  // 투입률 계산 함수
  const calculateCostRatio = useCallback((budget: number, actualCost: number): number => {
    try {
      if (!budget || budget <= 0) return 0;
      return (actualCost / budget) * 100;
    } catch (error) {
      return 0;
    }
  }, []);

  // 상태 색상 헬퍼
  const getCostRatioDisplay = useCallback((budget: number, actualCost: number) => {
    const ratio = calculateCostRatio(budget, actualCost);
    if (ratio > 100) return { color: 'text-rose-600', bgColor: 'bg-rose-50', icon: '🔴', status: '위험' };
    if (ratio >= 80) return { color: 'text-orange-600', bgColor: 'bg-orange-50', icon: '🔴', status: '주의' };
    if (ratio >= 70) return { color: 'text-amber-600', bgColor: 'bg-amber-50', icon: '🟡', status: '관리필요' };
    if (ratio > 0) return { color: 'text-emerald-600', bgColor: 'bg-emerald-50', icon: '🟢', status: '정상' };
    return { color: 'text-slate-600', bgColor: 'bg-slate-50', icon: '⚪', status: '계획' };
  }, [calculateCostRatio]);

  // 이력 추가
  const handleAdd = useCallback(() => {
    const newItem: CostHistory = {
      id: `history-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      budget: projectBudget,
      actualCost: 0,
      costRatio: 0,
      manufacturingLaborBudget: mfgBudget,
      manufacturingLaborCost: 0,
      controlLaborBudget: ctrlBudget,
      controlLaborCost: 0,
      purchaseAmount: 0,
      note: '',
      manager: 'Admin'
    };
    
    setHistory([newItem, ...history]);
    setEditingItem({ ...newItem });
    setEditingId(newItem.id);
  }, [projectBudget, mfgBudget, ctrlBudget, history]);

  const handleEditStart = useCallback((item: CostHistory) => {
    setEditingItem({ ...item });
    setEditingId(item.id);
  }, []);

  const handleEditSave = useCallback(() => {
    if (!editingItem.date) {
      alert('날짜는 필수 항목입니다.');
      return;
    }

    const calculatedActualCost = safeNumber(editingItem.manufacturingLaborCost, 0) + 
                                 safeNumber(editingItem.controlLaborCost, 0) + 
                                 safeNumber(editingItem.purchaseAmount, 0);
    
    const updatedHistory = history.map(item => 
      item.id === editingId 
      ? {
          ...item,
          ...editingItem,
          actualCost: calculatedActualCost,
        } as CostHistory
        : item
    );

    setHistory(updatedHistory);
    setEditingId(null);
    setEditingItem({});
  }, [editingItem, editingId, history]);

  const handleDelete = useCallback((id: string) => {
    if (confirm('정말 삭제하시겠습니까?')) {
      setHistory(history.filter(item => item.id !== id));
    }
  }, [history]);

  const handleSaveAndClose = useCallback(() => {
    // 모든 히스토리 항목에 상단 예산 값을 강제 적용하여 저장
    const finalHistory = history.map(item => ({
      ...item,
      budget: projectBudget,
      manufacturingLaborBudget: mfgBudget,
      controlLaborBudget: ctrlBudget,
      costRatio: calculateCostRatio(projectBudget, item.actualCost)
    }));
    onSave(finalHistory);
    onClose();
  }, [history, projectBudget, mfgBudget, ctrlBudget, onSave, onClose, calculateCostRatio]);

  // 차트 데이터 (공통)
  const chartData = useMemo(() => {
    if (history.length === 0) return [];
    const sorted = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const hasMultipleYears = new Set(sorted.map(item => new Date(item.date).getFullYear())).size > 1;
    
    let cumulativeTotal = 0;
    let cumulativeMfg = 0;
    let cumulativeCtrl = 0;

    return sorted.map((item, index) => {
      cumulativeTotal += item.actualCost;
      cumulativeMfg += (item.manufacturingLaborCost || 0);
      cumulativeCtrl += (item.controlLaborCost || 0);

      const isLatest = index === sorted.length - 1;
      // 누적 투입액 기준으로 최신 비율 계산 (차트 마지막 봉 색상용)
      const ratio = calculateCostRatio(projectBudget, cumulativeTotal);
      
      let barColor = '#94a3b8';
      if (isLatest) {
        if (ratio > 100) barColor = '#e11d48';
        else if (ratio >= 80) barColor = '#ea580c';
        else if (ratio >= 70) barColor = '#d97706';
        else barColor = '#059669';
      }

      return {
        date: item.date,
        hasMultipleYears,
        barColor,
        // 차트에 렌더링될 실제 값 (억원 단위)
        투입액: Number((item.actualCost / 100000000).toFixed(2)),
        누적투입액: Number((cumulativeTotal / 100000000).toFixed(2)),
        
        제조투입: Number(((item.manufacturingLaborCost || 0) / 100000000).toFixed(2)),
        누적제조: Number((cumulativeMfg / 100000000).toFixed(2)),
        
        제어투입: Number(((item.controlLaborCost || 0) / 100000000).toFixed(2)),
        누적제어: Number((cumulativeCtrl / 100000000).toFixed(2)),
      };
    });
  }, [history, projectBudget, calculateCostRatio]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dateObj = new Date(label);
      const formattedDate = dateObj.toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' });
      return (
        <div className="bg-white/95 backdrop-blur-md p-3 rounded-xl shadow-xl border border-slate-100 text-sm">
          <div className="font-bold text-slate-500 mb-2">📅 {formattedDate}</div>
          {payload.map((p: any, i: number) => (
            <div key={i} className="flex justify-between gap-4 py-1">
              <span className="text-slate-600 font-medium">{p.name}</span>
              <span className="font-bold" style={{ color: p.color }}>{p.value}억원</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-md flex items-center justify-center z-50 p-4 sm:p-6 sm:py-8 animate-in fade-in duration-300">
      <div className="bg-white/95 backdrop-blur-2xl rounded-[2rem] shadow-2xl border border-white max-w-[95vw] w-full max-h-[95vh] flex flex-col ring-1 ring-slate-900/5">
        
        {/* Header */}
        <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-100 px-8 py-6 rounded-t-[2rem] flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center border border-blue-100/50 shadow-inner">
              <Calendar className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold bg-gradient-to-br from-slate-900 to-slate-700 bg-clip-text text-transparent tracking-tight">투입률 이력 관리 (상세)</h2>
              <p className="text-sm font-medium text-slate-500 mt-0.5">{projectName}</p>
            </div>
          </div>
          <Button onClick={onClose} variant="ghost" size="icon" className="h-10 w-10 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-8 scroll-smooth flex-1 space-y-8 custom-scrollbar">
          
          {/* 상부: 예산 설정 영역 */}
          <Card className="shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 rounded-[2rem] bg-white">
            <CardHeader className="pb-4 border-b border-slate-50 px-8 pt-6">
              <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-500" /> 프로젝트 예산 설정
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 px-8 pb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label className="text-slate-600 font-bold">총 프로젝트 예산 (원)</Label>
                  <Input 
                    type="number" 
                    value={projectBudget || ''} 
                    onChange={(e) => setProjectBudget(Number(e.target.value))} 
                    className="h-12 text-lg font-bold bg-slate-50 border-slate-200"
                  />
                  <div className="text-xs text-slate-400 text-right font-medium">{(projectBudget / 100000000).toFixed(2)} 억원</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-indigo-600 font-bold">제조 인건비 예산 (원)</Label>
                  <Input 
                    type="number" 
                    value={mfgBudget || ''} 
                    onChange={(e) => setMfgBudget(Number(e.target.value))} 
                    className="h-12 text-lg font-bold bg-indigo-50/30 border-indigo-100 text-indigo-900"
                  />
                  <div className="text-xs text-indigo-400/80 text-right font-medium">{(mfgBudget / 100000000).toFixed(2)} 억원</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-violet-600 font-bold">제어 인건비 예산 (원)</Label>
                  <Input 
                    type="number" 
                    value={ctrlBudget || ''} 
                    onChange={(e) => setCtrlBudget(Number(e.target.value))} 
                    className="h-12 text-lg font-bold bg-violet-50/30 border-violet-100 text-violet-900"
                  />
                  <div className="text-xs text-violet-400/80 text-right font-medium">{(ctrlBudget / 100000000).toFixed(2)} 억원</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 차트 영역: 3개로 분리 (총 투입액, 제조인건비, 제어인건비) */}
          {chartData.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 1. 총 투입액 추이 */}
              <Card className="shadow-sm border border-slate-100 rounded-[1.5rem] bg-white">
                <CardHeader className="pb-2 border-b border-slate-50 px-6 pt-6">
                  <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-500" /> 총 투입액 추이
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 px-4 pb-4 h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => val.slice(5)} />
                      <YAxis domain={[0, (dataMax: number) => Math.ceil(Math.max(dataMax, projectBudget / 100000000) * 1.1)]} fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => `${val}억`} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={projectBudget / 100000000} stroke="#3b82f6" strokeDasharray="4 4" strokeWidth={1.5} opacity={0.6} />
                      <ReferenceLine y={(projectBudget * 0.7) / 100000000} stroke="#f59e0b" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
                      <Bar dataKey="투입액" radius={[4, 4, 0, 0]} maxBarSize={32}>
                        {chartData.map((entry, index) => <Cell key={index} fill={entry.barColor} />)}
                      </Bar>
                      <Line type="monotone" dataKey="누적투입액" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 2 }} activeDot={{ r: 5 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* 2. 제조인건비 추이 */}
              <Card className="shadow-sm border border-slate-100 rounded-[1.5rem] bg-white">
                <CardHeader className="pb-2 border-b border-slate-50 px-6 pt-6">
                  <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-500" /> 제조 인건비 추이
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 px-4 pb-4 h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => val.slice(5)} />
                      <YAxis domain={[0, (dataMax: number) => Math.ceil(Math.max(dataMax, mfgBudget / 100000000) * 1.1)]} fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => `${val}억`} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={mfgBudget / 100000000} stroke="#6366f1" strokeDasharray="4 4" strokeWidth={1.5} opacity={0.6} />
                      <Bar dataKey="제조투입" fill="#818cf8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Line type="monotone" dataKey="누적제조" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 2 }} activeDot={{ r: 5 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* 3. 제어인건비 추이 */}
              <Card className="shadow-sm border border-slate-100 rounded-[1.5rem] bg-white">
                <CardHeader className="pb-2 border-b border-slate-50 px-6 pt-6">
                  <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
                    <Settings className="w-4 h-4 text-violet-500" /> 제어 인건비 추이
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 px-4 pb-4 h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => val.slice(5)} />
                      <YAxis domain={[0, (dataMax: number) => Math.ceil(Math.max(dataMax, ctrlBudget / 100000000) * 1.1)]} fontSize={10} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} tickFormatter={(val) => `${val}억`} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={ctrlBudget / 100000000} stroke="#8b5cf6" strokeDasharray="4 4" strokeWidth={1.5} opacity={0.6} />
                      <Bar dataKey="제어투입" fill="#a78bfa" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Line type="monotone" dataKey="누적제어" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 2 }} activeDot={{ r: 5 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}

          {/* 하부: 일자별 투입액 (예산 제외) */}
          <Card className="shadow-sm border border-slate-100 rounded-[2rem] overflow-hidden bg-white flex flex-col">
            <CardHeader className="bg-white border-b border-slate-100 px-8 py-5">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-slate-500" /> 일자별 투입 금액 기록
                </CardTitle>
                <Button onClick={handleAdd} className="bg-slate-900 text-white hover:bg-slate-800 shadow-md rounded-xl h-10 px-5 transition-all">
                  <Plus className="h-4 w-4 mr-2" /> 새 이력 추가
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-hidden">
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full min-w-[1000px] border-collapse text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase font-bold text-center border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-3 w-[120px] border-r border-slate-100">날짜</th>
                      <th className="px-4 py-3 border-r border-slate-100 bg-slate-100/50">총 투입액 (원)</th>
                      <th className="px-4 py-3 border-r border-slate-100 bg-indigo-50/50 text-indigo-700">제조 투입액 (원)</th>
                      <th className="px-4 py-3 border-r border-slate-100 bg-violet-50/50 text-violet-700">제어 투입액 (원)</th>
                      <th className="px-4 py-3 border-r border-slate-100 bg-emerald-50/50 text-emerald-700">매입 금액 (원)</th>
                      <th className="px-4 py-3 w-24 border-r border-slate-100">총 투입률</th>
                      <th className="px-4 py-3 w-40 border-r border-slate-100">비고</th>
                      <th className="px-4 py-3 w-20">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {history.length === 0 ? (
                      <tr><td colSpan={8} className="text-center py-16 text-slate-500">이력이 없습니다.</td></tr>
                    ) : (
                      [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((item) => {
                        const isEditing = editingId === item.id;
                        const ratio = calculateCostRatio(projectBudget, item.actualCost);
                        
                        return (
                          <tr key={item.id} className={`group hover:bg-slate-50/50 transition-colors ${isEditing ? 'bg-slate-50' : ''}`}>
                            {isEditing ? (
                              <>
                                <td className="px-4 py-3 border-r border-slate-50">
                                  <Input type="date" value={editingItem.date || ''} onChange={(e) => setEditingItem({ ...editingItem, date: e.target.value })} className="h-9 text-xs bg-white" />
                                </td>
                                <td className="px-4 py-3 border-r border-slate-50 bg-slate-50/30 align-middle">
                                  <div className="h-9 flex items-center justify-end px-3 text-xs font-bold text-slate-800 bg-slate-100/80 rounded-md border border-slate-200">
                                    {(safeNumber(editingItem.manufacturingLaborCost, 0) + safeNumber(editingItem.controlLaborCost, 0) + safeNumber(editingItem.purchaseAmount, 0)).toLocaleString()}
                                  </div>
                                </td>
                                <td className="px-4 py-3 border-r border-slate-50 bg-indigo-50/20">
                                  <Input type="number" value={editingItem.manufacturingLaborCost || ''} onChange={(e) => setEditingItem({ ...editingItem, manufacturingLaborCost: Number(e.target.value) })} className="h-9 text-xs text-right border-indigo-200 focus-visible:ring-indigo-500 bg-white font-semibold text-indigo-700" placeholder="제조 투입액" />
                                </td>
                                <td className="px-4 py-3 border-r border-slate-50 bg-violet-50/20">
                                  <Input type="number" value={editingItem.controlLaborCost || ''} onChange={(e) => setEditingItem({ ...editingItem, controlLaborCost: Number(e.target.value) })} className="h-9 text-xs text-right border-violet-200 focus-visible:ring-violet-500 bg-white font-semibold text-violet-700" placeholder="제어 투입액" />
                                </td>
                                <td className="px-4 py-3 border-r border-slate-50 bg-emerald-50/10">
                                  <Input type="number" value={editingItem.purchaseAmount || ''} onChange={(e) => setEditingItem({ ...editingItem, purchaseAmount: Number(e.target.value) })} className="h-9 text-xs text-right border-emerald-200 focus-visible:ring-emerald-500 bg-white font-semibold text-emerald-700" placeholder="매입 금액" />
                                </td>
                                <td className="px-4 py-3 text-center align-middle border-r border-slate-50">
                                  <span className="font-bold text-slate-700">{calculateCostRatio(projectBudget, safeNumber(editingItem.manufacturingLaborCost, 0) + safeNumber(editingItem.controlLaborCost, 0) + safeNumber(editingItem.purchaseAmount, 0)).toFixed(1)}%</span>
                                </td>
                                <td className="px-4 py-3 border-r border-slate-50">
                                  <Input value={editingItem.note || ''} onChange={(e) => setEditingItem({ ...editingItem, note: e.target.value })} placeholder="비고..." className="h-9 text-xs bg-white" />
                                </td>
                                <td className="px-4 py-3 text-center align-middle">
                                  <div className="flex flex-col gap-1.5">
                                    <Button onClick={handleEditSave} size="sm" className="h-8 text-xs bg-slate-900 text-white">저장</Button>
                                    <Button onClick={() => { setEditingId(null); setEditingItem({}); }} size="sm" variant="outline" className="h-8 text-xs">취소</Button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-4 py-4 font-bold text-slate-700 border-r border-slate-50 text-center">{item.date}</td>
                                <td className="px-4 py-4 text-right border-r border-slate-50 bg-slate-50/30">
                                  <div className="font-bold text-slate-800 text-sm">{(item.actualCost / 100000000).toFixed(1)}억</div>
                                  <div className="font-medium text-[11px] text-slate-400 mt-0.5">{item.actualCost.toLocaleString()}원</div>
                                </td>
                                <td className="px-4 py-4 text-right border-r border-slate-50 bg-indigo-50/10">
                                  <div className="font-bold text-indigo-700 text-sm">{((item.manufacturingLaborCost || 0) / 100000000).toFixed(1)}억</div>
                                  <div className="font-medium text-[11px] text-indigo-400 mt-0.5">{(item.manufacturingLaborCost || 0).toLocaleString()}원</div>
                                </td>
                                <td className="px-4 py-4 text-right border-r border-slate-50 bg-violet-50/10">
                                  <div className="font-bold text-violet-700 text-sm">{((item.controlLaborCost || 0) / 100000000).toFixed(1)}억</div>
                                  <div className="font-medium text-[11px] text-violet-400 mt-0.5">{(item.controlLaborCost || 0).toLocaleString()}원</div>
                                </td>
                                <td className="px-4 py-4 text-right border-r border-slate-50 bg-emerald-50/10">
                                  <div className="font-bold text-emerald-700 text-sm">{((item.purchaseAmount || 0) / 100000000).toFixed(1)}억</div>
                                  <div className="font-medium text-[11px] text-emerald-500 mt-0.5">{(item.purchaseAmount || 0).toLocaleString()}원</div>
                                </td>
                                <td className="px-4 py-4 text-center border-r border-slate-50">
                                  <span className={`inline-flex px-2 py-1 rounded-lg text-xs font-bold ${getCostRatioDisplay(projectBudget, item.actualCost).bgColor} ${getCostRatioDisplay(projectBudget, item.actualCost).color.split(' ')[0]}`}>
                                    {ratio.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="px-4 py-4 text-xs text-slate-600 border-r border-slate-50">{item.note || '-'}</td>
                                <td className="px-4 py-4 text-center">
                                  <div className="flex gap-1.5 justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button onClick={() => handleEditStart(item)} size="icon" variant="ghost" className="h-8 w-8 text-slate-500 hover:text-blue-600 hover:bg-blue-50"><Edit className="h-4 w-4" /></Button>
                                    <Button onClick={() => handleDelete(item.id)} size="icon" variant="ghost" className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></Button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3 pt-4">
            <Button onClick={onClose} variant="outline" size="lg" className="rounded-xl px-6">취소</Button>
            <Button onClick={handleSaveAndClose} size="lg" className="rounded-xl px-8 bg-slate-900 text-white hover:bg-slate-800 shadow-xl">저장 및 닫기</Button>
          </div>
          <div className="h-4"></div>
        </div>
      </div>
    </div>
  );
}
