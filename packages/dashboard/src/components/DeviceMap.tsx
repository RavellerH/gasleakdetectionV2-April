'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { Marker, MapRef, Source, Layer } from 'react-map-gl/maplibre';
import type { Map as MaplibreMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import useSupercluster from 'use-supercluster';
import { X, Compass, Mountain, Share2, BatteryMedium, Wifi, Activity, MapPin, Network, Flame, RefreshCw } from 'lucide-react';
import type { Device, SensorTimeline } from '../api';
import { gasAlertConfidence } from '../gasClass';
import { updateDeviceLocation } from '../api';
import { DevicePin } from './DevicePin';

/* No map token needed. Tiles come from the app itself when downloaded with
   `npm run tiles` (-> public/tiles, works offline), otherwise from OSM online.
   Without either, the themed background still shows devices and topology. */
const LOCAL_TILES  = '/tiles/{z}/{x}/{y}.png';
const ONLINE_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/* Satellite imagery is online only (no bulk download/caching allowed). */
const SATELLITE_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function buildMapStyle(tileTemplate: string, dark: boolean, satellite = false): StyleSpecification {
  return {
    version: 8,
    sources: {
      basemap: satellite
        ? { type: 'raster', tiles: [SATELLITE_TILES], tileSize: 256, maxzoom: 18,
            attribution: 'Imagery © Esri — Source: Esri, Maxar, Earthstar Geographics' }
        : {
            type: 'raster',
            tiles: [tileTemplate],
            tileSize: 256,
            maxzoom: 16, // raster overzooms smoothly past this
            attribution: '© OpenStreetMap contributors',
          },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': dark ? '#0B1322' : '#E6ECF4' } },
      {
        id: 'basemap',
        type: 'raster',
        source: 'basemap',
        paint: satellite
          ? { 'raster-fade-duration': 0, ...(dark ? { 'raster-brightness-max': 0.8 } : {}) }
          : dark
          ? { 'raster-brightness-max': 0.45, 'raster-saturation': -0.7, 'raster-contrast': 0.15, 'raster-fade-duration': 0 }
          : { 'raster-saturation': -0.35, 'raster-fade-duration': 0 },
      },
    ],
  };
}

function useDarkTheme(): boolean {
  const read = () => typeof document === 'undefined' || document.documentElement.getAttribute('data-theme') !== 'light';
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

let webglSupported: boolean | undefined;
function isWebGLSupported(): boolean {
  if (typeof window === 'undefined') return true;
  if (webglSupported !== undefined) return webglSupported;
  try {
    const gl = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext | null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    webglSupported = !!gl;
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

interface DeviceMapProps {
  devices: Device[];
  ruId: string;
  /* known site coordinates — lets the map open zoomed on the RU before devices load */
  ruCenter?: { lat: number; lng: number };
  sensorTimeline?: SensorTimeline[];
  selectedDevice?: Device | null;
  onDeviceSelect?: (device: Device | null) => void;
  warningThreshold?: number;
  criticalThreshold?: number;
  onDeviceUpdate?: () => void;
  readOnly?: boolean;
}

/* same scale as the Overview heatmap */
function heatmapColor(conf: number | null, warning: number, critical: number): string {
  if (conf === null) return 'rgba(0,85,184,0.06)';
  if (conf >= critical) return 'rgba(227,36,43,0.75)';
  if (conf >= warning) return 'rgba(245,158,11,0.65)';
  const r = Math.min(conf / Math.max(warning, 0.01), 1);
  return `rgba(0,85,184,${0.08 + r * 0.50})`;
}



const TOPO_OK   = '#8A9BB5';
const TOPO_WARN = '#F2A50C';
const TOPO_POOR = '#EE3A40';
const TOPO_PATH = '#3D8BEA';

const ALL_RU_BOUNDS: [[number, number], [number, number]] = [[100.5, -8.5], [132, 2.5]];

/* ── Cluster card marker ─────────────────────────────────── */
function ClusterPin({ count, crit, warn, ru, onClick }: {
  count: number; crit: number; warn: number; ru: string; onClick: () => void;
}) {
  const color = crit ? 'var(--danger)' : warn ? 'var(--warning)' : 'var(--accent)';
  const ok = count - crit - warn;
  const mono = "'Geist Mono', monospace";
  return (
    <div onClick={onClick} style={{ display:'flex', flexDirection:'column', alignItems:'center', cursor:'pointer', filter:'drop-shadow(0 8px 18px rgba(0,0,0,.55))' }}>
      <div style={{ position:'relative', minWidth:78, padding:'7px 10px 8px', borderRadius:10, background:'var(--sidebar-bg)', backgroundImage:'var(--card-bg)', border:'1px solid', borderColor: crit ? 'var(--danger)' : 'var(--card-border)', display:'flex', flexDirection:'column', gap:5 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
          <span style={{ fontFamily:mono, fontSize:9, fontWeight:600, letterSpacing:1, color:'var(--t3)', whiteSpace:'nowrap' }}>{ru || 'SITES'}</span>
          <span style={{ width:6, height:6, borderRadius:'50%', background:color, boxShadow:`0 0 6px ${color}` }} />
        </div>
        <div style={{ display:'flex', alignItems:'baseline', gap:4 }}>
          <span style={{ fontFamily:mono, fontSize:18, fontWeight:700, color:'var(--t1)', lineHeight:1 }}>{count}</span>
          <span style={{ fontFamily:mono, fontSize:8, letterSpacing:1, color:'var(--t4)' }}>NODES</span>
        </div>
        <div style={{ display:'flex', height:3, borderRadius:2, overflow:'hidden', gap:1, background:'var(--card-border)' }}>
          {crit > 0 && <div style={{ flex:crit, background:'var(--danger)' }} />}
          {warn > 0 && <div style={{ flex:warn, background:'var(--warning)' }} />}
          {ok > 0 && <div style={{ flex:ok, background:'var(--accent)' }} />}
        </div>
        {(crit > 0 || warn > 0) && (
          <span style={{ fontFamily:mono, fontSize:9, fontWeight:700, letterSpacing:.5, color }}>{crit ? `${crit} ALARM` : `${warn} WARNING`}</span>
        )}
        {crit > 0 && <div style={{ position:'absolute', inset:-1, borderRadius:10, border:'1.5px solid var(--danger)', animation:'gw-ring 2s ease-out infinite', pointerEvents:'none' }} />}
      </div>
      <div style={{ width:10, height:10, marginTop:-6, transform:'rotate(45deg)', background:'var(--sidebar-bg)', borderRight:'1px solid', borderBottom:'1px solid', borderColor: crit ? 'var(--danger)' : 'var(--card-border)' }} />
      <div style={{ width:6, height:6, marginTop:2, borderRadius:'50%', background:color, boxShadow:'0 0 0 2px var(--sidebar-bg)' }} />
    </div>
  );
}

export function DeviceMap({
  devices,
  ruId,
  ruCenter,
  sensorTimeline = [],
  selectedDevice,
  onDeviceSelect,
  warningThreshold  = 0.70,
  criticalThreshold = 0.80,
  onDeviceUpdate,
  readOnly = false,
}: DeviceMapProps) {
  /* open directly on the RU site when its coordinates are known */
  const initialZoom = ruCenter ? 14 : 4.5;

  const mapRef         = useRef<MapRef>(null);
  /* start at the RU site; the fly-to-devices effect still refines onto real device positions */
  const lastCenteredRu = useRef<string | null>('ALL');

  const [updating,     setUpdating]     = useState<string | null>(null);
  const [is3D,         setIs3D]         = useState(true);
  const [showTopology, setShowTopology] = useState(true);
  const [showTrend,    setShowTrend]    = useState(true);

  /* prefer locally downloaded tiles (offline), fall back to OSM online */
  const dark = useDarkTheme();
  const [tileTemplate, setTileTemplate] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/tiles/manifest.json', { cache: 'no-store' })
      .then(r => { if (alive) setTileTemplate(r.ok ? LOCAL_TILES : ONLINE_TILES); })
      .catch(() => { if (alive) setTileTemplate(ONLINE_TILES); });
    return () => { alive = false; };
  }, []);
  const [satellite, setSatellite] = useState(false);
  const mapStyle = useMemo(() => (tileTemplate ? buildMapStyle(tileTemplate, dark, satellite) : null), [tileTemplate, dark, satellite]);

  /* viewport state — updated once per finished move, not per animation frame */
  const [zoom,   setZoom]   = useState(initialZoom);
  const [bounds, setBounds] = useState<[number, number, number, number]>([95, -11, 141, 6]);

  const syncView = useCallback((m: MaplibreMap) => {
    const z = m.getZoom();
    const b = m.getBounds();
    setZoom(prev => (Math.abs(prev - z) > 0.01 ? z : prev));
    if (b) {
      const nb: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      setBounds(prev => (prev.every((v, i) => v === nb[i]) ? prev : nb));
    }
  }, []);

  /* ── supercluster points ── */
  const points = useMemo(() => devices.map(d => ({
    type:       'Feature'  as const,
    properties: {
      cluster:      false,
      deviceId:     d.id,
      deviceType:   d.type,
      macAddress:   d.macAddress,
      name:         d.name,
      ruId:         d.ruId,
      parentMac:    d.parentMac,
      healthScore:  d.healthScore,
      latestConfidence: d.latestConfidence ?? 0,
      status:           d.status,
      hasCritical:      gasAlertConfidence(d) >= criticalThreshold,
      hasWarning:       gasAlertConfidence(d) >= warningThreshold,
    },
    geometry: { type: 'Point' as const, coordinates: [d.location.lng, d.location.lat] },
  })), [devices, criticalThreshold, warningThreshold]);

  // Memoized — inline object literal would be a new reference every render,
  // causing useSupercluster to recompute → setClusters → re-render → infinite loop.
  const clusterOptions = useMemo(() => ({
    radius:  60,
    maxZoom: 14,
    map:    (p: Record<string, unknown>) => ({
      crit: p.hasCritical ? 1 : 0,
      warn: p.hasWarning && !p.hasCritical ? 1 : 0,
      ru:   p.ruId as string,
    }),
    reduce: (acc: Record<string, any>, p: Record<string, any>) => {
      acc.crit += p.crit;
      acc.warn += p.warn;
      acc.ru = [...new Set(`${acc.ru} · ${p.ru}`.split(' · '))].sort().join(' · ');
    },
  }), []);

  const { clusters, supercluster } = useSupercluster({ points, bounds, zoom, options: clusterOptions });

  /* ── selected device's route to the gateway ── */
  const selectedMac = selectedDevice?.macAddress ?? null;
  const hasSelection = !!selectedMac;
  const pathMacs = useMemo(() => {
    const byMac = new globalThis.Map<string, Device>(devices.map(d => [d.macAddress, d] as [string, Device]));
    const set = new Set<string>();
    let cur = selectedMac ? byMac.get(selectedMac) : undefined;
    while (cur && !set.has(cur.macAddress)) {
      set.add(cur.macAddress);
      const p = cur.parentMac ?? cur.network.parentMac;
      cur = p ? byMac.get(p) : undefined;
    }
    return set;
  }, [devices, selectedMac]);

  /* ── topology GeoJSON ── */
  const topologyGeoJSON = useMemo(() => {
    const byMac = new globalThis.Map<string, Device>(devices.map(d => [d.macAddress, d] as [string, Device]));
    const features: object[] = [];
    for (const device of devices) {
      const pMac = device.parentMac ?? device.network.parentMac;
      if (!pMac) continue;
      const parent = byMac.get(pMac);
      if (!parent) continue;
      features.push({
        type: 'Feature',
        properties: {
          status:   Math.min(device.healthScore, parent.healthScore) < 40 ? 'poor' : Math.min(device.healthScore, parent.healthScore) < 70 ? 'warn' : 'ok',
          onPath:   pathMacs.has(device.macAddress) || parent.macAddress === selectedMac,
          lineType: parent.type === 'GATEWAY' ? 'gw-ch' : 'ch-sns',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [parent.location.lng, parent.location.lat],
            [device.location.lng,  device.location.lat],
          ],
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }, [devices, pathMacs, selectedMac]);


  /* ── fly to RU on change ── */
  /* the map only exists once it has loaded; camera effects wait for it */
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    if (ruId === 'ALL') {
      if (lastCenteredRu.current !== 'ALL') {
        lastCenteredRu.current = 'ALL';
        mapRef.current.fitBounds(ALL_RU_BOUNDS, { padding: { top: 60, bottom: 60, left: 60, right: showTrend ? 460 : 110 }, pitch:0, bearing:0, duration:1800, essential:true });
      }
      return;
    }
    /* opened from an alarm ("Lihat lokasi"): the selected device wins over fit-all */
    if (selectedDevice) { lastCenteredRu.current = ruId; return; }
    if (devices.length > 0) {
      const ruDevices = devices.filter(d => d.ruId === ruId);
      if (ruDevices.length > 0 && lastCenteredRu.current !== ruId) {
        lastCenteredRu.current = ruId;
        if (ruDevices.length === 1) {
          mapRef.current.flyTo({
            center:[ruDevices[0].location.lng, ruDevices[0].location.lat],
            zoom:14, pitch:is3D?55:0, bearing:is3D?-17:0, duration:1800, essential:true,
          });
        } else {
          /* fit all of the RU's devices in view instead of centering on
             whichever one happens to be first — a gateway sitting apart
             from the sensor cluster otherwise pushes the rest off-screen */
          const lngs = ruDevices.map(d => d.location.lng);
          const lats = ruDevices.map(d => d.location.lat);
          mapRef.current.fitBounds(
            [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
            { padding: 100, pitch: is3D?55:0, bearing: is3D?-17:0, duration: 1800, essential: true, maxZoom: 16 }
          );
        }
      }
    }
  }, [ruId, devices, is3D, mapReady, selectedDevice]);

  /* ── fly to selected device ── */
  useEffect(() => {
    if (mapReady && selectedDevice && mapRef.current) {
      mapRef.current.flyTo({
        center:[selectedDevice.location.lng, selectedDevice.location.lat],
        zoom:17, pitch:is3D?60:0, bearing:is3D?-20:0, duration:2000, essential:true,
      });
    }
  }, [selectedDevice, is3D, mapReady]);

  const toggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    mapRef.current?.easeTo({ pitch:next?55:0, bearing:next?-17:0, duration:800 });
  };

  const resetNorth = () => mapRef.current?.easeTo({ bearing:0, pitch:is3D?55:0, duration:600 });

  const handleDragEnd = useCallback(
    async (device: Device, lngLat: { lng: number; lat: number }) => {
      setUpdating(device.id);
      try {
        await updateDeviceLocation(device.id, { lat: lngLat.lat, lng: lngLat.lng });
        onDeviceUpdate?.();
      } finally {
        setUpdating(null);
      }
    },
    [onDeviceUpdate]
  );

  if (!mapStyle) {
    return <div style={{ height:500, background:'var(--card-bg)', border:'1px solid var(--card-border)', borderRadius:12 }} />;
  }

  if (!isWebGLSupported()) {
    return (
      <div style={{ height:500, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', textAlign:'center', background:'var(--card-bg)', border:'1px solid var(--card-border)', borderRadius:12, color:'var(--t3)', fontSize:14, fontFamily:'inherit', gap:8, padding:24 }}>
        <strong style={{ color:'var(--t1)' }}>Map view isn&apos;t available in this browser</strong>
        <span>The interactive map needs a browser feature called WebGL, which appears to be disabled or unsupported here.</span>
        <span>Try updating your browser, enabling hardware acceleration in its settings, or switching to a recent version of Chrome, Edge, or Firefox.</span>
      </div>
    );
  }

  const topoVisible = showTopology && zoom >= 11;
  const ctrlBtn = (active?: boolean): React.CSSProperties => ({
    display:'flex', alignItems:'center', gap:6, padding:'6px 12px',
    background: active ? 'rgba(46,122,224,0.15)' : 'color-mix(in srgb, var(--sidebar-bg) 85%, transparent)',
    border:`1px solid ${active ? 'rgba(46,122,224,0.4)' : 'rgba(46,122,224,0.15)'}`,
    borderRadius:8, cursor:'pointer', color:active?'#2E7AE0':'var(--t3)',
    fontSize:12, fontWeight:700, backdropFilter:'blur(12px)',
    fontFamily:"'Geist Mono', monospace",
  });

  return (
    <div style={{ position:'relative', height:'clamp(520px, calc(100vh - 330px), 880px)', width:'100%', borderRadius:14, overflow:'hidden', border:'1px solid var(--card-border)' }}>
      <style>{`
        @keyframes gw-ring { 0% { transform:scale(1); opacity:.7; } 100% { transform:scale(2.2); opacity:0; } }
        @keyframes overlay-in { from { opacity:0; transform:translateX(-16px); } to { opacity:1; transform:translateX(0); } }
        @keyframes overlay-in-r { from { opacity:0; transform:translateX(16px); } to { opacity:1; transform:translateX(0); } }
        .maplibregl-ctrl-group { background:color-mix(in srgb, var(--sidebar-bg) 85%, transparent) !important; border:1px solid rgba(46,122,224,0.15) !important; backdrop-filter:blur(12px); }
        .maplibregl-ctrl-group button { background:transparent !important; border-bottom:1px solid rgba(46,122,224,0.1) !important; }
        .maplibregl-ctrl-group button:last-child { border-bottom:none !important; }
        :root:not([data-theme="light"]) .maplibregl-ctrl-icon { filter:invert(1) brightness(0.7); }
        .maplibregl-ctrl-attrib { background:color-mix(in srgb, var(--sidebar-bg) 60%, transparent) !important; }
        .maplibregl-ctrl-attrib, .maplibregl-ctrl-attrib a { color:#8a9aae !important; font-size:10px !important; }
      `}</style>

      <MapGL
        ref={mapRef}
        initialViewState={ruCenter
          ? { longitude: ruCenter.lng, latitude: ruCenter.lat, zoom: initialZoom, pitch: 55, bearing: -17 }
          : { bounds: ALL_RU_BOUNDS, fitBoundsOptions: { padding: { top: 60, bottom: 60, left: 60, right: 460 } }, pitch: 0, bearing: 0 }}
        style={{ width:'100%', height:'100%' }}
        mapStyle={mapStyle}
        onMoveEnd={(e) => syncView(e.target)}
        onLoad={(e) => {
          const m = e.target;
          for (const id of ['3d-buildings', 'building', 'building-extrusion']) {
            if (m.getLayer(id)) m.removeLayer(id);
          }
          syncView(m);
          setMapReady(true);
        }}
      >
        {/* ── Topology lines (hidden below zoom 11) ── */}
        <Source id="topology" type="geojson" data={topologyGeoJSON as any}>
          <Layer
            id="topo-link"
            source="topology"
            type="line"
            filter={['!=', ['get', 'status'], 'poor']}
            layout={{ 'line-cap':'round', 'line-join':'round' }}
            paint={{
              'line-color':   ['match', ['get', 'status'], 'warn', TOPO_WARN, TOPO_OK],
              'line-width':   ['interpolate', ['linear'], ['zoom'], 11, ['match', ['get', 'lineType'], 'gw-ch', 1.6, 1], 18, ['match', ['get', 'lineType'], 'gw-ch', 3, 2]],
              'line-opacity': topoVisible ? (hasSelection ? 0.18 : ['match', ['get', 'status'], 'warn', 0.95, 0.6]) : 0,
            }}
          />
          <Layer
            id="topo-poor"
            source="topology"
            type="line"
            filter={['==', ['get', 'status'], 'poor']}
            layout={{ 'line-cap':'butt', 'line-join':'round' }}
            paint={{
              'line-color':     TOPO_POOR,
              'line-width':     ['interpolate', ['linear'], ['zoom'], 11, 1.6, 18, 2.6],
              'line-dasharray': [2, 1.5],
              'line-opacity':   topoVisible ? (hasSelection ? 0.25 : 0.95) : 0,
            }}
          />
          <Layer
            id="topo-path-casing"
            source="topology"
            type="line"
            filter={['==', ['get', 'onPath'], true]}
            layout={{ 'line-cap':'round', 'line-join':'round' }}
            paint={{ 'line-color':'#050b16', 'line-width':['interpolate', ['linear'], ['zoom'], 11, 5, 18, 8], 'line-opacity': topoVisible ? 0.6 : 0 }}
          />
          <Layer
            id="topo-path"
            source="topology"
            type="line"
            filter={['==', ['get', 'onPath'], true]}
            layout={{ 'line-cap':'round', 'line-join':'round' }}
            paint={{ 'line-color':TOPO_PATH, 'line-width':['interpolate', ['linear'], ['zoom'], 11, 2.5, 18, 4], 'line-opacity': topoVisible ? 1 : 0 }}
          />
        </Source>

        {/* ── Clustered markers ── */}
        {clusters.map((cluster) => {
          const [lng, lat] = cluster.geometry.coordinates;
          const props = cluster.properties as any;

          /* cluster bubble */
          if (props.cluster) {
            return (
              <Marker key={`cluster-${cluster.id}`} longitude={lng} latitude={lat} anchor="bottom">
                <ClusterPin
                  count={props.point_count}
                  crit={props.crit ?? 0}
                  warn={props.warn ?? 0}
                  ru={props.ru ?? ''}
                  onClick={() => {
                    const expansionZoom = Math.min(
                      supercluster?.getClusterExpansionZoom(cluster.id as number) ?? 14,
                      20
                    );
                    mapRef.current?.flyTo({ center:[lng, lat], zoom:expansionZoom, duration:800, essential:true });
                  }}
                />
              </Marker>
            );
          }

          /* individual device pin — look up the full Device object */
          const device = devices.find(d => d.id === props.deviceId);
          if (!device) return null;

          return (
            <Marker
              key={device.id}
              longitude={device.location.lng}
              latitude={device.location.lat}
              anchor="center"
              draggable={!readOnly}
              onDragEnd={(e) => handleDragEnd(device, e.lngLat)}
              onClick={() => onDeviceSelect?.(device)}
            >
              <div style={{ cursor:'pointer', position:'relative' }}>
                {/* alarm callout: name, gas and confidence right at the device position */}
                {(() => {
                  const conf = gasAlertConfidence(device);
                  if (conf < warningThreshold) return null;
                  const crit = conf >= criticalThreshold;
                  const col = crit ? '#E3242B' : '#F2A50C';
                  return (
                    <div style={{ position:'absolute', bottom:'100%', left:'50%', transform:'translate(-50%, -8px)', whiteSpace:'nowrap', background:col, color:'#fff', borderRadius:8, padding:'5px 9px', boxShadow:`0 4px 16px ${col}80`, fontFamily:"'Geist Mono', monospace", pointerEvents:'none', zIndex:5, textAlign:'center' }}>
                      <div style={{ fontSize:11, fontWeight:800, letterSpacing:0.5 }}>{crit ? 'ALARM' : 'WARNING'} · {device.name}</div>
                      <div style={{ fontSize:10, opacity:0.95 }}>{device.latestGasName ?? 'Gas'} {Math.round(conf * 100)}% · {device.area || device.macAddress}</div>
                      <div style={{ position:'absolute', left:'50%', bottom:-5, width:10, height:10, background:col, transform:'translateX(-50%) rotate(45deg)' }} />
                    </div>
                  );
                })()}
                <DevicePin
                  type={device.type}
                  healthScore={device.healthScore}
                  confidence={gasAlertConfidence(device)}
                  warningThreshold={warningThreshold}
                  criticalThreshold={criticalThreshold}
                  size={24}
                />
              </div>
            </Marker>
          );
        })}

      </MapGL>

      {/* ── Detail overlay — full device breakdown, slides in over the map ── */}
      {selectedDevice && (() => {
        const d = devices.find(x => x.id === selectedDevice.id) ?? selectedDevice;
        const conf   = gasAlertConfidence(d);
        const isHigh = conf >= criticalThreshold;
        const isMid  = !isHigh && conf >= warningThreshold;
        const riskLabel = (isHigh ? 'HIGH RISK' : isMid ? 'MIDDLE RISK' : 'SAFE') + ((isHigh || isMid) && d.latestGasName ? ` · ${d.latestGasName}` : '');
        const riskColor = isHigh ? '#E3242B' : isMid ? '#f59e0b' : '#2E7AE0';
        const statusCol = d.status === 'ONLINE' ? '#2E7AE0' : d.status === 'OFFLINE' ? '#E3242B' : '#f59e0b';
        const battCol   = d.battery.soc >= 60 ? '#2E7AE0' : d.battery.soc >= 30 ? '#f59e0b' : '#E3242B';
        const healthCol = d.healthScore >= 80 ? '#2E7AE0' : d.healthScore >= 50 ? '#f59e0b' : '#E3242B';
        const rssiCol   = d.network.rssi > -60 ? '#2E7AE0' : d.network.rssi > -75 ? '#f59e0b' : '#E3242B';
        const sectionLabel: React.CSSProperties = { fontSize:9, fontWeight:700, color:'var(--t4)', textTransform:'uppercase', letterSpacing:1.2, fontFamily:"'Geist Mono', monospace", display:'flex', alignItems:'center', gap:5 };
        const row = (label: string, value: React.ReactNode) => (
          <div key={label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'5px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
            <span style={{ fontSize:11, color:'var(--t4)' }}>{label}</span>
            <span style={{ fontSize:11, fontWeight:600, color:'var(--t2)', fontFamily:"'Geist Mono', monospace" }}>{value}</span>
          </div>
        );
        return (
          <div style={{ position:'absolute', top:14, left:14, bottom:14, width:310, zIndex:20, background:'color-mix(in srgb, var(--sidebar-bg) 92%, transparent)', backdropFilter:'blur(20px)', border:'1px solid rgba(46,122,224,0.2)', borderRadius:14, padding:'16px 18px', color:'var(--t1)', boxShadow:'0 16px 40px -8px rgba(0,0,0,0.65)', overflowY:'auto', display:'flex', flexDirection:'column', gap:14, animation:'overlay-in 0.25s ease' }}>
            {/* header */}
            <div style={{ display:'flex', alignItems:'flex-start', gap:8 }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:6 }}>
                  <span style={{ width:7, height:7, borderRadius:'50%', background:statusCol, boxShadow:`0 0 6px ${statusCol}`, flexShrink:0 }} />
                  <span style={{ fontSize:10, fontWeight:700, color:'#2E7AE0', textTransform:'uppercase', letterSpacing:1, fontFamily:"'Geist Mono', monospace" }}>{d.type}</span>
                  <span style={{ fontSize:10, fontWeight:700, color:statusCol, fontFamily:"'Geist Mono', monospace", marginLeft:'auto' }}>{d.status}</span>
                </div>
                <div style={{ fontSize:16, fontWeight:700, color:'var(--t1)', lineHeight:1.2 }}>{d.name}</div>
                <div style={{ fontSize:10, color:'var(--t4)', fontFamily:"'Geist Mono', monospace", marginTop:3 }}>{d.macAddress}</div>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onDeviceSelect?.(null); }}
                style={{ background:'rgba(255,255,255,0.06)', border:'none', borderRadius:6, padding:5, cursor:'pointer', color:'#94a3b8', display:'flex', flexShrink:0 }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background='rgba(227,36,43,0.18)'; (e.currentTarget as HTMLButtonElement).style.color='#fff'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background='rgba(255,255,255,0.06)'; (e.currentTarget as HTMLButtonElement).style.color='#94a3b8'; }}
              >
                <X size={14} />
              </button>
            </div>

            {/* AI risk (sensors only) */}
            {d.type === 'SENSOR' && (
              <div style={{ padding:12, borderRadius:10, background:isHigh?'rgba(227,36,43,0.1)':isMid?'rgba(245,158,11,0.1)':'rgba(46,122,224,0.05)', border:`1px solid ${isHigh?'rgba(227,36,43,0.25)':isMid?'rgba(245,158,11,0.25)':'rgba(46,122,224,0.12)'}` }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                  <span style={{ fontSize:9, color:'var(--t4)', textTransform:'uppercase', letterSpacing:.5 }}>AI Gas Detection Confidence</span>
                  <span style={{ fontSize:9, fontWeight:800, color:riskColor, textTransform:'uppercase' }}>{isHigh || isMid ? '⚠ ' : '● '}{riskLabel}</span>
                </div>
                <div style={{ fontSize:24, fontWeight:800, color:riskColor, fontFamily:"'Geist Mono', monospace", marginBottom:8 }}>
                  {(conf * 100).toFixed(1)}<span style={{ fontSize:11, opacity:.6 }}>%</span>
                </div>
                <div style={{ position:'relative', height:5, background:'rgba(255,255,255,0.08)', borderRadius:3 }}>
                  <div style={{ height:'100%', width:`${Math.min(conf * 100, 100)}%`, background:riskColor, borderRadius:3, transition:'width 0.6s ease' }} />
                  <div style={{ position:'absolute', top:-2, bottom:-2, left:`${warningThreshold * 100}%`, width:1.5, background:'#f59e0b' }} title={`MIDDLE ≥ ${warningThreshold}`} />
                  <div style={{ position:'absolute', top:-2, bottom:-2, left:`${criticalThreshold * 100}%`, width:1.5, background:'#E3242B' }} title={`HIGH ≥ ${criticalThreshold}`} />
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', marginTop:5, fontSize:8.5, color:'var(--t4)', fontFamily:"'Geist Mono', monospace" }}>
                  <span>0</span><span style={{ color:'#f59e0b' }}>MID {warningThreshold}</span><span style={{ color:'#E3242B' }}>HIGH {criticalThreshold}</span>
                </div>
              </div>
            )}

            {/* vitals */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
              {[
                { icon:BatteryMedium, label:'Battery', value:`${d.battery.soc}%`,      color:battCol },
                { icon:Wifi,          label:'Signal',  value:`${d.network.rssi}dBm`,   color:rssiCol },
                { icon:Activity,      label:'Health',  value:`${d.healthScore}%`,      color:healthCol },
              ].map(({ icon:Icon, label, value, color }) => (
                <div key={label} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:9, padding:'9px 8px', textAlign:'center' }}>
                  <Icon size={13} color={color} style={{ margin:'0 auto 4px', display:'block' }} />
                  <div style={{ fontSize:12, fontWeight:700, color, fontFamily:"'Geist Mono', monospace" }}>{value}</div>
                  <div style={{ fontSize:8.5, color:'var(--t4)', textTransform:'uppercase', letterSpacing:.5, marginTop:2 }}>{label}</div>
                </div>
              ))}
            </div>

            {/* power */}
            <div>
              <div style={{ ...sectionLabel, marginBottom:4 }}><BatteryMedium size={10} /> Power</div>
              {row('Voltage', `${d.battery.voltage.toFixed(2)} V`)}
              {d.battery.cycles != null && row('Charge cycles', d.battery.cycles)}
              {d.battery.estimatedHours != null && row('Est. runtime', `${d.battery.estimatedHours} h`)}
            </div>

            {/* network */}
            <div>
              <div style={{ ...sectionLabel, marginBottom:4 }}><Network size={10} /> Mesh Network</div>
              {row('Parent node', (d.parentMac ?? d.network.parentMac) || '— (root)')}
              {d.network.hopsToGateway != null && row('Hops to gateway', d.network.hopsToGateway)}
              {d.network.peersCount != null && row('Peers', d.network.peersCount)}
              {d.network.qualityScore != null && row('Link quality', d.network.qualityScore)}
              {d.network.rssiMesh != null && row('RSSI (mesh)', `${d.network.rssiMesh} dBm`)}
              {d.network.rssiStar != null && row('RSSI (star)', `${d.network.rssiStar} dBm`)}
            </div>

            {/* location */}
            <div>
              <div style={{ ...sectionLabel, marginBottom:4 }}><MapPin size={10} /> Location</div>
              {row('Site', d.ruId)}
              {row('Latitude', d.location.lat.toFixed(6))}
              {row('Longitude', d.location.lng.toFixed(6))}
            </div>

            {updating === d.id && (
              <div style={{ fontSize:10, color:'#2E7AE0', textAlign:'center', fontFamily:"'Geist Mono', monospace" }}>● Syncing location…</div>
            )}
          </div>
        );
      })()}

      {/* ── Gas / Environment Trend overlay — 24h per-sensor heatmap ── */}
      {showTrend && (
        <div style={{ position:'absolute', top:14, right:14, bottom:14, width:320, zIndex:15, background:'color-mix(in srgb, var(--sidebar-bg) 90%, transparent)', backdropFilter:'blur(20px)', border:'1px solid rgba(46,122,224,0.2)', borderRadius:14, padding:'14px 16px', color:'var(--t1)', boxShadow:'0 16px 40px -8px rgba(0,0,0,0.65)', display:'flex', flexDirection:'column', gap:10, animation:'overlay-in-r 0.25s ease' }}>
          <div style={{ display:'flex', alignItems:'flex-start', gap:8 }}>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--t1)' }}>Gas / Environment Trend</div>
              <div style={{ fontSize:9.5, color:'var(--t4)', fontFamily:"'Geist Mono', monospace", marginTop:2 }}>
                24H · PER SENSOR · {sensorTimeline.length} SENSOR{sensorTimeline.length !== 1 ? 'S' : ''}
              </div>
            </div>
            <button
              onClick={() => setShowTrend(false)}
              style={{ background:'rgba(255,255,255,0.06)', border:'none', borderRadius:6, padding:5, cursor:'pointer', color:'#94a3b8', display:'flex', flexShrink:0 }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background='rgba(227,36,43,0.18)'; (e.currentTarget as HTMLButtonElement).style.color='#fff'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background='rgba(255,255,255,0.06)'; (e.currentTarget as HTMLButtonElement).style.color='#94a3b8'; }}
            >
              <X size={14} />
            </button>
          </div>

          {sensorTimeline.length > 0 ? (
            <div style={{ flex:1, overflowY:'auto', minHeight:0 }}>
              {/* hour axis — label every 6h to fit the narrow panel */}
              <div style={{ display:'grid', gridTemplateColumns:'76px repeat(24, 1fr)', gap:1.5, position:'sticky', top:0, background:'color-mix(in srgb, var(--sidebar-bg) 95%, transparent)', zIndex:2, paddingBottom:3 }}>
                <div style={{ fontSize:8, color:'var(--t4)', fontFamily:"'Geist Mono', monospace", display:'flex', alignItems:'flex-end', paddingLeft:2 }}>SENSOR</div>
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} style={{ fontSize:8, color:'var(--t4)', fontFamily:"'Geist Mono', monospace", textAlign:'left', overflow:'visible', whiteSpace:'nowrap' }}>
                    {h % 6 === 0 ? String(h).padStart(2, '0') : ''}
                  </div>
                ))}
              </div>
              {sensorTimeline.map(s => {
                const hourMap = new Map(s.data.map(pt => [pt.hour, pt.confidence]));
                const isSel = selectedDevice?.id === s.deviceId;
                const dev = devices.find(dd => dd.id === s.deviceId);
                return (
                  <div
                    key={s.deviceId}
                    onClick={() => { if (dev) onDeviceSelect?.(isSel ? null : dev); }}
                    title={dev ? `Click to ${isSel ? 'deselect' : 'locate'} ${s.deviceName}` : s.deviceName}
                    style={{ display:'grid', gridTemplateColumns:'76px repeat(24, 1fr)', gap:1.5, marginBottom:2, cursor:dev?'pointer':'default', background:isSel?'rgba(46,122,224,0.08)':'transparent', borderRadius:4, padding:'1px 0' }}
                  >
                    <div style={{ fontSize:9, color:isSel?'#2E7AE0':'var(--t2)', fontWeight:isSel?700:400, fontFamily:"'Geist Mono', monospace", display:'flex', alignItems:'center', paddingLeft:2, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
                      {s.deviceName}
                    </div>
                    {Array.from({ length: 24 }, (_, h) => {
                      const hourKey = `${String(h).padStart(2, '0')}:00`;
                      const conf = hourMap.get(hourKey) ?? null;
                      return (
                        <div key={h}
                          title={`${s.deviceName} @ ${hourKey}: ${conf !== null ? (conf * 100).toFixed(1) + '%' : '—'}`}
                          style={{ height:15, borderRadius:2, background:heatmapColor(conf, warningThreshold, criticalThreshold), border:'1px solid rgba(255,255,255,0.04)' }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--t4)', fontSize:11, fontFamily:"'Geist Mono', monospace", textAlign:'center' }}>
              NO SENSOR READINGS<br />IN LAST 24H
            </div>
          )}

          {/* legend */}
          <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:9, color:'var(--t4)', fontFamily:"'Geist Mono', monospace", borderTop:'1px solid rgba(255,255,255,0.06)', paddingTop:8, flexWrap:'wrap' }}>
            <span>Low</span>
            <div style={{ display:'flex', gap:2 }}>
              {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((r, i) => (
                <div key={i} style={{ width:14, height:8, borderRadius:2, background:heatmapColor(r, 0.999, 1) }} />
              ))}
            </div>
            <span>High</span>
            <span style={{ color:'#f59e0b', marginLeft:6 }}>▪ MID ≥{warningThreshold}</span>
            <span style={{ color:'#E3242B' }}>▪ HIGH ≥{criticalThreshold}</span>
          </div>
        </div>
      )}

      {/* ── Controls ── */}
      <div style={{ position:'absolute', top:14, right: showTrend ? 342 : 14, display:'flex', flexDirection:'column', gap:8, zIndex:10, transition:'right 0.25s ease' }}>
        <button onClick={() => setShowTrend(v => !v)} title={showTrend?'Hide gas trend':'Show gas trend'} style={ctrlBtn(showTrend)}>
          <Flame size={13} /> TREND
        </button>
        <button onClick={() => setSatellite(v => !v)} title={satellite ? 'Show street map' : 'Show satellite imagery (needs internet)'} style={ctrlBtn(satellite)}>
          <MapPin size={13} /> {satellite ? 'SATELLITE' : 'MAP'}
        </button>
        <button onClick={() => setShowTopology(v => !v)} title={showTopology?'Hide topology':'Show topology'} style={ctrlBtn(showTopology)}>
          <Share2 size={13} /> TOPO
        </button>
        <button onClick={toggle3D} title={is3D?'Switch to 2D':'Switch to 3D'} style={ctrlBtn(is3D)}>
          <Mountain size={13} /> {is3D?'3D':'2D'}
        </button>
        <button onClick={resetNorth} title="Reset north" style={{ display:'flex', alignItems:'center', justifyContent:'center', width:34, height:34, background:'color-mix(in srgb, var(--sidebar-bg) 85%, transparent)', border:'1px solid rgba(46,122,224,0.15)', borderRadius:8, cursor:'pointer', color:'var(--t3)', backdropFilter:'blur(12px)' }}>
          <Compass size={15} />
        </button>
      </div>

      {/* ── Legend ── */}
      <div style={{ position:'absolute', bottom:14, left:14, background:'color-mix(in srgb, var(--sidebar-bg) 88%, transparent)', backdropFilter:'blur(12px)', border:'1px solid rgba(46,122,224,0.15)', borderRadius:8, padding:'6px 12px', zIndex:10, display:'flex', alignItems:'center', gap:14 }}>
        <span style={{ fontSize:11, color:'var(--t3)', fontFamily:"'Geist Mono', monospace" }}>{devices.length} NODES · {ruId}</span>
        {topoVisible && (
          <>
            <span style={{ width:1, height:14, background:'rgba(255,255,255,0.1)' }} />
            {([[TOPO_OK,'Link OK'],[TOPO_WARN,'Weak'],[TOPO_POOR,'Poor'],[TOPO_PATH,'Selected path']] as [string,string][]).map(([c,l]) => (
              <div key={l} style={{ display:'flex', alignItems:'center', gap:4 }}>
                <span style={{ width:16, height:2.5, background:c, borderRadius:2, display:'block' }} />
                <span style={{ fontSize:10, color:'var(--t4)', fontFamily:"'Geist Mono', monospace" }}>{l}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
