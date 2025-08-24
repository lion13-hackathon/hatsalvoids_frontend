import React, { useEffect, useRef, useState } from 'react';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import { Feature } from 'ol';
import { Polygon, Point } from 'ol/geom';
import { Style, Fill, Stroke, Circle } from 'ol/style';
import { fromLonLat, transform } from 'ol/proj';
import proj4 from 'proj4';
import { register } from 'ol/proj/proj4';
import WebSocketService from './WebSocketService';
import BuildingMarkerComponent from './BuildingMarkerComponent';
import ErrorMessagePopup from './ErrorMessagePopup';

const ShadeMapComponent = () => {
  const mapRef = useRef();
  const mapInstanceRef = useRef();
  const stripSourceRef = useRef();
  const buildingSourceRef = useRef();
  const markerComponentRef = useRef();
  // 마커 관련 ref들
  const markerLayerRef = useRef(null);
  const markerSourceRef = useRef(null);
  const popupRef = useRef(null);
  const popupOverlayRef = useRef(null);
  // 사용자 위치 마커 관련 ref들
  const userLocationLayerRef = useRef(null);
  const userLocationSourceRef = useRef(null);
  const locationUpdateTimerRef = useRef(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [isFindingStores, setIsFindingStores] = useState(false);
  const [isWebSocketConnected, setIsWebSocketConnected] = useState(false);
  const [isWebSocketLoading, setIsWebSocketLoading] = useState(false);
  const [errorPopupVisible, setErrorPopupVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const API_KEY = "4DE48F63-BE67-3C6F-A4C4-CC34957CA90C";
  const SHADES_API_BASE = 'http://localhost:8080/api/v1/shades';

  const SHADES_RADIUS = 50; // 그늘 반경
  const FETCH_SHOP_RADIUS = 100; // 가게 반경

  // 에러 팝업 닫기 함수
  const closeErrorPopup = () => {
    setErrorPopupVisible(false);
    setErrorMessage('');
  };

  // 사용자 위치 마커 생성
  const createUserLocationMarker = (latitude, longitude) => {
    const coordinates = fromLonLat([longitude, latitude]);
    
    const feature = new Feature({
      geometry: new Point(coordinates),
      isUserLocation: true
    });

    // 파란색 dot 스타일
    const userLocationStyle = new Style({
      image: new Circle({
        radius: 8,
        fill: new Fill({
          color: '#2196F3' // 파란색
        }),
        stroke: new Stroke({
          color: '#FFFFFF',
          width: 3
        })
      })
    });

    // 펄스 효과를 위한 외곽 원
    const pulseStyle = new Style({
      image: new Circle({
        radius: 15,
        fill: new Fill({
          color: 'rgba(33, 150, 243, 0.2)' // 투명한 파란색
        })
      })
    });

    feature.setStyle([pulseStyle, userLocationStyle]);
    feature.setId('user-location');

    return feature;
  };

  // 사용자 위치 마커 레이어 초기화
  const initializeUserLocationLayer = () => {
    if (userLocationLayerRef.current) {
      return userLocationLayerRef.current;
    }

    const userLocationSource = new VectorSource();
    const userLocationLayer = new VectorLayer({
      source: userLocationSource,
      zIndex: 500 // 빌딩 위, 마커 아래
    });

    userLocationSourceRef.current = userLocationSource;
    userLocationLayerRef.current = userLocationLayer;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.addLayer(userLocationLayer);
      console.info('[USER_LOCATION][LAYER_CREATED]', {
        layerId: userLocationLayer.ol_uid,
        zIndex: userLocationLayer.getZIndex()
      });
    }

    return userLocationLayer;
  };

  // 사용자 위치 마커 업데이트
  const updateUserLocationMarker = async () => {
    try {
      const location = await getCurrentLocation();
      
      // 레이어 초기화
      initializeUserLocationLayer();
      
      // 기존 사용자 위치 마커 제거
      const existingFeature = userLocationSourceRef.current.getFeatureById('user-location');
      if (existingFeature) {
        userLocationSourceRef.current.removeFeature(existingFeature);
      }
      
      // 새 사용자 위치 마커 생성 및 추가
      const userMarker = createUserLocationMarker(location.latitude, location.longitude);
      userLocationSourceRef.current.addFeature(userMarker);
      
      console.info('[USER_LOCATION][UPDATED]', location);
      
      return location;
    } catch (error) {
      console.error('[USER_LOCATION][UPDATE_ERROR]', error);
      return null;
    }
  };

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

    // [순서 변경] 마커 레이어를 가장 위에 오도록 생성
    // 마커 레이어는 BuildingMarkerComponent에서 생성 및 관리

    // 레이어 생성
    // 1. 기본 지도
    // 2. 그늘 레이어 (zIndex: 100)
    // 3. 빌딩 레이어 (zIndex: 200)
    // 4. 마커 레이어 (zIndex: 300, BuildingMarkerComponent에서 관리)
    // 5. 사용자 위치 레이어 (zIndex: 500)

    // 그늘 레이어: zIndex 100 (가장 아래)
    const stripLayer = new VectorLayer({
      renderMode: 'image',
      source: stripSource,
      zIndex: 100 // 그늘은 가장 아래
    });

    // 빌딩 레이어: zIndex 200 (중간)
    const buildingLayer = new VectorLayer({
      renderMode: 'image',
      source: buildingSource,
      zIndex: 200 // 빌딩은 그늘 위, 마커 아래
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
        // 마커 레이어와 사용자 위치 레이어는 별도 관리
      ],
      view: new View({
        projection: 'EPSG:3857',
        center: fromLonLat([127.3452384, 36.3593342]), // 기본 위치로 초기화
        zoom: 18
      })
    });

    mapInstanceRef.current = map;

    // 마커 컴포넌트 초기화 - ref들을 전달
    const markerRefs = {
      markerLayerRef,
      markerSourceRef,
      popupRef,
      popupOverlayRef
    };
    // 마커 레이어를 zIndex 300으로 올려서 건물 이름(마커)이 항상 위에 보이도록 함
    markerComponentRef.current = BuildingMarkerComponent(map, markerRefs, { markerLayerZIndex: 300 });
    markerComponentRef.current.setupMarkerClickHandler();
    markerComponentRef.current.setupMarkerHoverEffect();
    
    // 레이어 순서 확인 및 디버깅
    console.info('[MAP][LAYERS]', {
      totalLayers: map.getLayers().getLength(),
      layers: map.getLayers().getArray().map((layer, idx) => ({
        index: idx,
        type: layer.constructor.name,
        zIndex: layer.getZIndex(),
        source: layer.getSource()?.constructor?.name
      }))
    });

    // 지도 클릭 이벤트는 마커 클릭 핸들러에서 처리
    // 팝업은 X 버튼으로만 닫히도록 변경

    // 사용자 위치 추적 시작
    const startLocationTracking = () => {
      // 최초 위치 마커 생성
      updateUserLocationMarker();
      
      // 10초마다 위치 업데이트
      locationUpdateTimerRef.current = setInterval(() => {
        updateUserLocationMarker();
      }, 10000); // 10초
      
      console.info('[USER_LOCATION][TRACKING_STARTED]');
    };

    // 초기 위치 가져오기
    const initializeLocation = async () => {
      try {
        const location = await getCurrentLocation();
        console.info('[MAP][INITIAL_LOCATION]', location);
      } catch (error) {
        console.warn('[MAP][INITIAL_LOCATION_FAILED]', error);
      }
    };
    
    // 초기 위치 가져오기 시작
    initializeLocation();
    
    // 위치 추적 시작
    startLocationTracking();

    return () => {
      // 타이머 정리
      if (locationUpdateTimerRef.current) {
        clearInterval(locationUpdateTimerRef.current);
        console.info('[USER_LOCATION][TRACKING_STOPPED]');
      }
      
      // 사용자 위치 레이어 제거
      if (userLocationLayerRef.current && map) {
        map.removeLayer(userLocationLayerRef.current);
        userLocationLayerRef.current = null;
        userLocationSourceRef.current = null;
      }
      
      if (markerComponentRef.current) {
        markerComponentRef.current.removeMarkerLayer();
      }
      map.setTarget(null);
    };
  }, []);

  // currentLocation이 변경될 때 지도 중심 업데이트
  useEffect(() => {
    if (currentLocation && mapInstanceRef.current) {
      const view = mapInstanceRef.current.getView();
      const newCenter = fromLonLat([currentLocation.longitude, currentLocation.latitude]);
      view.animate({
        center: newCenter,
        duration: 1000
      });
      console.info('[MAP][CENTER_UPDATED]', currentLocation);
    }
  }, [currentLocation]);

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
        fill: new Fill({ color: 'rgba(230,230,230,0.7)' }), // 더 밝은 회색 그늘, 투명도 조정
        stroke: new Stroke({ color: 'rgba(180,180,180,0.9)', width: 1 }) // 더 밝은 회색 테두리
      }));
      features.push(f);
    }
    return features;
  };

  /**
   * 백엔드 응답 구조에 맞게 그늘 스트립 및 건물 폴리곤을 렌더링합니다.
   * @param {Array} result - [{ originalRings: [...], shadeRings: [...] }, ...] 형태의 배열
   */
  /**
   * 백엔드 응답 구조에 맞게 그늘 스트립 및 건물 폴리곤을 렌더링합니다.
   * @param {Array} result - [{ properties: ..., shadeGeometryResults: ... }, ...] 형태의 배열
   */
  const renderStripsFromResult = (result) => {
    console.info('[SHADE-STRIP][RENDER_START]', { resultLength: Array.isArray(result) ? result.length : 0, result });

    stripSourceRef.current.clear();
    buildingSourceRef.current.clear();
    const features = [];

    if (!Array.isArray(result) || result.length === 0) {
      console.warn('[SHADE-STRIP][RENDER] No data to render');
      return;
    }

    result.forEach((item, idx) => {
      console.debug('[SHADE-STRIP][ITEM]', { idx, item });

      // 백엔드 응답 구조에 맞게 shadeGeometryResults를 사용
      const geo = item.shadeGeometryResults;

      if (!geo) {
        console.warn('[SHADE-STRIP][NO_GEOMETRY]', { idx, item });
        return;
      }

      const originalRings = Array.isArray(geo.originalRings) ? geo.originalRings : [];
      const shadeRings = Array.isArray(geo.shadeRings) ? geo.shadeRings : [];

      console.debug('[SHADE-STRIP][RINGS]', {
        idx,
        originalRingsCount: originalRings.length,
        shadeRingsCount: shadeRings.length
      });

      const count = Math.min(originalRings.length, shadeRings.length);
      for (let r = 0; r < count; r++) {
        const orig3857 = removeClosingDuplicate(transformRing5186To3857(originalRings[r]));
        const shade3857 = removeClosingDuplicate(transformRing5186To3857(shadeRings[r]));

        console.debug('[SHADE-STRIP][TRANSFORMED]', {
          r,
          originalLength: orig3857.length,
          shadeLength: shade3857.length
        });

        // 실제 건물 표시
        const buildingRingClosed = ensureClosed(orig3857);
        const buildingFeature = new Feature({
          geometry: new Polygon([buildingRingClosed])
        });
        buildingFeature.setStyle(new Style({
          fill: new Fill({ color: 'rgba(255,165,0,0.25)' }), // 빌딩 면 색상 밝게(투명도 높임)
          stroke: new Stroke({ color: 'rgba(128,128,128,0.25)', width: 2 }) // 선 색상 회색 계열로 변경
        }));
        buildingSourceRef.current.addFeature(buildingFeature);

        const quads = createQuadFeatures(orig3857, shade3857, 256);
        features.push(...quads);

        console.debug('[SHADE-STRIP][QUADS_CREATED]', { r, quadsCount: quads.length });
      }
    });

    stripSourceRef.current.addFeatures(features);
    console.info('[SHADE-STRIP][RENDER_COMPLETE]', {
      featuresCount: features.length,
      buildingCount: buildingSourceRef.current.getFeatures().length
    });

    // 레이어 강제 새로고침 및 가시성 보장
    const stripLayer = mapInstanceRef.current.getLayers().getArray().find(layer =>
      layer.getSource() === stripSourceRef.current
    );
    const buildingLayer = mapInstanceRef.current.getLayers().getArray().find(layer =>
      layer.getSource() === buildingSourceRef.current
    );

    if (stripLayer) {
      stripLayer.setVisible(false);
      setTimeout(() => {
        stripLayer.setVisible(true);
        stripLayer.changed();
      }, 10);
      console.info('[SHADE-STRIP][LAYER_REFRESH]', { stripLayerIndex: stripLayer.getZIndex() });
    }

    if (buildingLayer) {
      buildingLayer.setVisible(false);
      setTimeout(() => {
        buildingLayer.setVisible(true);
        buildingLayer.changed();
      }, 10);
      console.info('[SHADE-STRIP][BUILDING_LAYER_REFRESH]', { buildingLayerIndex: buildingLayer.getZIndex() });
    }

    // 지도 전체 새로고침
    setTimeout(() => {
      mapInstanceRef.current.render();
    }, 50);

    if (features.length > 0 || buildingSourceRef.current.getFeatures().length > 0) {
      const extent = stripSourceRef.current.getExtent();
      console.info('[SHADE-STRIP][FIT_VIEW]', { extent });
      // 그늘 렌더링 시에는 지도 이동하지 않도록 주석 처리
      // mapInstanceRef.current.getView().fit(extent, { padding: [40, 40, 40, 40], duration: 300 });
    } else {
      console.warn('[SHADE-STRIP][NO_FEATURES] No features or buildings to display');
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
        radius: SHADES_RADIUS,
        time: currentTime,
        zoneId: 'Asia/Seoul'
      });

    } catch (error) {
      console.error('[HANDLE_LOAD_SHADES][ERROR]', error);
      // 위치 정보 오류가 있어도 기본 위치로 그늘 데이터 조회
      if (error.message.includes('위치') || error.message.includes('Geolocation')) {
        console.warn('[HANDLE_LOAD_SHADES][FALLBACK] 기본 위치 사용');
        // 에러 팝업 표시
        setErrorMessage('위치 정보를 불러오는데에 문제가 있어요. 다시 시도해주세요.');
        setErrorPopupVisible(true);
      }
    }
  };

  // 웹소켓 서비스 초기화
  const webSocketService = WebSocketService();

  // 주변 가게 찾기 함수
  const handleFindNearbyStores = async () => {
    try {
      setIsFindingStores(true);
      
      // 현재 위치 가져오기
      const location = await getCurrentLocation();
      
      // 기존 마커 제거 (팝업은 유지)
      if (markerComponentRef.current) {
        markerComponentRef.current.clearMarkers();
      }

      // 웹소켓을 통해 주변 건물 정보 요청
      setIsWebSocketLoading(true);
      await webSocketService.sendBuildingRequest(
        location,
        FETCH_SHOP_RADIUS, // 반경 200m
        (payload) => {
          console.info('[BUILDING][RECEIVED]', payload);
          
          // 마커 추가 - 상세 로그 추가
          if (markerComponentRef.current && payload) {
            console.info('[BUILDING][ADDING_MARKER]', {
              buildingName: payload.buildingName,
              coordinates: [payload.x, payload.y],
              category: payload.category
            });
            
            const result = markerComponentRef.current.addMarker(payload);
            console.info('[BUILDING][MARKER_ADDED]', { 
              success: !!result,
              payload: payload 
            });
          } else {
            console.error('[BUILDING][MARKER_ADD_FAILED]', {
              hasMarkerComponent: !!markerComponentRef.current,
              hasPayload: !!payload,
              payload: payload
            });
          }
          
          setIsWebSocketConnected(true);
          setIsWebSocketLoading(false);
        }
      );

      console.info('[FIND_NEARBY_STORES][SUCCESS]', location);
    } catch (error) {
      console.error('[FIND_NEARBY_STORES][ERROR]', error);
      
      // 위치 정보 오류가 있다면 에러 메시지 팝업만 노출
      if (error.message.includes('위치') || error.message.includes('Geolocation')) {
        setErrorMessage('위치 정보를 가져올 수 없습니다. 위치 권한을 허용해 주세요.');
        setErrorPopupVisible(true);
        return;
      }
    } finally {
      setIsFindingStores(false);
      setIsWebSocketLoading(false);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* 에러 팝업 */}
      <ErrorMessagePopup
        message={errorMessage}
        isVisible={errorPopupVisible}
        onClose={closeErrorPopup}
      />
      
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
        
        <button
          onClick={handleFindNearbyStores}
          disabled={isFindingStores || isLocationLoading || isWebSocketLoading}
          style={{
            padding: '8px 12px',
            background: '#ffffff',
            border: '1px solid #007BFF',
            borderRadius: '4px',
            cursor: (isFindingStores || isLocationLoading || isWebSocketLoading) ? 'not-allowed' : 'pointer',
            opacity: (isFindingStores || isLocationLoading || isWebSocketLoading) ? 0.7 : 1,
            minWidth: '140px',
            color: '#007BFF'
          }}
        >
          {isFindingStores ? '가게 찾는 중...' : 
           isLocationLoading ? '위치 확인 중...' : 
           isWebSocketLoading ? '연결 중...' :
           '주변 가게 찾기'}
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
        
        {process.env.NODE_ENV === 'development' && currentLocation && (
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
        
        {process.env.NODE_ENV === 'development' && isWebSocketConnected && (
          <div style={{
            padding: '6px 8px',
            background: '#d1ecf1',
            border: '1px solid #bee5eb',
            borderRadius: '4px',
            fontSize: '12px',
            color: '#0c5460',
            maxWidth: '200px'
          }}>
            웹소켓 연결됨
          </div>
        )}
      </div>
      <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};

export default ShadeMapComponent;
