import React, { useState, useEffect } from "react";
import "./App.css";
// MapComponent
// VWorld 2D 지도를 초기화하고 렌더링하는 컴포넌트입니다.
const MapComponent = () => {
  useEffect(() => {
    // VWorld API 스크립트를 동적으로 로드합니다.
    const vw = window.vw;
    const vwmap_create = () => {
      var vmap;
      /**
         vw.MapOptions(
             basemapType, // 2D 초기배경지도
             layersArr, // 레이어목록(3D에서 사용안함)
             controlDensity, // 2D지도 전용.
             interactionDensity, // 2D지도 전용.
             controlAutoArrange, // 2D지도 전용.
             homePosition, // 2D,3D 공통 사용.
             initPosition // 2D,3D 공통 사용.
         );
         **/
      vw.ol3.MapOptions = {
        basemapType: vw.ol3.BasemapType.GRAPHIC,
        controlDensity: vw.ol3.DensityType.EMPTY,
        interactionDensity: vw.ol3.DensityType.BASIC,
        controlsAutoArrange: true,
        homePosition: vw.ol3.CameraPosition,
        initPosition: vw.ol3.CameraPosition,
      };

      vmap = new vw.ol3.Map("vmap", vw.ol3.MapOptions);
    };

    vwmap_create();
  }, []);

  return (
    <>
      {/* 지도 영역 */}
      <div id="vmap"></div>
    </>
  );
};

function App() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timerId = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timerId);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <>
      <div className="app">
        <header className="header">
          {/* Top Banner */}
          <div className="top-banner">
            <div className="walking-icon">
              <img src="images/walking.svg" alt="walking" width={48}></img>
            </div>
          </div>
        </header>

        <main className="main">
          {/* Map Section */}
          <section className="map-section">
            <div className="container">
              {/* 시간 및 날씨 섹션 */}
              <div className="time-weather-container">
                <div className="time-section">{formattedTime}</div>
                <div className="weather-section">
                  <span className="weather-icon">☁️</span>
                  <span className="weather-text">
                    날씨 정보 (API 연동 예정)
                  </span>
                </div>
              </div>
              <h1 className="main-title">지금, 어디로 가시나요?</h1>
              <div className="map-container">
                {/* 지도 컴포넌트 */}
                <MapComponent />
              </div>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}

export default App;
