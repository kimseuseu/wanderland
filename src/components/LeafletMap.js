'use client';

import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster';

// ── 지도 이미지: MapGenie 날코트 지도 타일 (운영자에게 내려받아 쓰는 것을 허락받음) ──
// scripts/fetch-map-tiles.mjs로 받아 public/map-tiles/{Z}/{y}/{x}.jpg 에 둔다. 256px, Z 0~6.
// 지도 이미지 전체(Z=0에서 1024px)의 왼쪽 위가 타일 (0, 0)이고, 게임 좌표 ±TILE_LIMIT 안쪽만 받아 둔다.
const TILE_URL = '/map-tiles/{z}/{y}/{x}.jpg';
const TILE_SIZE = 256;
const TILE_LIMIT = 8700;
const MIN_ZOOM = 0;
const MAX_NATIVE_ZOOM = 6;
const MAX_ZOOM = 6;
const GRID_STEP = 1024; // 좌표 격자 간격 (게임 좌표)

// ── Game coordinate constants (Once Human: 16km x 16km, 1 unit ≈ 1m) ──
const GAME_MIN_X = -8192;
const GAME_MAX_X = 8192;
const GAME_MIN_Y = -8192;
const GAME_MAX_Y = 8192;

// 지도 이미지가 덮는 게임 좌표 범위. 위키에 게임 좌표가 적힌 정착지, 모노리스, 사일로 27곳을
// MapGenie의 같은 지점과 맞춰 구한 값이다 (평균 오차 8, 최대 30).
const IMG_MIN_X = -12999.6;
const IMG_SPAN_X = 25924.7;
const IMG_MAX_Y = 12834.9;
const IMG_SPAN_Y = 25801.4;
const IMG_PX = TILE_SIZE * 4; // Z=0에서 지도 이미지 한 변의 픽셀 수

const GameCRS = L.Util.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(
    IMG_PX / IMG_SPAN_X,
    -IMG_MIN_X * IMG_PX / IMG_SPAN_X,
    -IMG_PX / IMG_SPAN_Y,
    IMG_MAX_Y * IMG_PX / IMG_SPAN_Y
  ),
});

export function gameToLatLng(x, y) {
  return L.latLng(y, x);
}

export function latLngToGame(latlng) {
  return { x: Math.round(latlng.lng), y: Math.round(latlng.lat) };
}

const CATEGORY_ICONS = {
  boss: '💀',
  resource: '⛏️',
  dungeon: '🏛️',
  teleport: '🔷',
  npc: '👤',
  chest: '📦',
  landmark: '🏔️',
  etc: '📍',
};

// POI 카테고리 이모지 매핑
const POI_ICONS = {
  monolith: '🏛️', silo: '🔒', worldstone: '💠', village: '🏘️', camp: '⛺', transport: '🚁',
  entropy_hub: '🌡️',
  crate_mystical: '✨', crate_weapon: '🗡️', crate_gear: '⚙️', crate_morphic: '🧬', hoard: '📦',
  boss: '💀', elite: '⚔️', deviant: '🧪',
  eternal_kin: '👁️', deep_dreamer: '🌀', light_dreamer: '💤',
  ore: '⛏️', plant: '🌿', fish_spot: '🎣',
  viewpoint: '🔭', riddle: '🧩', echo: '🌟', record: '📜', note: '📝',
};

// POI 그룹별 색상
const POI_GROUP_COLORS = {
  locations: '#4488ff',
  loot: '#ffaa44',
  creatures: '#ff4444',
  resources: '#44ff88',
  knowledge: '#a855f7',
};

// 인게임 이미지를 사용하는 주요 카테고리 (큼직한 이미지 마커)
const POI_IMAGE_ICONS = {
  monolith: '/icons/poi/monolith.svg',
  silo: '/icons/poi/silo.png',
  worldstone: '/icons/poi/worldstone.svg',
  village: '/icons/poi/village.png',
  boss: '/icons/poi/boss.png',
};

function createPinIcon(color, category) {
  const emoji = CATEGORY_ICONS[category] || CATEGORY_ICONS.etc;
  return L.divIcon({
    className: 'custom-pin',
    html: `<div class="pin-marker" style="
      --pin-color:${color};
      display:flex;align-items:center;justify-content:center;
      width:30px;height:30px;border-radius:50%;
      background:radial-gradient(circle at 35% 35%, ${color}, ${color}bb);
      border:2.5px solid rgba(0,0,0,0.7);
      outline:1.5px solid ${color}60;
      box-shadow:0 2px 8px rgba(0,0,0,0.5), 0 0 16px ${color}50;
      font-size:14px;line-height:1;
      transition:transform 0.15s;
    ">${emoji}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

// POI 카테고리별 중요도 — 이미지 마커 사용 카테고리는 크고 차별화됨
const POI_MAJOR = new Set(['monolith', 'silo', 'worldstone', 'boss', 'village']);

function createPoiIcon(category, group) {
  const imageSrc = POI_IMAGE_ICONS[category];

  // 인게임 이미지 마커 (모노리스, 사일로, 세계석, 마을, 보스)
  if (imageSrc) {
    const size = (category === 'boss') ? 44 : 40;
    const glowColor = (category === 'boss') ? '#ff2222' :
                       (category === 'monolith') ? '#ff8844' :
                       (category === 'worldstone') ? '#44aaff' :
                       (category === 'silo') ? '#ffcc44' :
                       '#44ff88';
    return L.divIcon({
      className: `custom-poi poi-${category} poi-image`,
      html: `<div class="poi-marker poi-image-marker" style="
        display:flex;align-items:center;justify-content:center;
        width:${size}px;height:${size}px;border-radius:8px;
        background:rgba(0,0,0,0.7);
        border:2px solid ${glowColor};
        box-shadow:0 0 12px ${glowColor}80, 0 2px 8px rgba(0,0,0,0.6);
        padding:4px;
        transition:transform 0.15s;
      "><img src="${imageSrc}" style="width:${size - 10}px;height:${size - 10}px;object-fit:contain;filter:drop-shadow(0 0 2px ${glowColor});" /></div>`,
      iconSize: [size + 4, size + 4],
      iconAnchor: [(size + 4) / 2, (size + 4) / 2],
    });
  }

  // 무한의꿈 보스 카테고리 (커스텀 스타일)
  if (category === 'eternal_kin') {
    return L.divIcon({
      className: `custom-poi poi-${category}`,
      html: `<div class="poi-marker" style="
        display:flex;align-items:center;justify-content:center;
        width:38px;height:38px;border-radius:50%;
        background:radial-gradient(circle at 35% 35%, #9b59b6ee, #6c3483cc);
        border:3px solid #e74c3c;
        box-shadow:0 0 16px #9b59b680, 0 0 30px #e74c3c40;
        font-size:18px;line-height:1;
        transition:transform 0.15s;
      ">👁️</div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
  }

  if (category === 'deep_dreamer') {
    return L.divIcon({
      className: `custom-poi poi-${category}`,
      html: `<div class="poi-marker" style="
        display:flex;align-items:center;justify-content:center;
        width:32px;height:32px;border-radius:50%;
        background:radial-gradient(circle at 35% 35%, #3498dbee, #2471a3cc);
        border:2.5px solid #1abc9c;
        box-shadow:0 0 12px #3498db80, 0 0 20px #1abc9c40;
        font-size:15px;line-height:1;
        transition:transform 0.15s;
      ">🌀</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  }

  if (category === 'light_dreamer') {
    return L.divIcon({
      className: `custom-poi poi-${category}`,
      html: `<div class="poi-marker" style="
        display:flex;align-items:center;justify-content:center;
        width:26px;height:26px;border-radius:50%;
        background:radial-gradient(circle at 35% 35%, #f39c12ee, #e67e22cc);
        border:2px solid #f1c40f;
        box-shadow:0 0 8px #f39c1260;
        font-size:12px;line-height:1;
        transition:transform 0.15s;
      ">💤</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
  }

  if (category === 'entropy_hub') {
    return L.divIcon({
      className: `custom-poi poi-${category}`,
      html: `<div class="poi-marker" style="
        display:flex;align-items:center;justify-content:center;
        width:36px;height:36px;border-radius:8px;
        background:radial-gradient(circle at 35% 35%, #e74c3cee, #c0392bcc);
        border:2.5px solid #f39c12;
        box-shadow:0 0 14px #e74c3c60, 0 0 24px #f39c1230;
        font-size:16px;line-height:1;
        transition:transform 0.15s;
      ">🌡️</div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });
  }

  // 일반 POI 마커 (작은 원형)
  const emoji = POI_ICONS[category] || '📍';
  const color = POI_GROUP_COLORS[group] || '#4488ff';
  const size = 26;
  const fontSize = 12;

  return L.divIcon({
    className: `custom-poi poi-${category}`,
    html: `<div class="poi-marker" style="
      display:flex;align-items:center;justify-content:center;
      width:${size}px;height:${size}px;border-radius:50%;
      background:radial-gradient(circle at 35% 35%, ${color}ee, ${color}99);
      border:2px solid rgba(0,0,0,0.6);
      outline:1px solid ${color}40;
      box-shadow:0 2px 6px rgba(0,0,0,0.45), 0 0 10px ${color}35;
      font-size:${fontSize}px;line-height:1;
      transition:transform 0.15s;
    ">${emoji}</div>`,
    iconSize: [size + 4, size + 4],
    iconAnchor: [(size + 4) / 2, (size + 4) / 2],
  });
}

const LeafletMap = forwardRef(function LeafletMap(
  { apiRef, pins, selectedPin, onMapClick, onPinClick, routes = [], drawingMode, drawingColor = '#ffaa44', onRoutePoint, measureMode, measurePoints = [], cluster, pois = [], onPoiClick },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef({});
  const poiMarkersRef = useRef({});
  const coordsRef = useRef(null);
  const routeLayersRef = useRef([]);
  const drawingLayerRef = useRef(null);
  const drawingPointsRef = useRef([]);
  const clusterGroupRef = useRef(null);
  const poiLayerGroupRef = useRef(null);
  const measureLayerRef = useRef(null);
  const onMapClickRef = useRef(onMapClick);
  const onPinClickRef = useRef(onPinClick);
  const onPoiClickRef = useRef(onPoiClick);
  const onRoutePointRef = useRef(onRoutePoint);
  const drawingModeRef = useRef(drawingMode);
  const measureModeRef = useRef(measureMode);

  onMapClickRef.current = onMapClick;
  onPinClickRef.current = onPinClick;
  onPoiClickRef.current = onPoiClick;
  onRoutePointRef.current = onRoutePoint;
  drawingModeRef.current = drawingMode;
  measureModeRef.current = measureMode;

  // Expose map methods to parent.
  // next/dynamic은 ref를 넘겨주지 않아서, 부모는 apiRef로 받는다.
  useImperativeHandle(apiRef || ref, () => ({
    getMap: () => mapRef.current,
    clearDrawing: () => {
      if (drawingLayerRef.current) {
        drawingLayerRef.current.remove();
        drawingLayerRef.current = null;
      }
      drawingPointsRef.current = [];
    },
    getDrawingPoints: () => drawingPointsRef.current.map(latLngToGame),
  }), []);

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      crs: GameCRS,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomSnap: 1,
      zoomDelta: 1,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const bounds = L.latLngBounds(
      L.latLng(GAME_MIN_Y, GAME_MIN_X),
      L.latLng(GAME_MAX_Y, GAME_MAX_X),
    );

    // 좌표 격자. 지도 이미지가 없어도 핀과 경로의 위치를 읽을 수 있게 한다.
    const grid = L.layerGroup();
    const gridLine = { color: '#ffffff', weight: 1, opacity: 0.1, interactive: false };
    const axisLine = { color: '#ffffff', weight: 1, opacity: 0.22, interactive: false };
    for (let v = GAME_MIN_X; v <= GAME_MAX_X; v += GRID_STEP) {
      const style = v === 0 ? axisLine : gridLine;
      L.polyline([[GAME_MIN_Y, v], [GAME_MAX_Y, v]], style).addTo(grid);
      L.polyline([[v, GAME_MIN_X], [v, GAME_MAX_X]], style).addTo(grid);
      if (v % (GRID_STEP * 2) === 0) {
        const label = (text, latlng, cls) => L.marker(latlng, {
          interactive: false, keyboard: false,
          icon: L.divIcon({ className: `map-grid-label ${cls}`, html: `<span>${text}</span>`, iconSize: [0, 0] }),
        }).addTo(grid);
        // 가운데 축을 따라 좌표를 적는다. 원점은 한 번만.
        label(String(v), [0, v], 'map-grid-label--x');
        if (v !== 0) label(String(v), [v, 0], 'map-grid-label--y');
      }
    }
    L.rectangle(bounds, { color: '#ffffff', weight: 1, opacity: 0.3, fill: false, interactive: false }).addTo(grid);
    // 격자는 지도 이미지를 받지 못했을 때만 쓴다 (아래 tileerror 참고)

    // 지도 이미지. 한 장도 받지 못하면 안내를 띄우고 격자만 보여 준다.
    const notice = L.DomUtil.create('div', 'map-tile-notice');
    notice.setAttribute('role', 'status');
    notice.textContent = '지도 이미지를 불러올 수 없어 좌표 격자만 표시합니다.';
    notice.hidden = true;
    containerRef.current.appendChild(notice);

    const credit = L.DomUtil.create('a', 'map-credit');
    credit.href = 'https://mapgenie.io/once-human/maps/nalcott';
    credit.target = '_blank';
    credit.rel = 'noopener noreferrer';
    credit.textContent = '지도 이미지 MapGenie';
    containerRef.current.appendChild(credit);

    let loaded = 0;
    const tiles = L.tileLayer(TILE_URL, {
      tileSize: TILE_SIZE,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxNativeZoom: MAX_NATIVE_ZOOM,
      noWrap: true,
      // 받아 둔 범위 밖의 타일은 요청하지 않는다
      bounds: L.latLngBounds(L.latLng(-TILE_LIMIT, -TILE_LIMIT), L.latLng(TILE_LIMIT, TILE_LIMIT)),
    });
    tiles.on('tileload', () => {
      loaded += 1;
      if (loaded === 1) { notice.hidden = true; map.removeLayer(grid); }
    });
    tiles.on('tileerror', () => {
      if (loaded === 0) { notice.hidden = false; if (!map.hasLayer(grid)) grid.addTo(map); }
    });
    tiles.addTo(map);

    map.fitBounds(bounds);
    map.setMaxBounds(bounds.pad(0.1));

    // Coordinate overlay
    const coordsDiv = L.DomUtil.create('div', 'map-coords-overlay');
    coordsDiv.textContent = '(0, 0)';
    containerRef.current.appendChild(coordsDiv);
    coordsRef.current = coordsDiv;

    map.on('mousemove', (e) => {
      const coords = latLngToGame(e.latlng);
      coordsDiv.textContent = `(${coords.x}, ${coords.y})`;
    });

    map.on('click', (e) => {
      const coords = latLngToGame(e.latlng);
      if (coords.x < GAME_MIN_X || coords.x > GAME_MAX_X ||
          coords.y < GAME_MIN_Y || coords.y > GAME_MAX_Y) return;

      if (drawingModeRef.current) {
        // Drawing mode: add point to polyline
        drawingPointsRef.current.push(e.latlng);
        if (drawingLayerRef.current) {
          drawingLayerRef.current.addLatLng(e.latlng);
        } else {
          drawingLayerRef.current = L.polyline([e.latlng], {
            color: drawingColor,
            weight: 3,
            opacity: 0.8,
            dashArray: '8, 6',
          }).addTo(map);
        }
        onRoutePointRef.current?.(coords);
      } else {
        onMapClickRef.current?.(coords);
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      notice.remove();
      credit.remove();
      coordsDiv.remove();
      mapRef.current = null;
      markersRef.current = {};
      poiMarkersRef.current = {};
    };
  }, []);

  // Update drawing polyline color
  useEffect(() => {
    if (drawingLayerRef.current) {
      drawingLayerRef.current.setStyle({ color: drawingColor });
    }
  }, [drawingColor]);

  // Sync markers with pins (with optional clustering)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove all old markers from map/cluster
    for (const id of Object.keys(markersRef.current)) {
      markersRef.current[id].remove();
    }
    markersRef.current = {};

    // Remove old cluster group
    if (clusterGroupRef.current) {
      map.removeLayer(clusterGroupRef.current);
      clusterGroupRef.current = null;
    }

    // Create cluster group if clustering is enabled
    let clusterGroup = null;
    if (cluster) {
      clusterGroup = L.markerClusterGroup({
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        iconCreateFunction: (c) => {
          const count = c.getChildCount();
          return L.divIcon({
            html: `<div style="
              display:flex;align-items:center;justify-content:center;
              width:32px;height:32px;border-radius:50%;
              background:rgba(68,136,255,0.85);
              border:2px solid rgba(10,10,10,0.8);
              box-shadow:0 0 12px rgba(68,136,255,0.5);
              font-size:12px;font-weight:700;color:#fff;
            ">${count}</div>`,
            className: 'custom-cluster',
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          });
        },
      });
      clusterGroupRef.current = clusterGroup;
    }

    for (const pin of pins) {
      const latlng = gameToLatLng(pin.x, pin.y);
      const marker = L.marker(latlng, { icon: createPinIcon(pin.color, pin.category) });
      const pinEmoji = CATEGORY_ICONS[pin.category] || CATEGORY_ICONS.etc;
      marker.bindTooltip(`${pinEmoji} ${pin.label}`, {
        permanent: !cluster,
        direction: 'top',
        offset: [0, -14],
        className: 'pin-tooltip',
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        const map = mapRef.current;
        if (map) {
          const pt = map.latLngToContainerPoint(e.latlng);
          const container = containerRef.current;
          const rect = container?.getBoundingClientRect() || { left: 0, top: 0 };
          onPinClickRef.current?.(pin, { x: rect.left + pt.x, y: rect.top + pt.y });
        } else {
          onPinClickRef.current?.(pin);
        }
      });

      if (clusterGroup) {
        clusterGroup.addLayer(marker);
      } else {
        marker.addTo(map);
      }
      markersRef.current[pin.id] = marker;
    }

    if (clusterGroup) {
      map.addLayer(clusterGroup);
    }
  }, [pins, cluster]);

  // Sync POI markers (separate layer, no clustering)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old POI layer group
    if (poiLayerGroupRef.current) {
      map.removeLayer(poiLayerGroupRef.current);
      poiLayerGroupRef.current = null;
    }
    poiMarkersRef.current = {};

    if (!pois.length) return;

    const poiGroup = L.layerGroup();

    for (const poi of pois) {
      const latlng = gameToLatLng(poi.x, poi.y);
      const marker = L.marker(latlng, { icon: createPoiIcon(poi.category, poi.group) });
      const poiEmoji = POI_ICONS[poi.category] || '📍';
      const isMajor = POI_MAJOR.has(poi.category);
      marker.bindTooltip(`${poiEmoji} ${poi.label}`, {
        permanent: false,
        direction: 'top',
        offset: [0, isMajor ? -18 : -10],
        className: isMajor ? 'poi-tooltip poi-tooltip-major' : 'poi-tooltip',
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        const map = mapRef.current;
        if (map) {
          const pt = map.latLngToContainerPoint(e.latlng);
          const container = containerRef.current;
          const rect = container?.getBoundingClientRect() || { left: 0, top: 0 };
          onPoiClickRef.current?.(poi, { x: rect.left + pt.x, y: rect.top + pt.y });
        } else {
          onPoiClickRef.current?.(poi);
        }
      });
      poiGroup.addLayer(marker);
      poiMarkersRef.current[poi.id] = marker;
    }

    poiGroup.addTo(map);
    poiLayerGroupRef.current = poiGroup;
  }, [pois]);

  // Sync routes (saved polylines)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old route layers
    for (const layer of routeLayersRef.current) {
      layer.remove();
    }
    routeLayersRef.current = [];

    // Draw saved routes
    for (const route of routes) {
      if (!route.points || route.points.length < 2) continue;
      const latlngs = route.points.map((p) => gameToLatLng(p.x, p.y));
      const polyline = L.polyline(latlngs, {
        color: route.color || '#ffaa44',
        weight: 3,
        opacity: 0.7,
        dashArray: '8, 6',
      }).addTo(map);
      if (route.label) {
        polyline.bindTooltip(route.label, { permanent: true, direction: 'center', className: 'route-tooltip' });
      }
      routeLayersRef.current.push(polyline);
    }
  }, [routes]);

  // Fly to selected pin
  useEffect(() => {
    if (!selectedPin || !mapRef.current) return;
    const latlng = gameToLatLng(selectedPin.x, selectedPin.y);
    mapRef.current.setView(latlng, 3, { animate: true });
  }, [selectedPin]);

  // Render measurement line between two points
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old measurement line
    if (measureLayerRef.current) {
      measureLayerRef.current.remove();
      measureLayerRef.current = null;
    }

    if (measurePoints.length === 2) {
      const latlngs = measurePoints.map((p) => gameToLatLng(p.x, p.y));
      const line = L.polyline(latlngs, {
        color: '#44ff88',
        weight: 2,
        opacity: 0.9,
        dashArray: '6, 8',
      });
      const startCircle = L.circleMarker(latlngs[0], {
        radius: 5, color: '#44ff88', fillColor: '#44ff88', fillOpacity: 0.9, weight: 2,
      });
      const endCircle = L.circleMarker(latlngs[1], {
        radius: 5, color: '#44ff88', fillColor: '#44ff88', fillOpacity: 0.9, weight: 2,
      });
      measureLayerRef.current = L.layerGroup([line, startCircle, endCircle]).addTo(map);
    } else if (measurePoints.length === 1) {
      // Show single point marker
      const circle = L.circleMarker(gameToLatLng(measurePoints[0].x, measurePoints[0].y), {
        radius: 5, color: '#44ff88', fillColor: '#44ff88', fillOpacity: 0.9, weight: 2,
      }).addTo(map);
      measureLayerRef.current = circle;
    }
  }, [measurePoints]);

  // Toggle cursor style for drawing/measure mode
  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.style.cursor = (drawingMode || measureMode) ? 'crosshair' : '';
  }, [drawingMode, measureMode]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 500,
        borderRadius: 14,
        overflow: 'hidden',
        border: '1px solid var(--border)',
        position: 'relative',
      }}
    />
  );
});

export default LeafletMap;
