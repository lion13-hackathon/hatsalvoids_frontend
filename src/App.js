import React, { useState, useEffect } from "react";
import "./App.css";
import ShadeMapComponent from "./ShadeMapComponent";

function App() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // 1. 현재 시간 업데이트
    const timerId = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // 2. 현재 위치 및 날씨 정보 가져오기
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          fetchWeatherData(latitude, longitude);
        },
        (err) => {
          console.error("Geolocation 에러:", err);
          setError("위치 정보를 가져올 수 없습니다.");
          setLoading(false);
        }
      );
    } else {
      setError("이 브라우저에서는 Geolocation을 지원하지 않습니다.");
      setLoading(false);
    }

    return () => clearInterval(timerId);
  }, []);

  const fetchWeatherData = async (latitude, longitude) => {
    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=temperature_2m,weathercode`
      );

      if (!response.ok) {
        throw new Error("날씨 정보를 가져오는 데 실패했습니다.");
      }

      const data = await response.json();
      setWeatherData(data.current_weather);
      setLoading(false);
    } catch (err) {
      console.error("날씨 API 호출 에러:", err);
      setError(err.message);
      setLoading(false);
    }
  };

  const formattedTime = currentTime.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const getWeatherIcon = (weathercode) => {
    // Open-Meteo의 Weather Code에 따라 이모지를 반환합니다.
    // 더 많은 코드는 Open-Meteo 문서를 참고하세요.
    if (weathercode >= 0 && weathercode <= 1) return "☀️"; // 맑음
    if (weathercode >= 2 && weathercode <= 3) return "☁️"; // 흐림
    if (weathercode >= 45 && weathercode <= 48) return "🌫️"; // 안개
    if (weathercode >= 51 && weathercode <= 65) return "🌧️"; // 비
    if (weathercode >= 66 && weathercode <= 67) return "❄️"; // 진눈깨비
    if (weathercode >= 71 && weathercode <= 75) return "❄️"; // 눈
    if (weathercode >= 77 && weathercode <= 77) return "❄️"; // 눈 (산재)
    if (weathercode >= 80 && weathercode <= 82) return "🌧️"; // 소나기
    if (weathercode >= 85 && weathercode <= 86) return "❄️"; // 눈 소나기
    if (weathercode >= 95 && weathercode <= 99) return "⛈️"; // 천둥번개
    return "❓";
  };

  return (
    <>
      <div className="app">
        <header className="header">
          <div className="top-banner">
            <div className="walking-icon">
              <img src="images/walking.svg" alt="walking" width={48}></img>
            </div>
          </div>
        </header>

        <main className="main">
          <section className="map-section">
            <div className="container">
              <div className="time-weather-container">
                <div className="time-section">{formattedTime}</div>
                <div className="weather-section">
                  {loading && <span className="weather-text">날씨 정보 불러오는 중...</span>}
                  {error && <span className="weather-text">{error}</span>}
                  {weatherData && (
                    <>
                      <span className="weather-icon">
                        {getWeatherIcon(weatherData.weathercode)}
                      </span>
                      <span className="weather-text">
                        {Math.round(weatherData.temperature)}°C
                      </span>
                    </>
                  )}
                </div>
              </div>
              <h1 className="main-title">지금, 어디로 가시나요?</h1>
              <div className="map-container">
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