"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Move, RotateCcw, X, ChevronRight, ChevronLeft, MapPin, Calendar, DollarSign, ExternalLink, Activity } from "lucide-react";
import { Project } from "@/lib/types";
import { getCurrentCostRatioString, getCurrentCostRatio, getCostRatioColor } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface WorldMapProps {
  projects: Project[];
  onProjectSelect?: (project: Project) => void;
}

interface CountryData {
  name: string;
  projects: Project[];
  statusCounts: { [key: string]: number };
  center: { lat: number; lng: number };
}

export default function WorldMap({ projects, onProjectSelect }: WorldMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [isZoomMode, setIsZoomMode] = useState(false);
  const [mapInstance, setMapInstance] = useState<any>(null);

  // Side Panel States
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [panelView, setPanelView] = useState<'list' | 'detail'>('list');

  // 상태별 마커 색상 함수
  const getMarkerColor = (status: string): string => {
    switch (status) {
      case "계획": return "#3B82F6"; // 파란색
      case "진행 중": return "#10B981"; // 초록색
      case "진행 중(관리필요)": return "#EF4444"; // 빨간색
      case "일시 중단": return "#F59E0B"; // 주황색
      case "완료": return "#6B7280"; // 회색
      default: return "#6B7280"; // 기본 회색
    }
  };

  // 국가별 데이터 그룹화
  const groupProjectsByCountry = useMemo((): CountryData[] => {
    const countryGroups: { [key: string]: Project[] } = {};

    projects.forEach(project => {
      if (project.country && project.lat && project.lng) {
        if (!countryGroups[project.country]) {
          countryGroups[project.country] = [];
        }
        countryGroups[project.country].push(project);
      }
    });

    return Object.keys(countryGroups).map(countryName => {
      const countryProjects = countryGroups[countryName];
      const statusCounts = countryProjects.reduce((acc, project) => {
        acc[project.status] = (acc[project.status] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number });

      const lats = countryProjects.map(p => p.lat).filter(lat => lat !== undefined);
      const lngs = countryProjects.map(p => p.lng).filter(lng => lng !== undefined);
      const centerLat = lats.reduce((sum, lat) => sum + lat, 0) / lats.length;
      const centerLng = lngs.reduce((sum, lng) => sum + lng, 0) / lngs.length;

      return {
        name: countryName,
        projects: countryProjects,
        statusCounts,
        center: { lat: centerLat, lng: centerLng }
      };
    });
  }, [projects]);

  // 원형 차트 생성 함수
  const createPieChart = (countryData: CountryData, L: any): any => {
    const totalProjects = countryData.projects.length;
    const chartSize = Math.max(44, Math.min(88, totalProjects * 3.5));

    const hasActiveProjects = countryData.projects.some(p => p.status === "진행 중");
    const hasUrgentProjects = countryData.projects.some(p => p.status === "진행 중(관리필요)");

    let chartHTML = `<div style="
      position: relative;
      width: ${chartSize}px; 
      height: ${chartSize}px; 
      border-radius: 50%; 
      background: conic-gradient(`;

    let currentAngle = 0;
    const statusColors = {
      "계획": "#3B82F6",
      "진행 중": "#10B981",
      "진행 중(관리필요)": "#EF4444",
      "일시 중단": "#F59E0B",
      "완료": "#6B7280"
    };

    Object.entries(countryData.statusCounts).forEach(([status, count], index) => {
      const percentage = (count / totalProjects) * 100;
      const angle = (percentage / 100) * 360;

      if (index > 0) chartHTML += ', ';
      chartHTML += `${statusColors[status as keyof typeof statusColors]} ${currentAngle}deg ${currentAngle + angle}deg`;
      currentAngle += angle;
    });

    // 애니메이션 효과
    let animationEffect = '';
    if (hasUrgentProjects) {
      animationEffect = `<div style="
        position: absolute; top: -8px; left: -8px; right: -8px; bottom: -8px;
        border-radius: 50%; border: 2px solid #EF4444;
        animation: pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
        z-index: -1;"></div>
        <div style="
        position: absolute; top: -12px; left: -12px; right: -12px; bottom: -12px;
        border-radius: 50%; border: 2px solid rgba(239, 68, 68, 0.5);
        animation: pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
        animation-delay: 0.5s;
        z-index: -2;"></div>`;
    } else if (hasActiveProjects) {
      animationEffect = `<div style="
        position: absolute; top: -6px; left: -6px; right: -6px; bottom: -6px;
        border-radius: 50%; border: 2px solid #10B981; opacity: 0.6;
        animation: pulse-ring 2.5s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
        z-index: -1;"></div>`;
    }

    chartHTML += `);
      border: 3px solid white;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      color: white; font-weight: 800;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: ${Math.max(12, chartSize / 3)}px;
      text-shadow: 0 1px 3px rgba(0,0,0,0.6);
      transition: transform 0.2s ease;">
      ${animationEffect}
      <span style="z-index:2; position:relative;">${totalProjects}</span>
    </div>`;

    const icon = L.divIcon({
      className: 'country-chart custom-marker-animated',
      html: chartHTML,
      iconSize: [chartSize, chartSize],
      iconAnchor: [chartSize / 2, chartSize / 2]
    });

    const chart = L.marker([countryData.center.lat, countryData.center.lng], { icon });

    chart.on('click', () => {
      setSelectedCountry(countryData);
      setPanelView('list');
      setSelectedProject(null);

      // 지도 중심 이동 (부드럽게)
      if (mapInstance) {
        mapInstance.flyTo([countryData.center.lat, countryData.center.lng], 5, {
          duration: 1.5
        });
      }
    });

    chart.on('mouseover', function (this: any) {
      this.setZIndexOffset(1000);
      const el = this.getElement();
      if (el) {
        const div = el.querySelector('div');
        if (div) div.style.transform = 'scale(1.15)';
      }
    });

    chart.on('mouseout', function (this: any) {
      this.setZIndexOffset(0);
      const el = this.getElement();
      if (el) {
        const div = el.querySelector('div');
        if (div) div.style.transform = 'scale(1)';
      }
    });

    return chart;
  };

  useEffect(() => {
    if (!mapRef.current) return;
    let map: any = null;

    const initMap = () => {
      try {
        if (typeof window !== 'undefined' && window.L) {
          createMap();
        } else {
          loadLeaflet();
        }
      } catch (error) {
        console.error('지도 초기화 오류:', error);
      }
    };

    const loadLeaflet = () => {
      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => createMap();
      document.head.appendChild(script);
    };

    const createMap = () => {
      try {
        const L = window.L;
        if (mapInstance) {
          mapInstance.remove();
        }

        map = L.map(mapRef.current!, {
          center: [25, 0],
          zoom: 2,
          zoomControl: true,
          scrollWheelZoom: true,
          doubleClickZoom: true,
          dragging: false,
          touchZoom: true,
          minZoom: 2,
          maxZoom: 18,
          maxBounds: [[-60, -180], [85, 180]],
          maxBoundsViscosity: 1.0
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 18,
          minZoom: 2,
          noWrap: true
        }).addTo(map);

        setMapInstance(map);
      } catch (error) {
        console.error('지도 생성 오류:', error);
      }
    };

    initMap();

    return () => {
      if (map) map.remove();
    };
  }, []);

  // 프로젝트 데이터 업데이트 시 마커 갱신
  useEffect(() => {
    if (!mapInstance || !window.L) return;

    // 기존 마커 제거
    mapInstance.eachLayer((layer: any) => {
      if (layer instanceof window.L.Marker) {
        mapInstance.removeLayer(layer);
      }
    });

    const countryData = groupProjectsByCountry;
    countryData.forEach(country => {
      const chart = createPieChart(country, window.L);
      chart.addTo(mapInstance);
    });

  }, [projects, mapInstance, groupProjectsByCountry]);

  const toggleZoomMode = () => {
    if (mapInstance) {
      const newMode = !isZoomMode;
      setIsZoomMode(newMode);
      if (newMode) mapInstance.dragging.enable();
      else mapInstance.dragging.disable();
    }
  };

  const resetMap = () => {
    if (mapInstance) {
      mapInstance.setView([25, 0], 2, { animate: true });
      setIsZoomMode(false);
      mapInstance.dragging.disable();
      setSelectedCountry(null);
      setSelectedProject(null);
      setPanelView('list');
    }
  };

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setPanelView('detail');
  };

  const handleBackToList = () => {
    setPanelView('list');
    setSelectedProject(null);
  };

  return (
    <Card className="overflow-hidden border-0 shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-6 pt-6 bg-white z-10 relative">
        <CardTitle className="text-xl font-bold text-gray-800">글로벌 프로젝트 현황</CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant={isZoomMode ? "secondary" : "outline"}
            size="sm"
            onClick={toggleZoomMode}
            className="flex items-center gap-2 text-xs"
          >
            <Move className="h-3 w-3" />
            {isZoomMode ? "이동모드 ON" : "이동모드 OFF"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={resetMap}
            className="flex items-center gap-2 text-xs"
          >
            <RotateCcw className="h-3 w-3" />
            초기화
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0 relative h-[600px]">
        {/* 지도 영역 */}
        <div
          ref={mapRef}
          className="w-full h-full bg-slate-50"
        />

        {/* 지도 안내 메시지 */}
        <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-white/80 backdrop-blur-sm px-4 py-1.5 rounded-full text-xs text-gray-500 shadow-sm border pointer-events-none z-[400]">
          {isZoomMode ? "드래그하여 지도 이동" : "국가 마커를 클릭하여 상세 조회"}
        </div>

        {/* Side Panel (Drill-down) */}
        {/* Info Panel Overlay */}
        <div className={`absolute top-4 right-4 w-96 max-h-[calc(100%-2rem)] bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-gray-100 transition-all duration-500 ease-in-out transform z-[9999] overflow-hidden flex flex-col ${selectedCountry ? 'translate-x-0 opacity-100' : 'translate-x-[120%] opacity-0'
          }`}>
          {selectedCountry && (
            <>
              {/* Panel Header */}
              <div className="p-4 border-b flex items-center justify-between bg-white/50 sticky top-0 z-10">
                <div className="flex items-center gap-2">
                  {panelView === 'detail' && (
                    <Button variant="ghost" size="icon" onClick={handleBackToList} className="h-8 w-8 -ml-2 mr-1">
                      <ChevronLeft className="h-5 w-5" />
                    </Button>
                  )}
                  <h3 className="font-bold text-lg text-gray-900 truncate max-w-[250px]">
                    {panelView === 'list' ? `${selectedCountry.name} 프로젝트` : selectedProject?.name}
                  </h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedCountry(null)} className="h-8 w-8 text-gray-500 hover:text-gray-900">
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-y-auto p-4 scrollbar-hide">
                {panelView === 'list' ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-gray-500 px-1 mb-2">
                      <span>총 {selectedCountry.projects.length}건</span>
                      <span>상태 우선순위 정렬</span>
                    </div>
                    {/* Project List */}
                    {[...selectedCountry.projects]
                      .sort((a, b) => {
                        // "진행 중(관리필요)" 우선, 그다음 id순 (stable)
                        const priorityA = a.status === "진행 중(관리필요)" ? 0 : 1;
                        const priorityB = b.status === "진행 중(관리필요)" ? 0 : 1;
                        return priorityA - priorityB;
                      })
                      .map((project) => (
                        <div
                          key={project.id}
                          onClick={() => handleProjectSelect(project)}
                          className="group p-4 bg-white rounded-xl border border-gray-100 shadow-sm hover:border-blue-300 hover:shadow-md transition-all cursor-pointer relative overflow-hidden"
                        >
                          <div className={`absolute top-0 left-0 w-1 h-full ${project.status.includes("관리필요") ? 'bg-red-500' :
                            project.status === "진행 중" ? 'bg-green-500' : 'bg-gray-300'
                            }`} />
                          <div className="pl-3">
                            <div className="flex justify-between items-start mb-1">
                              <Badge variant="outline" className={`text-[10px] h-5 px-1.5 ${project.status.includes("관리필요") ? 'bg-red-50 text-red-600 border-red-100' :
                                project.status === "진행 중" ? 'bg-green-50 text-green-600 border-green-100' : 'bg-gray-50 text-gray-600 border-gray-100'
                                }`}>
                                {project.status}
                              </Badge>
                              <span className={`text-xs font-bold ${getCostRatioColor(getCurrentCostRatio(project))}`}>
                                투입률 {getCurrentCostRatioString(project)}
                              </span>
                            </div>
                            <h4 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors line-clamp-1">
                              {project.name}
                            </h4>
                            <p className="text-xs text-gray-500 flex items-center gap-1">
                              <span className="font-mono bg-gray-50 px-1 rounded">{project.pjtNo}</span>
                              <span>•</span>
                              <span>{project.pm || 'PM 미정'}</span>
                            </p>
                          </div>
                          <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      ))}
                  </div>
                ) : (
                  /* Detail View */
                  selectedProject && (
                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                      {/* Key Metrics Grid */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Activity className="h-3 w-3" /> 투입률</div>
                          <div className={`text-lg font-bold ${getCostRatioColor(getCurrentCostRatio(selectedProject))}`}>
                            {getCurrentCostRatioString(selectedProject)}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                          <div className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Calendar className="h-3 w-3" /> 기간</div>
                          <div className="text-sm font-medium text-gray-900">
                            {selectedProject.endDate ? new Date(selectedProject.endDate).toLocaleDateString() : '-'}
                            <span className="text-[10px] text-gray-400 block">완료 예정</span>
                          </div>
                        </div>
                      </div>

                      {/* Detail Sections */}
                      <div className="space-y-4">
                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <div className="w-1 h-4 bg-blue-500 rounded-full"></div> 기본 정보
                          </h4>
                          <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3 shadow-sm">
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="text-gray-500">PJT NO</div>
                              <div className="col-span-2 font-mono font-medium">{selectedProject.pjtNo}</div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="text-gray-500">PM</div>
                              <div className="col-span-2 font-medium">{selectedProject.pm}</div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="text-gray-500">영업</div>
                              <div className="col-span-2">{selectedProject.salesManagers?.join(', ') || '-'}</div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="text-gray-500">주소</div>
                              <div className="col-span-2 flex items-start gap-1">
                                <MapPin className="h-3 w-3 mt-0.5 text-gray-400" />
                                {selectedProject.address || selectedProject.city || '-'}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <div className="w-1 h-4 bg-amber-500 rounded-full"></div> 비용 요약
                          </h4>
                          <div className="bg-amber-50/50 rounded-xl border border-amber-100 p-4 space-y-3">
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-gray-600">총 예산</span>
                              <span className="font-bold">{(selectedProject.budget || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-gray-600">실제 투입</span>
                              <span className="font-bold text-amber-700">{(selectedProject.actualCost || 0).toLocaleString()}</span>
                            </div>
                            <div className="pt-2 border-t border-amber-200/50 flex justify-between items-center">
                              <span className="text-xs font-medium text-amber-800">예산 소진율</span>
                              <span className={`text-sm font-bold ${getCostRatioColor(getCurrentCostRatio(selectedProject))}`}>
                                {getCurrentCostRatioString(selectedProject)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <div className="w-1 h-4 bg-gray-500 rounded-full"></div> 비고
                          </h4>
                          <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 text-xs text-gray-600 leading-relaxed">
                            {selectedProject.note || "등록된 비고 사항이 없습니다."}
                          </div>
                        </div>

                        <div className="pt-4">
                          <Button
                            onClick={() => onProjectSelect && onProjectSelect(selectedProject)}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200">
                            <ExternalLink className="h-4 w-4 mr-2" /> 프로젝트 상세 이동
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
