import React, { useState, useEffect } from "react";
import "./App.css";
import ShadeMapComponent from "./ShadeMapComponent";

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
                {/* 그늘 지도 컴포넌트 */}
                <ShadeMapComponent />
              </div>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}

export default App;
