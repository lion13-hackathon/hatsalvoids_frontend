import React, { useEffect } from 'react';

const ErrorMessagePopup = ({ message, isVisible, onClose }) => {
  useEffect(() => {
    if (isVisible) {
      // 5초 후 자동으로 닫기
      const timer = setTimeout(() => {
        onClose();
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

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
      animation: 'slideDown 0.3s ease-out'
    }}>
      <div style={{
        color: '#ff8c00',
        fontSize: '14px',
        fontWeight: '500',
        lineHeight: '1.4'
      }}>
        {message}
      </div>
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
        `}
      </style>
    </div>
  );
};

export default ErrorMessagePopup;
