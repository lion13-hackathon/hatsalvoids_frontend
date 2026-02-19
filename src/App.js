import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import ShadeMapComponent from "./ShadeMapComponent";
import ErrorMessagePopup from "./ErrorMessagePopup";
import TimeSettingPopup from "./TimeSettingPopup";

function App() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 마우스 호버 상태를 관리하는 새로운 상태 추가
  const [isHovered, setIsHovered] = useState(false);

  // ShadeMapComponent ref
  const shadeMapRef = useRef();

  // 버튼 관련 상태들
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [errorPopupVisible, setErrorPopupVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [timeSettingPopupVisible, setTimeSettingPopupVisible] = useState(false);

  // 에러 팝업 닫기 함수
  const closeErrorPopup = () => {
    setErrorPopupVisible(false);
    setErrorMessage("");
  };

  // 시간 설정 팝업 열기 함수
  const openTimeSettingPopup = () => {
    setTimeSettingPopupVisible(true);
  };

  // 시간 설정 팝업 닫기 함수
  const closeTimeSettingPopup = () => {
    setTimeSettingPopupVisible(false);
  };

  // 시간 설정 완료 함수
  const handleTimeSelect = async (selectedDateTime) => {
    try {
      // 현재 위치 가져오기
      const location = await getCurrentLocation();

      // 선택된 시간을 ISO 형식으로 변환
      const selectedTime = selectedDateTime.toISOString();

      // ShadeMapComponent에 그늘 로드 요청 전달
      if (shadeMapRef.current) {
        const result = await shadeMapRef.current.loadShades(location, selectedTime);

        // API 응답의 message가 있는 경우 팝업으로 표시
        if (result && result.message) {
          console.info('[HANDLE_TIME_SELECT][API_MESSAGE]', result.message);
          setErrorMessage(result.message);
          setErrorPopupVisible(true);
        }
      }
    } catch (error) {
      console.error("[HANDLE_TIME_SELECT][ERROR]", error);
      // 위치 정보 오류가 있는 경우
      if (
        error.message.includes("위치") ||
        error.message.includes("Geolocation")
      ) {
        console.warn("[HANDLE_TIME_SELECT][FALLBACK] 기본 위치 사용");
        setErrorMessage(
          "위치 정보를 불러오는데에 문제가 있어요. 다시 시도해주세요."
        );
        setErrorPopupVisible(true);
      } else {
        // API 에러 메시지 표시
        setErrorMessage(error.message || "그늘 정보를 불러오는데 실패했습니다.");
        setErrorPopupVisible(true);
      }
    }
  };

  // 현재 위치 가져오기 함수 (재시도 로직 포함)
  const getCurrentLocation = (retryCount = 0, maxRetries = 5) => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation이 지원되지 않는 브라우저입니다."));
        return;
      }

      setIsLocationLoading(true);
      setLocationError(null);

      console.info(`[LOCATION][ATTEMPT] 시도 ${retryCount + 1}/${maxRetries + 1}`);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const location = { latitude, longitude };
          setCurrentLocation(location);
          setIsLocationLoading(false);
          console.info("[LOCATION][SUCCESS]", location);
          resolve(location);
        },
        (error) => {
          console.error("[LOCATION][ERROR]", {
            attempt: retryCount + 1,
            code: error.code,
            message: error.message,
          });

          // POSITION_UNAVAILABLE 또는 TIMEOUT 에러이고 재시도 횟수가 남아있으면 재시도
          if (
            (error.code === error.POSITION_UNAVAILABLE || error.code === error.TIMEOUT) &&
            retryCount < maxRetries
          ) {
            console.warn(`[LOCATION][RETRY] ${retryCount + 1}번째 재시도...`);
            
            // 1초 후 재시도 (점진적 지연: 1초, 2초, 3초, 4초, 5초)
            setTimeout(() => {
              getCurrentLocation(retryCount + 1, maxRetries)
                .then(resolve)
                .catch(reject);
            }, (retryCount + 1) * 1000);
          } else {
            // 재시도 실패 또는 다른 에러
            setIsLocationLoading(false);
            let errorMessage = "위치 정보를 가져올 수 없습니다.";

            switch (error.code) {
              case error.PERMISSION_DENIED:
                errorMessage = "위치 정보 접근이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해주세요.";
                break;
              case error.POSITION_UNAVAILABLE:
                errorMessage = `위치 정보를 사용할 수 없습니다.`;
                break;
              case error.TIMEOUT:
                errorMessage = `위치 정보 요청이 시간 초과되었습니다.`;
                break;
              default:
                errorMessage = "알 수 없는 오류가 발생했습니다.";
                break;
            }

            setLocationError(errorMessage);
            reject(new Error(errorMessage));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5분
        }
      );
    });
  };

  // 현재 시각을 ISO 형식으로 가져오기
  const getCurrentTime = () => {
    return new Date().toISOString();
  };

  // 그늘 로드 함수
  const handleLoadShades = async () => {
    try {
      // 현재 위치 가져오기
      const location = await getCurrentLocation();

      // 현재 시각 가져오기
      const currentTime = getCurrentTime();

      // ShadeMapComponent에 그늘 로드 요청 전달
      if (shadeMapRef.current) {
        const result = await shadeMapRef.current.loadShades(location, currentTime);

        // API 응답의 message가 있는 경우 팝업으로 표시
        if (result && result.message) {
          console.info('[HANDLE_LOAD_SHADES][API_MESSAGE]', result.message);
          setErrorMessage(result.message);
          setErrorPopupVisible(true);
        }
      }
    } catch (error) {
      console.error("[HANDLE_LOAD_SHADES][ERROR]", error);
      // 위치 정보 오류가 있는 경우
      if (
        error.message.includes("위치") ||
        error.message.includes("Geolocation")
      ) {
        console.warn("[HANDLE_LOAD_SHADES][FALLBACK] 기본 위치 사용");
        setErrorMessage(
          "위치 정보를 불러오는데에 문제가 있어요. 다시 시도해주세요."
        );
        setErrorPopupVisible(true);
      } else {
        // API 에러 메시지 표시
        setErrorMessage(error.message || "그늘 정보를 불러오는데 실패했습니다.");
        setErrorPopupVisible(true);
      }
    }
  };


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

  const ampm = currentTime.getHours() >= 12 ? "오후" : "오전";
  const hour = currentTime.getHours() % 12 || 12; // 0시를 12시로 변환
  const minute = currentTime.getMinutes();
  const second = currentTime.getSeconds();
  const formattedTimeHM = `${ampm} ${hour}시 ${minute}분`;
  const formattedTimeHMS = `${ampm} ${hour}시 ${minute}분 ${second}초`;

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
                <div
                  className="time-section"
                  // 마우스가 올라가면 isHovered를 true로
                  onMouseEnter={() => setIsHovered(true)}
                  // 마우스가 벗어나면 false로
                  onMouseLeave={() => setIsHovered(false)}
                >
                  {/* isHovered 상태에 따라 다른 시간 형식 표시 */}
                  {isHovered ? (
                    // 마우스 호버 시: 시/분/초 모두 표시
                    <span className="time-text-full">{formattedTimeHMS}</span>
                  ) : (
                    // 평상시: 시/분만 표시
                    <span className="time-text-brief">{formattedTimeHM}</span>
                  )}
                </div>
                {/* <div className="time-section">{formattedTime}</div> */}
                <div className="weather-section">
                  {loading && (
                    <span className="weather-text">
                      날씨 정보 불러오는 중...
                    </span>
                  )}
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
              
              {/* 버튼 영역 */}
              <div className="button-container">
                <div className="button-group">
                  <button
                    onClick={openTimeSettingPopup}
                    className="action-button time-button"
                    title="시간대 그늘 보기"
                  >
                    <img src="images/clock.svg" alt="시간 설정" width={24} height={24} />
                  </button>

                  <button
                    onClick={handleLoadShades}
                    disabled={isLoading || isLocationLoading}
                    className="action-button shade-button"
                  >
                    {isLocationLoading
                      ? "위치 확인 중..."
                      : isLoading
                        ? "그늘 로딩 중..."
                        : "그늘 보기"}
                  </button>
                </div>

                {/* 시간 설정 팝업 (드롭다운 형태) */}
                <TimeSettingPopup
                  isVisible={timeSettingPopupVisible}
                  onClose={closeTimeSettingPopup}
                  onTimeSelect={handleTimeSelect}
                />

                {locationError && (
                  <div className="location-error">{locationError}</div>
                )}
              </div>

              <div className="map-container">
                <ShadeMapComponent ref={shadeMapRef} />
              </div>
            </div>
          </section>
        </main>

        {/* 에러 팝업 */}
        <ErrorMessagePopup
          message={errorMessage}
          isVisible={errorPopupVisible}
          onClose={closeErrorPopup}
        />
      </div>
    </>
  );
}

export default App;
