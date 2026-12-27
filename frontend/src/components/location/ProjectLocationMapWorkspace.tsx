import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Box,
  CheckCircle2,
  Compass,
  Crosshair,
  ExternalLink,
  HardHat,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Radar,
  RefreshCw,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { apiFetch } from '../../services/api';

interface ProjectGeoRecord {
  id: string;
  code: string;
  name: string;
  city: string;
  location: string;
  siteName: string;
  status: string;
  progress: number;
  workforceCount: number;
  pendingApprovalsCount: number;
  isCustom: boolean;
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string | null;
  placeId: string | null;
  geofenceRadiusM: number;
  geocodedAt: string | null;
  updatedAt: string;
}

interface LocationTrackingLog {
  id: string;
  projectId: string;
  projectName: string;
  userId: string;
  username: string;
  fullName: string;
  employeeId: string;
  eventType: 'GPS_CHECKIN' | 'LIVE_PING' | 'SITE_PIN_UPDATE' | 'DISPATCH_ROUTE';
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  distanceFromSiteM: number | null;
  insideGeofence: boolean;
  resolvedAddress: string | null;
  notes: string | null;
  trackedAt: string;
}

interface LatLngLiteral {
  lat: number;
  lng: number;
}

interface RouteSummaryState {
  originLabel: string;
  destinationLabel: string;
  travelMode: 'DRIVE' | 'TWO_WHEELER' | 'WALK';
  distanceMeters: number;
  durationText: string;
  encodedPolyline?: string;
}

const INDIA_DEFAULT_CENTER: LatLngLiteral = { lat: 20.5937, lng: 78.9629 };

function dispatchQuotaExceededIfNeeded(status: number, body: unknown) {
  const errObj = body as { quotaExceeded?: boolean; error?: string | { status?: string } };
  const nestedStatus =
    typeof errObj?.error === 'object' && errObj.error ? errObj.error.status : undefined;
  const msg = typeof errObj?.error === 'string' ? errObj.error : '';
  if (
    status === 429 ||
    errObj?.quotaExceeded ||
    nestedStatus === 'RESOURCE_EXHAUSTED' ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function haversineMetersClient(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDurationSeconds(durationRaw: string | number): string {
  let seconds = 0;
  if (typeof durationRaw === 'number') {
    seconds = Math.round(durationRaw / 1000);
  } else if (typeof durationRaw === 'string') {
    seconds = parseInt(durationRaw.replace(/s$/i, ''), 10) || 0;
  }
  if (seconds <= 0) return '—';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.max(1, Math.round((seconds % 3600) / 60));
  return hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} min`;
}

function getAuthHeaders(): HeadersInit {
  return {
    'Content-Type': 'application/json',
  };
}

function getStatusPinColors(status: string, isHub: boolean, isSelected: boolean) {
  if (isHub) {
    return {
      background: isSelected ? '#B45309' : '#D97706',
      borderColor: '#FEF3C7',
      glyphColor: '#FFFFFF',
    };
  }
  if (status === 'Delayed') {
    return {
      background: '#DC2626',
      borderColor: '#FEE2E2',
      glyphColor: '#FFFFFF',
    };
  }
  if (status === 'At Risk') {
    return {
      background: '#D97706',
      borderColor: '#FEF3C7',
      glyphColor: '#FFFFFF',
    };
  }
  return {
    background: isSelected ? '#27865A' : '#062B23',
    borderColor: isSelected ? '#ECFDF5' : '#E8C58C',
    glyphColor: isSelected ? '#FFFFFF' : '#E8C58C',
  };
}

// --- Imperative Map Controllers inside <GoogleMap> ---

const GeofenceOverlay: React.FC<{
  center: LatLngLiteral | null;
  radiusM: number;
  status: string;
}> = ({ center, radiusM, status }) => {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !center) {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      return;
    }

    const strokeColor =
      status === 'Delayed' ? '#DC2626' : status === 'At Risk' ? '#D97706' : '#10B981';

    if (!circleRef.current) {
      circleRef.current = new google.maps.Circle({
        map,
        center,
        radius: radiusM,
        strokeColor,
        strokeOpacity: 0.85,
        strokeWeight: 2,
        fillColor: strokeColor,
        fillOpacity: 0.14,
        clickable: false,
      });
    } else {
      circleRef.current.setMap(map);
      circleRef.current.setCenter(center);
      circleRef.current.setRadius(radiusM);
      circleRef.current.setOptions({ strokeColor, fillColor: strokeColor });
    }

    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
      }
    };
  }, [map, center, radiusM, status]);

  return null;
};

const TrafficOverlayController: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const map = useMap();
  const layerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!map) return;
    if (enabled) {
      if (!layerRef.current) {
        layerRef.current = new google.maps.TrafficLayer();
      }
      layerRef.current.setMap(map);
    } else if (layerRef.current) {
      layerRef.current.setMap(null);
    }
    return () => {
      if (layerRef.current) {
        layerRef.current.setMap(null);
      }
    };
  }, [map, enabled]);

  return null;
};

const RoutePolylineController: React.FC<{
  encodedPolyline?: string;
  origin?: LatLngLiteral | null;
  destination?: LatLngLiteral | null;
}> = ({ encodedPolyline, origin, destination }) => {
  const map = useMap();
  const geometryLib = useMapsLibrary('geometry');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
    if (!map || !geometryLib || !encodedPolyline) return;

    const decodedPath = geometryLib.encoding.decodePath(encodedPolyline);
    if (decodedPath.length === 0) return;

    const poly = new google.maps.Polyline({
      path: decodedPath,
      strokeColor: '#27865A',
      strokeOpacity: 0.92,
      strokeWeight: 5,
      map,
    });
    polylineRef.current = poly;

    const bounds = new google.maps.LatLngBounds();
    decodedPath.forEach((pt) => bounds.extend(pt));
    if (origin) bounds.extend(origin);
    if (destination) bounds.extend(destination);
    map.fitBounds(bounds, 56);

    return () => {
      poly.setMap(null);
    };
  }, [map, geometryLib, encodedPolyline, origin, destination]);

  return null;
};

const MapCameraController: React.FC<{
  focusTarget: LatLngLiteral | null;
  focusTrigger: number;
  fitAllPoints: LatLngLiteral[];
  fitAllTrigger: number;
}> = ({ focusTarget, focusTrigger, fitAllPoints, fitAllTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !focusTarget || focusTrigger === 0) return;
    map.panTo(focusTarget);
    const currentZoom = map.getZoom() ?? 10;
    if (currentZoom < 14) {
      map.setZoom(15);
    }
  }, [map, focusTarget, focusTrigger]);

  useEffect(() => {
    if (!map || fitAllPoints.length === 0 || fitAllTrigger === 0) return;
    const bounds = new google.maps.LatLngBounds();
    fitAllPoints.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, 60);
  }, [map, fitAllPoints, fitAllTrigger]);

  return null;
};

const ProjectSiteMarker: React.FC<{
  project: ProjectGeoRecord;
  isSelected: boolean;
  isInfoOpen: boolean;
  onSelect: (marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}> = ({ project, isSelected, isInfoOpen, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (typeof project.latitude !== 'number' || typeof project.longitude !== 'number') {
    return null;
  }
  const isHub = project.id === 'PRJ-TAL-HUB' || project.code.startsWith('YARD');
  const pinStyle = getStatusPinColors(project.status, isHub, isSelected);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: project.latitude, lng: project.longitude }}
      title={`${project.code} — ${project.name}`}
      zIndex={isSelected || isInfoOpen ? 1000 : isHub ? 500 : 100}
      onClick={() => onSelect(marker)}
    >
      <div className="flex flex-col items-center cursor-pointer group">
        <div
          className={`px-2 py-0.5 mb-1 rounded-md text-[10px] font-bold shadow-md border whitespace-nowrap transition-transform ${
            isSelected
              ? 'bg-[#062B23] text-white border-[#E8C58C] scale-105'
              : 'bg-white/95 text-[#17211E] border-[#E8DFD2] group-hover:scale-105'
          }`}
        >
          {project.code} · {project.progress}%
        </div>
        <Pin
          background={pinStyle.background}
          borderColor={pinStyle.borderColor}
          glyphColor={pinStyle.glyphColor}
          scale={isSelected ? 1.2 : 1.0}
        />
      </div>
    </AdvancedMarker>
  );
};

// Modern Places API (New) Autocomplete Widget using AutocompleteSuggestion + SessionToken
const PlacesSiteSearchBox: React.FC<{
  disabled?: boolean;
  initialValue?: string;
  onSelectPlace: (placeResult: {
    latitude: number;
    longitude: number;
    formattedAddress: string;
    placeId: string;
  }) => void;
  onFallbackGeocode: (addressText: string) => void;
  isGeocoding: boolean;
}> = ({ disabled, initialValue = '', onSelectPlace, onFallbackGeocode, isGeocoding }) => {
  const placesLib = useMapsLibrary('places');
  const [inputValue, setInputValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const isUserTypingRef = useRef<boolean>(false);

  useEffect(() => {
    isUserTypingRef.current = false;
    setInputValue(initialValue);
    setSuggestions([]);
  }, [initialValue]);

  useEffect(() => {
    if (!placesLib || disabled || !isUserTypingRef.current) return;
    const trimmed = inputValue.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        setLoadingSuggestions(true);
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          includedRegionCodes: ['in'],
          sessionToken: sessionTokenRef.current,
        });
        setSuggestions(res.suggestions || []);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      } finally {
        setLoadingSuggestions(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [placesLib, inputValue, disabled]);

  const handleChooseSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      });
      const loc = place.location;
      if (loc) {
        const formatted = place.formattedAddress || place.displayName || inputValue;
        isUserTypingRef.current = false;
        setInputValue(formatted);
        setSuggestions([]);
        onSelectPlace({
          latitude: loc.lat(),
          longitude: loc.lng(),
          formattedAddress: formatted,
          placeId: place.id || '',
        });
      }
      sessionTokenRef.current = null;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={inputValue}
            disabled={disabled}
            onChange={(e) => {
              isUserTypingRef.current = true;
              setInputValue(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputValue.trim()) {
                e.preventDefault();
                isUserTypingRef.current = false;
                setSuggestions([]);
                onFallbackGeocode(inputValue.trim());
              }
            }}
            placeholder="Search site address or landmark in India..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#F4EEE4] dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
          />
        </div>
        <button
          type="button"
          disabled={disabled || isGeocoding || !inputValue.trim()}
          onClick={() => {
            setSuggestions([]);
            onFallbackGeocode(inputValue.trim());
          }}
          className="px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-50 transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
        >
          {isGeocoding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
          <span>Geocode</span>
        </button>
      </div>

      {(loadingSuggestions || suggestions.length > 0) && (
        <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto">
          {loadingSuggestions && suggestions.length === 0 && (
            <div className="px-3 py-2.5 text-xs text-[#718078] dark:text-[#9BB1A7] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Searching Google Places...</span>
            </div>
          )}
          {suggestions.map((s, idx) => (
            <button
              key={s.placePrediction?.placeId || idx}
              type="button"
              onClick={() => void handleChooseSuggestion(s)}
              className="w-full px-3 py-2 text-left text-xs hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] border-b last:border-b-0 border-[#E8DFD2]/60 dark:border-[#1C3D34]/60 flex items-start gap-2 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#062B23] dark:text-[#E8C58C] mt-0.5 shrink-0" />
              <span className="text-[#26352F] dark:text-[#F0ECE3]">
                {s.placePrediction?.text?.text || 'Selected Location'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const MapsApiStatusAlert: React.FC = () => {
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
    return (
      <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] dark:text-[#FCA5A5]">
        Unable to initialize the Google Maps JavaScript SDK. Please verify API key restrictions or quota status.
      </div>
    );
  }
  if (!isLoaded) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#718078] dark:text-[#9BB1A7]">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#062B23] dark:text-[#E8C58C]" />
        <span>Loading Google Maps Platform interactive canvas...</span>
      </div>
    );
  }
  return null;
};

// --- Main Workspace Component ---

interface ProjectLocationMapWorkspaceProps {
  embedded?: boolean;
  onOpen3DBim?: (projectId?: string) => void;
}

export const ProjectLocationMapWorkspace: React.FC<ProjectLocationMapWorkspaceProps> = ({
  embedded = false,
  onOpen3DBim,
}) => {
  const {
    projects: erpProjects,
    activeProjectId,
    setActiveProjectId,
    navigateTo,
    theme,
    hasPermission,
  } = useERP();

  const canEditPins = hasPermission('site_operations', 'edit');

  const envViteKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    envViteKey && envViteKey !== 'MY_GOOGLE_MAPS_API_KEY' ? envViteKey : ''
  );
  const [configLoading, setConfigLoading] = useState<boolean>(!mapsApiKey);

  const [geoProjects, setGeoProjects] = useState<ProjectGeoRecord[]>([]);
  const [trackingLogs, setTrackingLogs] = useState<LocationTrackingLog[]>([]);
  const [loadingGeo, setLoadingGeo] = useState<boolean>(true);
  const [syncingAll, setSyncingAll] = useState<boolean>(false);
  const [geocodingSingle, setGeocodingSingle] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Map UI state
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite' | 'hybrid' | 'terrain'>('roadmap');
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [pinCalibrationMode, setPinCalibrationMode] = useState<boolean>(false);
  const [focusTrigger, setFocusTrigger] = useState<number>(0);
  const [fitAllTrigger, setFitAllTrigger] = useState<number>(0);
  const [infoProject, setInfoProject] = useState<ProjectGeoRecord | null>(null);
  const [infoAnchorMarker, setInfoAnchorMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  // Live Field GPS Tracking state
  const [liveGps, setLiveGps] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
    resolvedAddress: string;
    capturedAt: string;
  } | null>(null);
  const [gpsWatching, setGpsWatching] = useState<boolean>(false);
  const [gpsBusy, setGpsBusy] = useState<boolean>(false);
  const [checkinNotes, setCheckinNotes] = useState<string>('');
  const [submittingCheckin, setSubmittingCheckin] = useState<boolean>(false);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Supply Chain / Dispatch Route state
  const [routeOriginId, setRouteOriginId] = useState<string>('PRJ-TAL-HUB');
  const [routeTravelMode, setRouteTravelMode] = useState<'DRIVE' | 'TWO_WHEELER' | 'WALK'>('DRIVE');
  const [computingRoute, setComputingRoute] = useState<boolean>(false);
  const [activeRoute, setActiveRoute] = useState<RouteSummaryState | null>(null);

  // Geofence radius editor for selected project
  const [radiusDraftM, setRadiusDraftM] = useState<number>(350);

  // Fetch client Maps key if not bundled via VITE_ env
  useEffect(() => {
    if (mapsApiKey) {
      setConfigLoading(false);
      return;
    }
    let cancelled = false;
    apiFetch('/api/maps/client-config', { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.apiKey) {
          setMapsApiKey(String(data.apiKey));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mapsApiKey]);

  const loadProjectsAndLogs = useCallback(async (autoGeocode = false) => {
    try {
      if (autoGeocode) setSyncingAll(true);
      else setLoadingGeo(true);

      const [projRes, logsRes] = await Promise.all([
        apiFetch(`/api/maps/projects${autoGeocode ? '?autoGeocode=true' : ''}`, {
          headers: getAuthHeaders(),
        }),
        apiFetch('/api/maps/tracking-logs', { headers: getAuthHeaders() }),
      ]);

      const projData = await projRes.json().catch(() => ({}));
      if (projRes.status === 429 || projData?.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (projRes.ok && Array.isArray(projData.projects)) {
        setGeoProjects(projData.projects);
      }

      const logsData = await logsRes.json().catch(() => ({}));
      if (logsRes.ok && Array.isArray(logsData.logs)) {
        setTrackingLogs(logsData.logs);
      }
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Unable to load project location data from the server.',
      });
    } finally {
      setLoadingGeo(false);
      setSyncingAll(false);
    }
  }, []);

  useEffect(() => {
    void loadProjectsAndLogs(true);
  }, [loadProjectsAndLogs]);

  // Merge live ERP project metadata with persisted DB geolocation records
  const mergedProjects = useMemo<ProjectGeoRecord[]>(() => {
    const byId: Record<string, ProjectGeoRecord> = {};
    geoProjects.forEach((g) => {
      byId[g.id] = g;
    });

    const combined: ProjectGeoRecord[] = erpProjects.map((p) => {
      const dbRec = byId[p.id];
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        city: p.city,
        location: p.location,
        siteName: dbRec?.siteName || p.activeSiteFocus.slice(0, 60) || p.location,
        status: p.status,
        progress: p.progress,
        workforceCount: p.workforceCount,
        pendingApprovalsCount: p.pendingApprovalsCount,
        isCustom: dbRec?.isCustom ?? false,
        latitude: dbRec?.latitude ?? null,
        longitude: dbRec?.longitude ?? null,
        formattedAddress: dbRec?.formattedAddress ?? null,
        placeId: dbRec?.placeId ?? null,
        geofenceRadiusM: dbRec?.geofenceRadiusM ?? 350,
        geocodedAt: dbRec?.geocodedAt ?? null,
        updatedAt: dbRec?.updatedAt ?? new Date().toISOString(),
      };
    });

    geoProjects.forEach((g) => {
      if (!combined.some((c) => c.id === g.id)) {
        combined.push(g);
      }
    });

    return combined;
  }, [erpProjects, geoProjects]);

  const selectedProject = useMemo(() => {
    return (
      mergedProjects.find((p) => p.id === activeProjectId) || mergedProjects[0] || null
    );
  }, [mergedProjects, activeProjectId]);

  useEffect(() => {
    if (selectedProject) {
      setRadiusDraftM(selectedProject.geofenceRadiusM || 350);
    }
  }, [selectedProject]);

  const pinnedProjects = useMemo(
    () =>
      mergedProjects.filter(
        (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
      ),
    [mergedProjects]
  );

  const selectedSiteCoords = useMemo<LatLngLiteral | null>(() => {
    if (
      selectedProject &&
      typeof selectedProject.latitude === 'number' &&
      typeof selectedProject.longitude === 'number'
    ) {
      return { lat: selectedProject.latitude, lng: selectedProject.longitude };
    }
    return null;
  }, [selectedProject]);

  const allPinLatLngs = useMemo<LatLngLiteral[]>(
    () =>
      pinnedProjects.map((p) => ({
        lat: p.latitude as number,
        lng: p.longitude as number,
      })),
    [pinnedProjects]
  );

  // Trigger Fit All once on initial coordinates load
  const initialFitDoneRef = useRef(false);
  useEffect(() => {
    if (!initialFitDoneRef.current && allPinLatLngs.length > 0) {
      initialFitDoneRef.current = true;
      setFitAllTrigger((c) => c + 1);
    }
  }, [allPinLatLngs]);

  // Cleanup geolocation watch on unmount
  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  const liveDistanceFromSelectedM = useMemo(() => {
    if (!liveGps || !selectedSiteCoords) return null;
    return haversineMetersClient(
      liveGps.lat,
      liveGps.lng,
      selectedSiteCoords.lat,
      selectedSiteCoords.lng
    );
  }, [liveGps, selectedSiteCoords]);

  const isInsideSelectedGeofence = useMemo(() => {
    if (liveDistanceFromSelectedM === null || !selectedProject) return false;
    return liveDistanceFromSelectedM <= (selectedProject.geofenceRadiusM || 350);
  }, [liveDistanceFromSelectedM, selectedProject]);

  const reverseGeocodeCoordinate = useCallback(async (lat: number, lng: number): Promise<string> => {
    try {
      const res = await apiFetch('/api/maps/reverse-geocode', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ lat, lng }),
      });
      const data = await res.json().catch(() => ({}));
      if (dispatchQuotaExceededIfNeeded(res.status, data)) {
        return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      }
      if (res.ok && data.formattedAddress) {
        return String(data.formattedAddress);
      }
    } catch {
      // fall through
    }
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }, []);

  const handlePersistProjectPin = useCallback(
    async (
      proj: ProjectGeoRecord,
      coords: LatLngLiteral,
      formattedAddress: string,
      placeId: string,
      geofenceRadiusM: number
    ) => {
      try {
        const res = await apiFetch('/api/maps/update-pin', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            projectId: proj.id,
            code: proj.code,
            name: proj.name,
            city: proj.city,
            location: proj.location,
            siteName: proj.siteName,
            status: proj.status,
            progress: proj.progress,
            workforceCount: proj.workforceCount,
            latitude: coords.lat,
            longitude: coords.lng,
            formattedAddress,
            placeId,
            geofenceRadiusM,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStatusBanner({
            type: 'error',
            text: data.error || 'Failed updating project location pin.',
          });
          return;
        }
        setStatusBanner({
          type: 'info',
          text: `Saved verified site pin & ${geofenceRadiusM}m geofence for ${proj.name}.`,
        });
        await loadProjectsAndLogs(false);
        setFocusTrigger((c) => c + 1);
      } catch {
        setStatusBanner({
          type: 'error',
          text: 'Network error while saving project site coordinates.',
        });
      }
    },
    [loadProjectsAndLogs]
  );

  const handleGeocodeAddress = useCallback(
    async (addressText: string) => {
      if (!selectedProject || !addressText.trim()) return;
      setGeocodingSingle(true);
      setStatusBanner(null);
      try {
        const res = await apiFetch('/api/maps/geocode', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            address: addressText.trim(),
            projectId: selectedProject.id,
            geofenceRadiusM: radiusDraftM,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (dispatchQuotaExceededIfNeeded(res.status, data)) {
          setStatusBanner({
            type: 'error',
            text: 'Google Maps Geocoding quota exceeded. Check the quota banner above.',
          });
          return;
        }
        if (!res.ok || typeof data.latitude !== 'number') {
          setStatusBanner({
            type: 'error',
            text: data.error || 'Could not locate coordinates for that address.',
          });
          return;
        }
        await loadProjectsAndLogs(false);
        setFocusTrigger((c) => c + 1);
        setStatusBanner({
          type: 'info',
          text: `Geocoded & pinned "${data.formattedAddress || addressText}" for ${selectedProject.code}.`,
        });
      } catch {
        setStatusBanner({
          type: 'error',
          text: 'Geocoding request failed. Check server connectivity.',
        });
      } finally {
        setGeocodingSingle(false);
      }
    },
    [selectedProject, radiusDraftM, loadProjectsAndLogs]
  );

  const handleMapClick = useCallback(
    async (ev: MapMouseEvent) => {
      if (!pinCalibrationMode || !selectedProject || !canEditPins || !ev.detail.latLng) return;
      const lat = ev.detail.latLng.lat;
      const lng = ev.detail.latLng.lng;
      setPinCalibrationMode(false);
      const addr = await reverseGeocodeCoordinate(lat, lng);
      await handlePersistProjectPin(selectedProject, { lat, lng }, addr, '', radiusDraftM);
    },
    [pinCalibrationMode, selectedProject, canEditPins, reverseGeocodeCoordinate, handlePersistProjectPin, radiusDraftM]
  );

  const captureSingleGpsFix = useCallback(() => {
    if (!navigator.geolocation) {
      setStatusBanner({
        type: 'error',
        text: 'Browser Geolocation API is unavailable in this environment.',
      });
      return;
    }
    setGpsBusy(true);
    setStatusBanner(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyM = Math.round(pos.coords.accuracy || 0);
        const resolvedAddress = await reverseGeocodeCoordinate(lat, lng);
        setLiveGps({
          lat,
          lng,
          accuracyM,
          resolvedAddress,
          capturedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        });
        setGpsBusy(false);
      },
      (err) => {
        setGpsBusy(false);
        setStatusBanner({
          type: 'error',
          text: `GPS permission or signal unavailable (${err.message}).`,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    );
  }, [reverseGeocodeCoordinate]);

  const toggleLiveWatchGps = useCallback(() => {
    if (!navigator.geolocation) {
      setStatusBanner({
        type: 'error',
        text: 'Browser Geolocation API is unavailable in this environment.',
      });
      return;
    }
    if (gpsWatching) {
      if (gpsWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      setGpsWatching(false);
      return;
    }

    setGpsBusy(true);
    setGpsWatching(true);
    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyM = Math.round(pos.coords.accuracy || 0);
        const resolvedAddress = await reverseGeocodeCoordinate(lat, lng);
        setLiveGps({
          lat,
          lng,
          accuracyM,
          resolvedAddress,
          capturedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        });
        setGpsBusy(false);
      },
      (err) => {
        setGpsBusy(false);
        setGpsWatching(false);
        setStatusBanner({
          type: 'error',
          text: `Live GPS watch paused (${err.message}).`,
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  }, [gpsWatching, reverseGeocodeCoordinate]);

  const handleLogSiteCheckin = useCallback(async () => {
    if (!selectedProject || !liveGps) return;
    setSubmittingCheckin(true);
    try {
      const res = await apiFetch('/api/maps/track-location', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProject.id,
          projectName: selectedProject.name,
          eventType: 'GPS_CHECKIN',
          latitude: liveGps.lat,
          longitude: liveGps.lng,
          accuracyM: liveGps.accuracyM,
          resolvedAddress: liveGps.resolvedAddress,
          notes:
            checkinNotes.trim() ||
            `Field GPS check-in (${liveGps.accuracyM}m accuracy)`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusBanner({
          type: 'error',
          text: data.error || 'Failed recording GPS check-in.',
        });
        return;
      }
      setCheckinNotes('');
      setStatusBanner({
        type: 'info',
        text: `Logged GPS Site Check-In for ${selectedProject.code} (${
          data.log?.insideGeofence ? 'Verified Inside Site Geofence' : 'Off-Site Distance Recorded'
        }).`,
      });
      await loadProjectsAndLogs(false);
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error recording GPS check-in.' });
    } finally {
      setSubmittingCheckin(false);
    }
  }, [selectedProject, liveGps, checkinNotes, loadProjectsAndLogs]);

  const handleComputeRoute = useCallback(async () => {
    if (!selectedProject || !selectedSiteCoords) {
      setStatusBanner({
        type: 'error',
        text: 'Select a project with verified coordinates to compute a supply route.',
      });
      return;
    }

    let originCoords: LatLngLiteral | null = null;
    let originLabel = '';

    if (routeOriginId === 'LIVE_GPS') {
      if (!liveGps) {
        setStatusBanner({
          type: 'error',
          text: 'Capture a Live GPS fix first before routing from your current location.',
        });
        return;
      }
      originCoords = { lat: liveGps.lat, lng: liveGps.lng };
      originLabel = 'Current Engineer GPS Position';
    } else {
      const originProj = mergedProjects.find((p) => p.id === routeOriginId);
      if (
        !originProj ||
        typeof originProj.latitude !== 'number' ||
        typeof originProj.longitude !== 'number'
      ) {
        setStatusBanner({
          type: 'error',
          text: 'Origin project does not have verified GPS coordinates yet.',
        });
        return;
      }
      originCoords = { lat: originProj.latitude, lng: originProj.longitude };
      originLabel = `${originProj.code} (${originProj.city})`;
    }

    setComputingRoute(true);
    setStatusBanner(null);

    try {
      const res = await apiFetch('/api/maps/route', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          origin: originCoords,
          destination: selectedSiteCoords,
          travelMode: routeTravelMode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (dispatchQuotaExceededIfNeeded(res.status, data)) {
        setStatusBanner({
          type: 'error',
          text: 'Google Maps Routes API quota exceeded. Check the quota banner above.',
        });
        return;
      }
      if (!res.ok || !data.encodedPolyline) {
        setStatusBanner({
          type: 'error',
          text: data.error || 'No route available between these two locations.',
        });
        return;
      }

      setActiveRoute({
        originLabel,
        destinationLabel: `${selectedProject.code} · ${selectedProject.name}`,
        travelMode: routeTravelMode,
        distanceMeters: Number(data.distanceMeters || 0),
        durationText: formatDurationSeconds(data.duration),
        encodedPolyline: String(data.encodedPolyline),
      });
    } catch {
      setStatusBanner({ type: 'error', text: 'Failed calling Routes API proxy.' });
    } finally {
      setComputingRoute(false);
    }
  }, [selectedProject, selectedSiteCoords, routeOriginId, liveGps, mergedProjects, routeTravelMode]);

  const routeOriginMarkerCoords = useMemo<LatLngLiteral | null>(() => {
    if (!activeRoute) return null;
    if (routeOriginId === 'LIVE_GPS' && liveGps) return { lat: liveGps.lat, lng: liveGps.lng };
    const p = mergedProjects.find((item) => item.id === routeOriginId);
    if (p && typeof p.latitude === 'number' && typeof p.longitude === 'number') {
      return { lat: p.latitude, lng: p.longitude };
    }
    return null;
  }, [activeRoute, routeOriginId, liveGps, mergedProjects]);

  const totalWorkforce = useMemo(
    () => mergedProjects.reduce((sum, p) => sum + (p.workforceCount || 0), 0),
    [mergedProjects]
  );

  const selectedLogs = useMemo(
    () =>
      selectedProject
        ? trackingLogs.filter((l) => l.projectId === selectedProject.id).slice(0, 15)
        : trackingLogs.slice(0, 15),
    [trackingLogs, selectedProject]
  );

  return (
    <div className="space-y-5">
      {/* Top Header Strip */}
      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 lg:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#062B23] text-[#E8C58C] flex items-center justify-center shrink-0">
              <Radar className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Project Location &amp; Live Site GPS Tracking
              </h1>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Real-time pan-India construction site mapping, geofence attendance verification &amp; Taloja supply route dispatch
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadProjectsAndLogs(true)}
            disabled={syncingAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Verifying Sites...' : 'Sync Site Coordinates'}</span>
          </button>

          <button
            type="button"
            onClick={() => setFitAllTrigger((c) => c + 1)}
            disabled={allPinLatLngs.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] disabled:opacity-50 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#062B23] dark:text-[#E8C58C]" />
            <span>Fit All Sites</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpen3DBim) {
                onOpen3DBim(selectedProject?.id || activeProjectId);
              } else {
                navigateTo('executive', '3d-intelligence');
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] cursor-pointer"
          >
            <Box className="w-3.5 h-3.5 text-[#E8C58C]" />
            <span>{embedded ? 'Open Project 3D Twin' : 'Open 3D BIM'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#B99A65] dark:text-[#E8C58C]">
            Geotagged Active Sites
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
              {pinnedProjects.length} / {mergedProjects.length}
            </span>
            <MapPin className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#B99A65] dark:text-[#E8C58C]">
            Deployed Site Workforce
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
              {totalWorkforce.toLocaleString('en-IN')}
            </span>
            <Users className="w-4 h-4 text-[#27865A]" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#B99A65] dark:text-[#E8C58C]">
            Active Site Geofence
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
              {selectedProject ? `${selectedProject.geofenceRadiusM} m` : '350 m'}
            </span>
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#B99A65] dark:text-[#E8C58C]">
            Recorded GPS Check-Ins
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
              {trackingLogs.length}
            </span>
            <LocateFixed className="w-4 h-4 text-[#D69A28]" />
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            statusBanner.type === 'error'
              ? 'bg-[#DC5555]/10 border-[#DC5555]/30 text-[#DC5555] dark:text-[#FCA5A5]'
              : 'bg-[#10B981]/10 border-[#10B981]/30 text-[#062B23] dark:text-[#6EE7B7]'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {configLoading ? (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-10 flex items-center justify-center gap-3 text-xs text-[#718078] dark:text-[#9BB1A7]">
          <Loader2 className="w-4 h-4 animate-spin text-[#062B23] dark:text-[#E8C58C]" />
          <span>Initializing Google Maps Platform configuration...</span>
        </div>
      ) : !mapsApiKey ? (
        <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-8 text-center space-y-2">
          <MapPin className="w-8 h-8 text-[#B99A65] mx-auto" />
          <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Google Maps Platform Key Pending
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] max-w-md mx-auto">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> or{' '}
            <code className="font-mono">GOOGLE_MAPS_API_KEY</code> in the environment and restart the dev server to activate live map tiles.
          </p>
        </div>
      ) : (
        <APIProvider
          apiKey={mapsApiKey}
          language="en"
          region="IN"
          libraries={['marker', 'places', 'routes', 'geometry']}
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left Sidebar: Project Sites & GPS Tools */}
            <div className="xl:col-span-4 space-y-4">
              {/* Project Directory Selector */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                    Portfolio Sites ({mergedProjects.length})
                  </h2>
                  {loadingGeo && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B99A65]" />}
                </div>

                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                  {mergedProjects.map((proj) => {
                    const isActive = selectedProject?.id === proj.id;
                    const isPinned =
                      typeof proj.latitude === 'number' && typeof proj.longitude === 'number';
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          setActiveProjectId(proj.id);
                          setInfoProject(proj);
                          setFocusTrigger((c) => c + 1);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#062B23] text-white border-[#062B23] dark:border-[#E8C58C]'
                            : 'bg-[#F4EEE4]/60 dark:bg-[#133A2F]/70 border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`font-mono text-[10px] font-bold ${
                                  isActive ? 'text-[#E8C58C]' : 'text-[#B99A65] dark:text-[#E8C58C]'
                                }`}
                              >
                                {proj.code}
                              </span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  proj.status === 'At Risk'
                                    ? 'text-amber-400'
                                    : proj.status === 'Delayed'
                                      ? 'text-red-400'
                                      : isActive
                                        ? 'text-emerald-300'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                · {proj.status}
                              </span>
                            </div>
                            <div className="text-xs font-bold truncate mt-0.5">{proj.name}</div>
                            <div
                              className={`text-[11px] truncate mt-0.5 ${
                                isActive ? 'text-[#C4D2CB]' : 'text-[#718078] dark:text-[#9BB1A7]'
                              }`}
                            >
                              {proj.location}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-xs font-bold">{proj.progress}%</div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                isPinned
                                  ? isActive
                                    ? 'text-[#E8C58C]'
                                    : 'text-[#10B981]'
                                  : 'text-amber-500'
                              }`}
                            >
                              {isPinned ? 'GPS Pinned' : 'Unverified'}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Site Location Verification & Geofence Calibration */}
              {selectedProject && (
                <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C] flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Site Pin &amp; Address Verification</span>
                    </h2>
                    {canEditPins && (
                      <button
                        type="button"
                        onClick={() => setPinCalibrationMode((m) => !m)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                          pinCalibrationMode
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34]'
                        }`}
                      >
                        {pinCalibrationMode ? 'Click Map to Drop Pin...' : 'Reposition Pin'}
                      </button>
                    )}
                  </div>

                  <PlacesSiteSearchBox
                    disabled={!canEditPins}
                    initialValue={selectedProject.formattedAddress || selectedProject.location}
                    isGeocoding={geocodingSingle}
                    onFallbackGeocode={(addr) => void handleGeocodeAddress(addr)}
                    onSelectPlace={(place) => {
                      if (!canEditPins) return;
                      void handlePersistProjectPin(
                        selectedProject,
                        { lat: place.latitude, lng: place.longitude },
                        place.formattedAddress,
                        place.placeId,
                        radiusDraftM
                      );
                    }}
                  />

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 rounded-lg bg-[#F4EEE4]/70 dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <div className="text-[10px] text-[#B99A65] dark:text-[#E8C58C] uppercase">
                        Site Latitude / Lng
                      </div>
                      <div className="font-mono text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                        {selectedSiteCoords
                          ? `${selectedSiteCoords.lat.toFixed(5)}, ${selectedSiteCoords.lng.toFixed(5)}`
                          : 'Not yet pinned'}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#F4EEE4]/70 dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <label className="block text-[10px] text-[#B99A65] dark:text-[#E8C58C] uppercase">
                        Geofence Radius (m)
                      </label>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <input
                          type="number"
                          min={50}
                          max={5000}
                          step={50}
                          disabled={!canEditPins}
                          value={radiusDraftM}
                          onChange={(e) => setRadiusDraftM(Number(e.target.value) || 350)}
                          className="w-20 px-1.5 py-0.5 rounded bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs text-[#26352F] dark:text-[#F0ECE3]"
                        />
                        {canEditPins && selectedSiteCoords && (
                          <button
                            type="button"
                            onClick={() =>
                              void handlePersistProjectPin(
                                selectedProject,
                                selectedSiteCoords,
                                selectedProject.formattedAddress || selectedProject.location,
                                selectedProject.placeId || '',
                                radiusDraftM
                              )
                            }
                            className="px-2 py-0.5 rounded bg-[#062B23] text-white text-[10px] font-semibold cursor-pointer"
                          >
                            Apply
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Live Field GPS Check-In & Geofence Monitor */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C] flex items-center gap-1.5">
                    <LocateFixed className="w-3.5 h-3.5" />
                    <span>Live Field GPS &amp; Geofence Check-In</span>
                  </h2>
                  {liveGps && (
                    <span className="font-mono text-[10px] text-[#10B981]">
                      ±{liveGps.accuracyM}m · {liveGps.capturedAt}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Explicitly capture your current device GPS coordinates to verify site attendance inside the project geofence.
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={captureSingleGpsFix}
                    disabled={gpsBusy}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-60 cursor-pointer"
                  >
                    {gpsBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5 text-[#E8C58C]" />
                    )}
                    <span>Capture GPS Fix</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleLiveWatchGps}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      gpsWatching
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34]'
                    }`}
                  >
                    <Radar className={`w-3.5 h-3.5 ${gpsWatching ? 'animate-pulse' : ''}`} />
                    <span>{gpsWatching ? 'Live Tracking On' : 'Watch Live'}</span>
                  </button>
                </div>

                {liveGps && (
                  <div className="p-3 rounded-xl bg-[#F4EEE4]/70 dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {liveGps.lat.toFixed(5)}, {liveGps.lng.toFixed(5)}
                      </span>
                      {liveDistanceFromSelectedM !== null && (
                        <span
                          className={`font-semibold text-[11px] ${
                            isInsideSelectedGeofence
                              ? 'text-[#27865A] dark:text-[#E8C58C]'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isInsideSelectedGeofence
                            ? `Inside Geofence (${liveDistanceFromSelectedM} m)`
                            : `${(liveDistanceFromSelectedM / 1000).toFixed(2)} km from Site`}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      {liveGps.resolvedAddress}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={checkinNotes}
                        onChange={(e) => setCheckinNotes(e.target.value)}
                        placeholder="Optional site note (e.g., L12 Slab Inspection)..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleLogSiteCheckin()}
                        disabled={submittingCheckin || !selectedProject}
                        className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {submittingCheckin ? 'Saving...' : 'Log Check-In'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Supply Chain & Logistics Route Calculator */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" />
                  <span>Supply &amp; Dispatch Route Tracker</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Dispatch Origin
                    </label>
                    <select
                      value={routeOriginId}
                      onChange={(e) => setRouteOriginId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#F4EEE4] dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3]"
                    >
                      <option value="PRJ-TAL-HUB">Taloja Central Batching Hub</option>
                      {liveGps && <option value="LIVE_GPS">My Live GPS Position</option>}
                      {pinnedProjects
                        .filter((p) => p.id !== 'PRJ-TAL-HUB' && p.id !== selectedProject?.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.city}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Transit Mode
                    </label>
                    <select
                      value={routeTravelMode}
                      onChange={(e) =>
                        setRouteTravelMode(e.target.value as 'DRIVE' | 'TWO_WHEELER' | 'WALK')
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#F4EEE4] dark:bg-[#061814] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#26352F] dark:text-[#F0ECE3]"
                    >
                      <option value="DRIVE">RMC / Heavy Truck (Drive)</option>
                      <option value="TWO_WHEELER">Field Supervisor (Two-Wheeler)</option>
                      <option value="WALK">Site Walk Inspection</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleComputeRoute()}
                    disabled={computingRoute || !selectedSiteCoords}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-50 cursor-pointer"
                  >
                    {computingRoute ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RouteIcon className="w-3.5 h-3.5 text-[#E8C58C]" />
                    )}
                    <span>
                      Compute Route to {selectedProject?.code || 'Site'}
                    </span>
                  </button>

                  {activeRoute && (
                    <button
                      type="button"
                      onClick={() => setActiveRoute(null)}
                      className="px-2.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs text-[#718078] hover:text-[#26352F] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {activeRoute && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-[#062B23] dark:text-[#6EE7B7]">
                      <span>{(activeRoute.distanceMeters / 1000).toFixed(1)} km</span>
                      <span>ETA: {activeRoute.durationText}</span>
                    </div>
                    <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      {activeRoute.originLabel} → {activeRoute.destinationLabel}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Main Map + Telemetry Feed */}
            <div className="xl:col-span-8 space-y-4">
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                {/* Map Toolbar */}
                <div className="px-4 py-2.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3 bg-[#F8F5EF]/60 dark:bg-[#0B221D]">
                  <div className="flex items-center gap-2 text-xs">
                    <HardHat className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
                    <span className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                      {selectedProject ? `${selectedProject.code} — ${selectedProject.name}` : 'All SAMS Sites'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] p-0.5">
                      {(['roadmap', 'satellite', 'hybrid', 'terrain'] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setMapTypeId(type)}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer ${
                            mapTypeId === type
                              ? 'bg-[#062B23] text-white'
                              : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F]'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTraffic((t) => !t)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        showTraffic
                          ? 'bg-[#062B23] text-white border-[#062B23]'
                          : 'bg-white dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Live Traffic</span>
                    </button>
                  </div>
                </div>

                <div className="px-4 py-1.5">
                  <MapsApiStatusAlert />
                </div>

                {/* Explicit Height Map Container (CF2 Compliance) */}
                <div className="relative w-full h-[540px] lg:h-[580px]">
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={selectedSiteCoords || INDIA_DEFAULT_CENTER}
                    defaultZoom={selectedSiteCoords ? 14 : 5}
                    mapTypeId={mapTypeId}
                    colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
                    gestureHandling="greedy"
                    streetViewControl={true}
                    fullscreenControl={true}
                    onClick={(ev) => void handleMapClick(ev)}
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <MapCameraController
                      focusTarget={selectedSiteCoords}
                      focusTrigger={focusTrigger}
                      fitAllPoints={allPinLatLngs}
                      fitAllTrigger={fitAllTrigger}
                    />

                    <TrafficOverlayController enabled={showTraffic} />

                    {selectedProject && selectedSiteCoords && (
                      <GeofenceOverlay
                        center={selectedSiteCoords}
                        radiusM={selectedProject.geofenceRadiusM || 350}
                        status={selectedProject.status}
                      />
                    )}

                    <RoutePolylineController
                      encodedPolyline={activeRoute?.encodedPolyline}
                      origin={routeOriginMarkerCoords}
                      destination={selectedSiteCoords}
                    />

                    {pinnedProjects.map((proj) => (
                      <ProjectSiteMarker
                        key={proj.id}
                        project={proj}
                        isSelected={selectedProject?.id === proj.id}
                        isInfoOpen={infoProject?.id === proj.id}
                        onSelect={(marker) => {
                          setActiveProjectId(proj.id);
                          setInfoProject(proj);
                          setInfoAnchorMarker(marker);
                        }}
                      />
                    ))}

                    {liveGps && (
                      <AdvancedMarker
                        position={{ lat: liveGps.lat, lng: liveGps.lng }}
                        title="Your Live GPS Position"
                        zIndex={1200}
                      >
                        <div className="relative flex items-center justify-center">
                          <span className="absolute w-7 h-7 rounded-full bg-[#B99A65]/30 animate-ping" />
                          <span className="w-4 h-4 rounded-full bg-[#062B23] border-2 border-white shadow-md" />
                        </div>
                      </AdvancedMarker>
                    )}

                    {infoProject &&
                      infoAnchorMarker &&
                      typeof infoProject.latitude === 'number' &&
                      typeof infoProject.longitude === 'number' && (
                        <InfoWindow
                          anchor={infoAnchorMarker}
                          onCloseClick={() => {
                            setInfoProject(null);
                            setInfoAnchorMarker(null);
                          }}
                        >
                          <div className="p-1 max-w-[260px] text-[#17211E] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold text-[#062B23]">
                                {infoProject.code}
                              </span>
                              <span className="text-[10px] font-bold text-emerald-700">
                                {infoProject.progress}% Complete
                              </span>
                            </div>
                            <div className="text-xs font-bold leading-snug">{infoProject.name}</div>
                            <div className="text-[11px] text-[#4E5A56]">
                              {infoProject.formattedAddress || infoProject.location}
                            </div>
                            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E8DFD2]">
                              <span>Workforce: {infoProject.workforceCount}</span>
                              <span>Geofence: {infoProject.geofenceRadiusM}m</span>
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${infoProject.latitude},${infoProject.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Open in Google Maps</span>
                              </a>
                            </div>
                          </div>
                        </InfoWindow>
                      )}
                  </GoogleMap>

                  {pinCalibrationMode && (
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold shadow-lg pointer-events-none flex items-center gap-2">
                      <Navigation className="w-3.5 h-3.5" />
                      <span>
                        Click anywhere on the map to move the {selectedProject?.code} site pin
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Site GPS Check-In & Location Activity Feed */}
              <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      Site Location &amp; GPS Check-In Feed
                    </h2>
                    <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      Persisted field attendance pings and verified site pin updates
                      {selectedProject ? ` for ${selectedProject.code}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C]">
                    {selectedLogs.length} entries
                  </span>
                </div>

                {selectedLogs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                    No GPS check-ins recorded for this site yet. Use &ldquo;Capture GPS Fix&rdquo; and &ldquo;Log Check-In&rdquo; to record field presence.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] text-[#B99A65] dark:text-[#E8C58C] text-[11px]">
                          <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                          <th className="py-2.5 px-3 font-semibold">Personnel</th>
                          <th className="py-2.5 px-3 font-semibold">Event</th>
                          <th className="py-2.5 px-3 font-semibold">Coordinates &amp; Address</th>
                          <th className="py-2.5 px-3 font-semibold">Geofence Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8DFD2]/60 dark:divide-[#1C3D34]">
                        {selectedLogs.map((log) => (
                          <tr
                            key={log.id}
                            className="hover:bg-[#F4EEE4]/50 dark:hover:bg-[#133A2F]/50"
                          >
                            <td className="py-2.5 px-3 font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap">
                              {new Date(log.trackedAt).toLocaleString('en-IN', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                {log.fullName}
                              </div>
                              <div className="text-[10px] font-mono text-[#B99A65]">
                                @{log.username} {log.employeeId ? `· ${log.employeeId}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px]">
                              {log.eventType}
                            </td>
                            <td className="py-2.5 px-3 max-w-[260px]">
                              <div className="font-mono text-[11px] text-[#26352F] dark:text-[#F0ECE3]">
                                {log.latitude.toFixed(5)}, {log.longitude.toFixed(5)}
                              </div>
                              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                                {log.resolvedAddress || log.notes || '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {log.insideGeofence ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    Inside{log.distanceFromSiteM !== null ? ` (${log.distanceFromSiteM}m)` : ''}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                  {log.distanceFromSiteM !== null
                                    ? `${(log.distanceFromSiteM / 1000).toFixed(2)} km away`
                                    : 'Recorded'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </APIProvider>
      )}
    </div>
  );
};
