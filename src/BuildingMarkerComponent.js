import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Overlay from 'ol/Overlay';
import { Feature } from 'ol';
import { Point } from 'ol/geom';
import { Style, Icon, Text, Fill, Stroke, Circle } from 'ol/style';
import { fromLonLat } from 'ol/proj';

// 순수한 유틸 함수로 변경 - React 훅 사용하지 않음
const BuildingMarkerComponent = (map, refs) => {
  const { markerLayerRef, markerSourceRef, popupRef, popupOverlayRef } = refs;
  let popupTimer = null; // 팝업 자동 숨김 타이머

  // 팝업 초기화
  const initializePopup = () => {
    if (popupRef.current) {
      return popupRef.current;
    }

    // 팝업 엘리먼트 생성
    const popup = document.createElement('div');
    popup.className = 'marker-popup';
    popup.style.cssText = `
      background: white;
      border: 2px solid #007BFF;
      border-radius: 8px;
      padding: 12px;
      box-shadow: 0 4px 8px rgba(0,0,0,0.2);
      max-width: 250px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      position: relative;
      z-index: 1001;
      opacity: 0;
      transform: scale(0.8) translateY(10px);
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    `;

    // 닫기 버튼 추가
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '×';
    closeButton.style.cssText = `
      position: absolute;
      top: 4px;
      right: 6px;
      background: transparent;
      border: none;
      font-size: 18px;
      cursor: pointer;
      color: #666;
      line-height: 1;
    `;
    closeButton.onclick = () => hidePopup();
    popup.appendChild(closeButton);

    // 콘텐츠 영역
    const content = document.createElement('div');
    content.className = 'popup-content';
    content.style.cssText = `
      margin-top: 15px;
    `;
    popup.appendChild(content);

    // 팝업을 body에 추가
    document.body.appendChild(popup);
    popup.style.display = 'none';

    // 오버레이 생성
    const overlay = new Overlay({
      element: popup,
      autoPan: false // 마커 생성 시 지도 이동 방지
    });

    if (map) {
      map.addOverlay(overlay);
    }

    popupRef.current = popup;
    popupOverlayRef.current = overlay;

    return popup;
  };

  // 팝업 표시
  const showPopup = (coordinate, buildingData) => {
    // 기존 타이머가 있다면 취소
    if (popupTimer) {
      clearTimeout(popupTimer);
      popupTimer = null;
    }

    const popup = initializePopup();
    const content = popup.querySelector('.popup-content');
    
    // 팝업 내용 생성
    content.innerHTML = `
      <div style="margin-bottom: 8px;">
        <strong style="color: #007BFF; font-size: 16px;">${buildingData.buildingName}</strong>
      </div>
      <div style="margin-bottom: 6px; color: #666;">
        <strong>분류:</strong> ${buildingData.category}
      </div>
      <div style="margin-bottom: 6px; color: #666; font-size: 12px;">
        <strong>주소:</strong> ${buildingData.buildingRoadAddress}
      </div>
      <div style="margin-bottom: 8px; padding: 6px; background: #f8f9fa; border-radius: 4px; font-size: 13px;">
        ${buildingData.summary}
      </div>
      ${buildingData.buildingUrl ? `
        <div style="text-align: center;">
          <a href="${buildingData.buildingUrl}" target="_blank" 
             style="color: #007BFF; text-decoration: none; font-weight: bold; font-size: 13px;">
            상세보기 →
          </a>
        </div>
      ` : ''}
    `;

    // 오버레이 위치 설정
    popupOverlayRef.current.setPosition(coordinate);
    popup.style.display = 'block';
    
    // 애니메이션으로 표시
    setTimeout(() => {
      popup.style.opacity = '1';
      popup.style.transform = 'scale(1) translateY(0)';
    }, 10);
    
    // 10초 후 자동 숨김
    popupTimer = setTimeout(() => {
      hidePopup();
    }, 10000);
    
    console.info('[POPUP][SHOW]', buildingData);
  };

  // 팝업 숨기기
  const hidePopup = () => {
    // 타이머 정리
    if (popupTimer) {
      clearTimeout(popupTimer);
      popupTimer = null;
    }

    if (popupRef.current) {
      // 사라지는 애니메이션
      popupRef.current.style.opacity = '0';
      popupRef.current.style.transform = 'scale(0.8) translateY(-10px)';
      
      // 애니메이션 완료 후 실제로 숨김
      setTimeout(() => {
        if (popupRef.current) {
          popupRef.current.style.display = 'none';
        }
        if (popupOverlayRef.current) {
          popupOverlayRef.current.setPosition(undefined);
        }
      }, 300); // 애니메이션 시간과 동일
    }
    console.info('[POPUP][HIDE]');
  };

  // 카테고리별 아이콘 매핑
  const getCategoryIcon = (category) => {
    const iconMap = {
      '카페': '/chacha.png',
      '음식점': '/chacha.png',
      '편의점': '/chacha.png',
      '병원': '/chacha.png',
      '약국': '/chacha.png',
      '은행': '/chacha.png',
      '주유소': '/chacha.png',
      '숙박': '/chacha.png'
    };

    // 모든 카테고리에 대해 기본 아이콘(chacha.png) 사용
    return iconMap[category] || '/chacha.png';
  };

  // 마커 레이어 초기화
  const initializeMarkerLayer = () => {
    if (markerLayerRef.current) {
      console.debug('[MARKER][LAYER] Using existing layer');
      return markerLayerRef.current;
    }

    const markerSource = new VectorSource();
    const markerLayer = new VectorLayer({
      source: markerSource,
      zIndex: 1000 // 다른 레이어보다 위에 표시
    });

    markerSourceRef.current = markerSource;
    markerLayerRef.current = markerLayer;

    if (map) {
      map.addLayer(markerLayer);
      console.info('[MARKER][LAYER][CREATED]', {
        layerId: markerLayer.ol_uid,
        zIndex: markerLayer.getZIndex(),
        mapLayers: map.getLayers().getLength()
      });
    } else {
      console.error('[MARKER][LAYER][ERROR] Map not available');
    }

    return markerLayer;
  };

  // 마커 생성
  const createMarker = (buildingData) => {
    const { x, y, category, buildingName, buildingId } = buildingData;
    
    const coordinates = fromLonLat([parseFloat(x), parseFloat(y)]);
    const iconUrl = getCategoryIcon(category);

    console.debug('[MARKER][CREATE]', {
      buildingName,
      iconUrl,
      coordinates,
      category
    });

    const feature = new Feature({
      geometry: new Point(coordinates),
      buildingData: buildingData // 전체 데이터를 feature에 저장
    });

    // 우선 Circle 스타일로 마커를 보장
    const circleStyle = new Style({
      image: new Circle({
        radius: 8,
        fill: new Fill({
          color: '#FF6B6B'
        }),
        stroke: new Stroke({
          color: '#FFFFFF',
          width: 2
        })
      })
    });

    // 아이콘 생성 (Circle 위에 오버레이)
    const icon = new Icon({
      anchor: [0.5, 1],
      anchorXUnits: 'fraction',
      anchorYUnits: 'fraction',
      src: iconUrl,
      scale: 1.0,
      crossOrigin: 'anonymous'
    });

    const iconStyle = new Style({
      image: icon
    });

    // 아이콘 로딩 상태 모니터링
    const iconImage = icon.getImage();
    let useIconStyle = false;
    
    if (iconImage) {
      iconImage.addEventListener('load', () => {
        console.debug('[MARKER][ICON][LOADED]', iconUrl);
        feature.setStyle(iconStyle); // 아이콘이 로드되면 아이콘 스타일로 변경
        useIconStyle = true;
      });
      iconImage.addEventListener('error', (e) => {
        console.error('[MARKER][ICON][ERROR]', { iconUrl, error: e });
        console.info('[MARKER][FALLBACK] Using circle style');
      });
    }

    // 기본적으로 Circle 스타일 사용
    const style = circleStyle;

    feature.setStyle(style);
    feature.setId(buildingId);

    return feature;
  };

  // 마커 추가
  const addMarker = (buildingData) => {
    try {
      initializeMarkerLayer();
      const marker = createMarker(buildingData);
      
      markerSourceRef.current.addFeature(marker);
      
      console.info('[MARKER][ADD][SUCCESS]', {
        buildingName: buildingData.buildingName,
        category: buildingData.category,
        coordinates: [buildingData.x, buildingData.y],
        iconPath: getCategoryIcon(buildingData.category),
        featureId: marker.getId(),
        totalMarkers: markerSourceRef.current.getFeatures().length
      });
      
      // 마커 추가 후 바로 팝업 표시 (summary를 말풍선으로)
      const coordinates = marker.getGeometry().getCoordinates();
      setTimeout(() => {
        showPopup(coordinates, buildingData);
        console.info('[MARKER][POPUP_SHOWN]', buildingData.buildingName);
      }, 200); // 약간의 지연으로 마커가 렌더링된 후 팝업 표시
      
      // 지도 뷰 자동 이동 비활성화 (갑작스러운 지도 이동 방지)
      // if (map && coordinates) {
      //   const view = map.getView();
      //   view.animate({
      //     center: coordinates,
      //     duration: 500,
      //     zoom: Math.max(view.getZoom(), 16)
      //   });
      //   console.info('[MARKER][MAP_MOVED]', coordinates);
      // }

      return marker;
    } catch (error) {
      console.error('[MARKER][ADD][ERROR]', error, buildingData);
      return null;
    }
  };

  // 여러 마커 추가
  const addMarkers = (buildingsData) => {
    const markers = buildingsData.map(buildingData => createMarker(buildingData));
    initializeMarkerLayer();
    
    markerSourceRef.current.addFeatures(markers);
    
    console.info('[MARKERS][ADD]', {
      count: markers.length,
      buildings: buildingsData.map(b => ({ name: b.buildingName, category: b.category }))
    });

    return markers;
  };

  // 모든 마커 제거
  const clearMarkers = () => {
    if (markerSourceRef.current) {
      const featureCount = markerSourceRef.current.getFeatures().length;
      markerSourceRef.current.clear();
      console.info('[MARKERS][CLEAR]', { removedCount: featureCount });
    }
    
    // 마커 제거 시에는 팝업을 숨기지 않음 (X 버튼으로만 닫기)
    // hidePopup(); // 제거됨
  };

  // 마커 클릭 처리
  const handleMarkerClick = (feature, coordinate) => {
    const buildingData = feature.get('buildingData');
    
    console.info('[MARKER][CLICK]', buildingData);

    // 카테고리별 이미지 로딩 로직 (현재는 로그만 출력)
    const categoryImage = getCategoryIcon(buildingData.category);
    console.info('[MARKER][CATEGORY_IMAGE]', { 
      category: buildingData.category, 
      imagePath: categoryImage 
    });

    // 팝업으로 전체 페이로드 정보 표시
    showPopup(coordinate, buildingData);

    // 전체 페이로드 정보를 콘솔에 출력 (개발용)
    console.info('[MARKER][FULL_PAYLOAD]', {
      type: "message",
      requestId: `click-${Date.now()}`,
      payload: {
        x: buildingData.x,
        y: buildingData.y,
        summary: buildingData.summary,
        category: buildingData.category,
        buildingName: buildingData.buildingName,
        buildingUrl: buildingData.buildingUrl,
        buildingId: buildingData.buildingId,
        buildingRoadAddress: buildingData.buildingRoadAddress
      }
    });
  };

  // 마커 클릭 이벤트 핸들러 설정
  const setupMarkerClickHandler = () => {
    if (!map) {
      console.warn('[MARKER][CLICK_HANDLER] Map not available');
      return;
    }

    map.on('click', (evt) => {
      console.debug('[MAP][CLICK]', evt.coordinate);
      
      const feature = map.forEachFeatureAtPixel(evt.pixel, (feature, layer) => {
        console.debug('[MAP][PIXEL_CHECK]', { 
          feature: !!feature, 
          layer: layer?.constructor?.name,
          isMarkerLayer: layer === markerLayerRef.current 
        });
        
        if (layer === markerLayerRef.current) {
          return feature;
        }
      });

      if (feature) {
        console.info('[MARKER][CLICK_DETECTED]', feature.get('buildingData')?.buildingName);
        handleMarkerClick(feature, evt.coordinate);
      } else {
        console.debug('[MAP][CLICK_NO_MARKER]', 'No marker clicked');
      }
    });
    
    console.info('[MARKER][CLICK_HANDLER][SETUP]', 'Click handler registered');
  };

  // 마커 호버 효과 설정
  const setupMarkerHoverEffect = () => {
    if (!map) return;

    map.on('pointermove', (evt) => {
      const feature = map.forEachFeatureAtPixel(evt.pixel, (feature, layer) => {
        if (layer === markerLayerRef.current) {
          return feature;
        }
      });

      // 커서 스타일 변경
      map.getTargetElement().style.cursor = feature ? 'pointer' : '';
    });
  };

  // 마커 레이어 제거
  const removeMarkerLayer = () => {
    // 팝업 제거
    hidePopup();
    if (popupOverlayRef.current && map) {
      map.removeOverlay(popupOverlayRef.current);
    }
    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
      popupOverlayRef.current = null;
    }

    // 마커 레이어 제거
    if (markerLayerRef.current && map) {
      map.removeLayer(markerLayerRef.current);
      markerLayerRef.current = null;
      markerSourceRef.current = null;
      console.info('[MARKER][LAYER_REMOVED]');
    }
  };

  return {
    addMarker,
    addMarkers,
    clearMarkers,
    setupMarkerClickHandler,
    setupMarkerHoverEffect,
    removeMarkerLayer,
    showPopup,
    hidePopup,
    markerLayer: markerLayerRef.current,
    markerSource: markerSourceRef.current
  };
};

export default BuildingMarkerComponent;