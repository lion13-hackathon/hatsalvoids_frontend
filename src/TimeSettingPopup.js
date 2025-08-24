import React, { useState, useEffect } from 'react';
import './TimeSettingPopup.css';

const TimeSettingPopup = ({ isVisible, onClose, onTimeSelect }) => {
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedHour, setSelectedHour] = useState('');
  const [selectedMinute, setSelectedMinute] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  // 팝업이 열릴 때 현재 날짜와 시간으로 초기화
  useEffect(() => {
    if (isVisible) {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hour = String(now.getHours()).padStart(2, '0');
      const minute = String(now.getMinutes()).padStart(2, '0');

      setSelectedDate(`${year}-${month}-${day}`);
      setSelectedHour(hour);
      setSelectedMinute(minute);
    }
  }, [isVisible]);

  const handleTimeSelect = () => {
    if (selectedDate && selectedHour && selectedMinute) {
      const selectedDateTime = new Date(`${selectedDate}T${selectedHour}:${selectedMinute}:00`);
      onTimeSelect(selectedDateTime);
      setIsClosing(true);
      setTimeout(() => {
        setIsClosing(false);
        onClose();
      }, 300);
    }
  };

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 300);
  };

  // 시간 옵션 생성 (00-23)
  const hourOptions = Array.from({ length: 24 }, (_, i) => 
    String(i).padStart(2, '0')
  );

  // 분 옵션 생성 (00-59, 5분 단위)
  const minuteOptions = Array.from({ length: 12 }, (_, i) => 
    String(i * 5).padStart(2, '0')
  );

  if (!isVisible) return null;

  return (
    <div className={`time-setting-popup-overlay ${isClosing ? 'closing' : ''}`}>
      <div className={`time-setting-popup ${isClosing ? 'closing' : ''}`}>
        <div className="time-setting-header">
          <h3>시간 설정</h3>
        </div>
        
        <div className="time-setting-content">
          <div className="time-setting-row">
            <label htmlFor="date-select">날짜</label>
            <input
              id="date-select"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="time-setting-input"
            />
          </div>
          
          <div className="time-setting-row">
            <label>시간</label>
            <div className="time-selector">
              <select
                value={selectedHour}
                onChange={(e) => setSelectedHour(e.target.value)}
                className="time-setting-select"
              >
                <option value="">시</option>
                {hourOptions.map(hour => (
                  <option key={hour} value={hour}>{hour}시</option>
                ))}
              </select>
              
              <span className="time-separator">:</span>
              
              <select
                value={selectedMinute}
                onChange={(e) => setSelectedMinute(e.target.value)}
                className="time-setting-select"
              >
                <option value="">분</option>
                {minuteOptions.map(minute => (
                  <option key={minute} value={minute}>{minute}분</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        
        <div className="time-setting-actions">
          <button
            onClick={handleTimeSelect}
            disabled={!selectedDate || !selectedHour || !selectedMinute}
            className="time-setting-button primary"
          >
            그늘 보기
          </button>
          <button
            onClick={handleClose}
            className="time-setting-button secondary"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};

export default TimeSettingPopup;
