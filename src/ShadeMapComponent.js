import React, { useEffect, useRef, useState } from 'react';
import ol from 'ol';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import { Feature } from 'ol';
import { Polygon } from 'ol/geom';
import { Style, Fill, Stroke } from 'ol/style';
import { fromLonLat, transform } from 'ol/proj';
import proj4 from 'proj4';
import { register } from 'ol/proj/proj4';

const ShadeMapComponent = () => {
  const mapRef = useRef();
  const mapInstanceRef = useRef();
  const stripSourceRef = useRef();
  const buildingSourceRef = useRef();
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);

  const API_KEY = "4DE48F63-BE67-3C6F-A4C4-CC34957CA90C";
  const SHADES_API_BASE = 'http://localhost:8080/api/v1/shades';

  useEffect(() => {
    // EPSG:5186 정의 및 등록
    proj4.defs(
      "EPSG:5186",
      "+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=600000 +ellps=GRS80 +units=m +no_defs"
    );
    register(proj4);

    // 벡터 소스 생성
    const stripSource = new VectorSource();
    const buildingSource = new VectorSource();
    stripSourceRef.current = stripSource;
    buildingSourceRef.current = buildingSource;

    // 레이어 생성
    const stripLayer = new VectorLayer({
      renderMode: 'image',
      source: stripSource
    });

    const buildingLayer = new VectorLayer({
      renderMode: 'image',
      source: buildingSource
    });

    // 지도 생성
    const map = new Map({
      target: mapRef.current,
      layers: [
        new TileLayer({
          source: new XYZ({
            url: `https://api.vworld.kr/req/wmts/1.0.0/${API_KEY}/Base/{z}/{y}/{x}.png`,
            maxZoom: 19,
            reprojectionErrorThreshold: 0.5
          })
        }),
        stripLayer,
        buildingLayer
      ],
      view: new View({
        projection: 'EPSG:3857',
        center: fromLonLat([127.3452384, 36.3593342]),
        zoom: 18
      })
    });

    mapInstanceRef.current = map;

    return () => {
      map.setTarget(null);
    };
  }, []);

  // 현재 위치 가져오기 함수
  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation이 지원되지 않는 브라우저입니다.'));
        return;
      }

      setIsLocationLoading(true);
      setLocationError(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const location = { latitude, longitude };
          setCurrentLocation(location);
          setIsLocationLoading(false);
          console.info('[LOCATION][SUCCESS]', location);
          resolve(location);
        },
        (error) => {
          setIsLocationLoading(false);
          let errorMessage = '위치 정보를 가져올 수 없습니다.';
          
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = '위치 정보 접근이 거부되었습니다.';
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage = '위치 정보를 사용할 수 없습니다.';
              break;
            case error.TIMEOUT:
              errorMessage = '위치 정보 요청이 시간 초과되었습니다.';
              break;
            default:
              errorMessage = '알 수 없는 오류가 발생했습니다.';
              break;
          }
          
          setLocationError(errorMessage);
          console.error('[LOCATION][ERROR]', { code: error.code, message: error.message });
          reject(new Error(errorMessage));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5분
        }
      );
    });
  };

  // 현재 시각을 ISO 형식으로 가져오기
  const getCurrentTime = () => {
    return new Date().toISOString();
  };

  // 유틸리티 함수들
  const removeClosingDuplicate = (ring) => {
    if (!Array.isArray(ring) || ring.length < 2) return ring || [];
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first && last && first[0] === last[0] && first[1] === last[1]) {
      return ring.slice(0, ring.length - 1);
    }
    return ring;
  };

  const ensureClosed = (ring) => {
    if (!Array.isArray(ring) || ring.length === 0) return ring || [];
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first && last && first[0] === last[0] && first[1] === last[1]) {
      return ring;
    }
    return ring.concat([first]);
  };

  const transformRing5186To3857 = (ring) => {
    return (Array.isArray(ring) ? ring : []).map((c) =>
      transform(c, 'EPSG:5186', 'EPSG:3857')
    );
  };

  const segmentLength = (a, b) => {
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    return Math.hypot(dx, dy);
  };

  const buildCumulativeLengths = (ring) => {
    const n = ring.length;
    const cum = [0];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const cur = ring[i];
      const nxt = ring[(i + 1) % n];
      total += segmentLength(cur, nxt);
      cum.push(total);
    }
    return { cum, total };
  };

  const interpolatePoint = (a, b, t) => {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };

  const resampleRingByCount = (ring, count) => {
    const n = ring.length;
    if (n === 0 || count < 2) return ring.slice();
    const { cum, total } = buildCumulativeLengths(ring);
    const step = total / count;
    const resampled = [];
    let target = 0;
    let segIdx = 0;
    for (let k = 0; k < count; k++) {
      const s = target;
      while (segIdx + 1 < cum.length && cum[segIdx + 1] < s) segIdx++;
      const segStartLen = cum[segIdx];
      const segEndLen = cum[segIdx + 1];
      const localT = (s - segStartLen) / Math.max(1e-9, (segEndLen - segStartLen));
      const a = ring[segIdx % n];
      const b = ring[(segIdx + 1) % n];
      resampled.push(interpolatePoint(a, b, Math.min(1, Math.max(0, localT))));
      target += step;
    }
    return resampled;
  };

  const createQuadFeatures = (origRing, shadeRing, sampleCount = 128) => {
    const features = [];
    const n = origRing.length;
    const m = shadeRing.length;
    if (n < 2 || m < 2) return features;

    const orr = resampleRingByCount(origRing, sampleCount);
    const shr = resampleRingByCount(shadeRing, sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const iNext = (i + 1) % sampleCount;
      const p0 = orr[i];
      const p1 = orr[iNext];
      const q1 = shr[iNext];
      const q0 = shr[i];
      const quad = [p0, p1, q1, q0, p0];
      const f = new Feature({ geometry: new Polygon([quad]) });
      f.setStyle(new Style({
        fill: new Fill({ color: 'rgba(255,165,0,0.35)' })
      }));
      features.push(f);
    }
    return features;
  };

  const renderStripsFromResult = (result) => {
    stripSourceRef.current.clear();
    buildingSourceRef.current.clear();
    const features = [];

    (Array.isArray(result) ? result : []).forEach((item, idx) => {
      const geo = item && item.shadeGeometryResults ? item.shadeGeometryResults : null;
      if (!geo) return;

      const originalRings = Array.isArray(geo.originalRings) ? geo.originalRings : [];
      const shadeRings = Array.isArray(geo.shadeRings) ? geo.shadeRings : [];

      const count = Math.min(originalRings.length, shadeRings.length);
      for (let r = 0; r < count; r++) {
        const orig3857 = removeClosingDuplicate(transformRing5186To3857(originalRings[r]));
        const shade3857 = removeClosingDuplicate(transformRing5186To3857(shadeRings[r]));

        // 실제 건물 표시
        const buildingRingClosed = ensureClosed(orig3857);
        const buildingFeature = new Feature({
          geometry: new Polygon([buildingRingClosed])
        });
        buildingFeature.setStyle(new Style({
          fill: new Fill({ color: 'rgba(255,165,0,0.28)' }),
          stroke: new Stroke({ color: 'rgba(0,0,0,0.85)', width: 2 })
        }));
        buildingSourceRef.current.addFeature(buildingFeature);

        const quads = createQuadFeatures(orig3857, shade3857, 256);
        features.push(...quads);
      }
    });

    stripSourceRef.current.addFeatures(features);
    if (features.length > 0 || buildingSourceRef.current.getFeatures().length > 0) {
      const extent = stripSourceRef.current.getExtent();
      mapInstanceRef.current.getView().fit(extent, { padding: [40, 40, 40, 40], duration: 300 });
      console.info('[SHADE-STRIP][RENDER]', { 
        featuresCount: features.length, 
        buildingCount: buildingSourceRef.current.getFeatures().length, 
        extent 
      });
    }
  };

  const buildShadesUrl = (params) => {
    const { latitude, longitude, radius, time, zoneId } = params;
    const search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      radius: String(radius),
      time,
      zoneId
    });
    return `${SHADES_API_BASE}?${search.toString()}`;
  };

  const fetchShades = async (params) => {
    const url = buildShadesUrl(params);
    const startedAt = Date.now();
    console.info('[SHADE-STRIP][REQUEST]', { url, params });
    
    setIsLoading(true);
    try {
      const res = await fetch(url);
      const durationMs = Date.now() - startedAt;
      if (!res.ok) {
        console.error('[SHADE-STRIP][RESPONSE][ERROR_STATUS]', { status: res.status, durationMs });
        throw new Error(`HTTP ${res.status}`);
      }
      console.info('[SHADE-STRIP][RESPONSE]', { status: res.status, durationMs });
      const data = await res.json();
      const result = Array.isArray(data && data.result) ? data.result : [];
      console.info('[SHADE-STRIP][DATA]', {
        apiStatus: data && data.status,
        message: data && data.message,
        resultLength: result.length
      });
      renderStripsFromResult(result);
    } catch (err) {
      console.error('[SHADE-STRIP][FETCH_ERROR]', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadShades = async () => {
    try {
      // 현재 위치 가져오기
      const location = await getCurrentLocation();
      
      // 현재 시각 가져오기
      const currentTime = getCurrentTime();
      
      // 그늘 데이터 조회
      await fetchShades({
        latitude: location.latitude,
        longitude: location.longitude,
        radius: 200,
        time: currentTime,
        zoneId: 'Asia/Seoul'
      });
    } catch (error) {
      console.error('[HANDLE_LOAD_SHADES][ERROR]', error);
      // 위치 정보 오류가 있어도 기본 위치로 그늘 데이터 조회
      if (error.message.includes('위치') || error.message.includes('Geolocation')) {
        console.warn('[HANDLE_LOAD_SHADES][FALLBACK] 기본 위치 사용');
        await fetchShades({
          latitude: 36.359284167107, // 기본 위치 (대전 주변)
          longitude: 127.34528208611,
          radius: 200,
          time: getCurrentTime(),
          zoneId: 'Asia/Seoul'
        });
      }
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div style={{
        position: 'absolute',
        top: '12px',
        left: '12px',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}>
        <button
          onClick={handleLoadShades}
          disabled={isLoading || isLocationLoading}
          style={{
            padding: '8px 12px',
            background: '#ffffff',
            border: '1px solid #cccccc',
            borderRadius: '4px',
            cursor: (isLoading || isLocationLoading) ? 'not-allowed' : 'pointer',
            opacity: (isLoading || isLocationLoading) ? 0.7 : 1,
            minWidth: '140px'
          }}
        >
          {isLocationLoading ? '위치 확인 중...' : 
           isLoading ? '그늘 로딩 중...' : 
           '현재 위치 그늘'}
        </button>
        
        {locationError && (
          <div style={{
            padding: '6px 8px',
            background: '#fff3cd',
            border: '1px solid #ffeaa7',
            borderRadius: '4px',
            fontSize: '12px',
            color: '#856404',
            maxWidth: '200px'
          }}>
            {locationError}
          </div>
        )}
        
        {currentLocation && (
          <div style={{
            padding: '6px 8px',
            background: '#d4edda',
            border: '1px solid #c3e6cb',
            borderRadius: '4px',
            fontSize: '12px',
            color: '#155724',
            maxWidth: '200px'
          }}>
            위치: {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
          </div>
        )}
      </div>
      <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};

export default ShadeMapComponent;
