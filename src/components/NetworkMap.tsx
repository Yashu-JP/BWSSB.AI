import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Area, NetworkNode, Pipeline, Sensor, ZoneStatus } from '../types/bwssd';

interface NetworkMapProps {
  viewLevel: 'city' | 'network';
  areas: Area[];
  pipelines: Pipeline[];
  nodes: NetworkNode[];
  sensors: Sensor[];
  zoneStatuses: Record<string, ZoneStatus>;
  selectedPipelineId: string | null;
  onSelectArea: (areaId: string) => void;
  onSelectPipeline: (pipelineId: string) => void;
  showSensors?: boolean;
  heightClass?: string;
}

const STATUS_COLORS = {
  Normal: '#2E6B45',
  Suspicious: '#D98700',
  Critical: '#BA1A1A',
};

export const NetworkMap: React.FC<NetworkMapProps> = ({
  viewLevel,
  areas,
  pipelines,
  nodes,
  sensors,
  zoneStatuses,
  selectedPipelineId,
  onSelectArea,
  onSelectPipeline,
  showSensors = true,
  heightClass = 'h-[520px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.9716, 77.5946],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Fly to city or Indiranagar network when viewLevel changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (viewLevel === 'city') {
      map.flyTo([12.961, 77.615], 12, { duration: 0.7 });
    } else {
      const indiranagar = areas.find((a) => a.id === 'indiranagar');
      map.flyTo(
        [indiranagar?.center_lat ?? 12.974, indiranagar?.center_lng ?? 77.643],
        15,
        { duration: 0.7 }
      );
    }
  }, [viewLevel, areas]);

  // Render map layers
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (viewLevel === 'city') {
      areas.forEach((area) => {
        const isActive = area.status === 'active';
        const marker = L.circleMarker([area.center_lat, area.center_lng], {
          radius: isActive ? 16 : 10,
          color: isActive ? '#745a43' : '#80756A',
          weight: isActive ? 3 : 1.5,
          fillColor: isActive ? '#2B7A9B' : '#cfc2b5',
          fillOpacity: isActive ? 0.85 : 0.5,
        });

        marker.bindTooltip(
          `<div style="font-family:Instrument Sans,sans-serif;padding:2px 4px;">
            <strong>${area.name}, ${area.city}</strong><br/>
            <span style="font-size:11px;color:${isActive ? '#2E6B45' : '#80756A'}">
              ${isActive ? 'Active DMA Network (Click to open)' : 'Planned Phase 2'}
            </span>
          </div>`,
          { permanent: isActive, direction: 'top', offset: [0, -10] }
        );

        if (isActive) {
          marker.on('click', () => onSelectArea(area.id));
        }
        marker.addTo(group);
      });
      return;
    }

    // Network level: render pipelines
    pipelines.forEach((pipe) => {
      const status = zoneStatuses[pipe.id]?.classification ?? 'Normal';
      const isSelected = pipe.id === selectedPipelineId;
      const baseWeight = pipe.tier === 0 ? 5.5 : pipe.tier === 1 ? 4.2 : 3;

      // Selection halo
      if (isSelected) {
        L.polyline(pipe.coordinates, {
          color: '#2B7A9B',
          weight: baseWeight + 7,
          opacity: 0.35,
          lineCap: 'round',
        }).addTo(group);
      }

      const line = L.polyline(pipe.coordinates, {
        color: status === 'Normal' ? '#2B7A9B' : STATUS_COLORS[status],
        weight: status === 'Normal' ? baseWeight : baseWeight + 1.8,
        opacity: isSelected ? 1 : status === 'Normal' ? 0.82 : 0.95,
        dashArray: status === 'Suspicious' ? '7 5' : undefined,
      });

      line.bindTooltip(
        `<div style="font-family:Instrument Sans,sans-serif;font-size:12px;">
          <strong>${pipe.code}</strong>${pipe.road_name ? ` — ${pipe.road_name}` : ''}<br/>
          Status: <strong style="color:${STATUS_COLORS[status]}">${status}</strong>
        </div>`,
        { sticky: true }
      );

      line.on('click', () => onSelectPipeline(pipe.id));
      line.addTo(group);

      // Damage point marker if abnormal and coordinates exist
      const zs = zoneStatuses[pipe.id];
      if (zs && zs.classification !== 'Normal') {
        const mid = pipe.coordinates[Math.floor(pipe.coordinates.length / 2)];
        const lat = zs.damage_lat ?? mid[0];
        const lng = zs.damage_lng ?? mid[1];

        const dmgMarker = L.circleMarker([lat, lng], {
          radius: zs.classification === 'Critical' ? 8 : 6.5,
          color: '#FFFFFF',
          weight: 2,
          fillColor: STATUS_COLORS[zs.classification],
          fillOpacity: 1,
        });

        dmgMarker.bindTooltip(
          `<div style="font-family:Instrument Sans,sans-serif;font-size:11px;">
            <strong>${zs.classification} ${zs.issue_type}</strong> (${pipe.code})<br/>
            ${zs.is_estimated_location ? 'Estimated Location' : 'Simulated Damage Point'}: ${zs.damage_location_m ?? Math.round(pipe.length_m / 2)} m
          </div>`,
          { direction: 'top' }
        );
        dmgMarker.on('click', () => onSelectPipeline(pipe.id));
        dmgMarker.addTo(group);
      }
    });

    // Render nodes & junctions
    nodes.forEach((n) => {
      const isJunction = n.node_type === 'junction';
      const isSource = n.node_type === 'source';
      const marker = L.circleMarker([n.lat, n.lng], {
        radius: isSource ? 7 : isJunction ? 4.5 : 3,
        color: isSource ? '#FFFFFF' : '#291806',
        weight: isSource ? 2 : 1,
        fillColor: isSource ? '#2B7A9B' : isJunction ? '#745a43' : '#FFFBFF',
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`${n.code}${isJunction ? ' (Junction)' : isSource ? ' (GLR Inlet)' : ''}`);
      marker.addTo(group);
    });

    // Render independent sensors
    if (showSensors) {
      sensors.forEach((s) => {
        const zs = zoneStatuses[s.pipeline_id];
        const status = zs?.classification ?? 'Normal';
        const marker = L.circleMarker([s.lat, s.lng], {
          radius: 3.8,
          color: STATUS_COLORS[status],
          weight: 1.5,
          fillColor: '#FFFFFF',
          fillOpacity: 1,
        });
        marker.bindTooltip(`${s.code} (${s.sensor_type})`);
        marker.on('click', () => onSelectPipeline(s.pipeline_id));
        marker.addTo(group);
      });
    }
  }, [viewLevel, areas, pipelines, nodes, sensors, zoneStatuses, selectedPipelineId, showSensors, onSelectArea, onSelectPipeline]);

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-outline-variant ${heightClass}`}>
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
};
