import React, { useEffect, useState } from 'react';

const ErrorMessagePopup = ({ message, isVisible, onClose }) => {
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsClosing(false);
      // 자동 닫기 제거 - 사용자가 명시적으로 닫을 때까지 유지
    }
  }, [isVisible]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 300);
  };

  if (!isVisible) return null;

  return (
    <div style={{
      position: 'fixed',
      top: '25%',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 9999,
      backgroundColor: '#ffffff',
      border: '2px solid #ff8c00',
      borderRadius: '12px',
      padding: '16px 20px',
      boxShadow: '0 4px 12px rgba(255, 140, 0, 0.3)',
      maxWidth: '300px',
      textAlign: 'center',
      animation: isClosing ? 'slideUp 0.3s ease-in' : 'slideDown 0.3s ease-out'
    }}>
      <div style={{
        color: '#ff8c00',
        fontSize: '14px',
        fontWeight: '500',
        lineHeight: '1.4',
        marginBottom: '12px'
      }}>
        {message}
      </div>
      <button
        onClick={handleClose}
        style={{
          backgroundColor: '#ff8c00',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          padding: '8px 16px',
          fontSize: '13px',
          fontWeight: '600',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          width: '100%'
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = '#e67e00';
          e.target.style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = '#ff8c00';
          e.target.style.transform = 'translateY(0)';
        }}
      >
        확인
      </button>
      <style>
        {`
          @keyframes slideDown {
            from {
              opacity: 0;
              transform: translateX(-50%) translateY(-20px);
            }
            to {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
          }
          
          @keyframes slideUp {
            from {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
            to {
              opacity: 0;
              transform: translateX(-50%) translateY(-20px);
            }
          }
        `}
      </style>
    </div>
  );
};

export default ErrorMessagePopup;
