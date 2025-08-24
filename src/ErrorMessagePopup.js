import React, { useEffect, useState } from 'react';

const ErrorMessagePopup = ({ message, isVisible, onClose }) => {
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsClosing(false);
      // 3초 후 자동으로 닫기
      const timer = setTimeout(() => {
        setIsClosing(true);
        setTimeout(() => {
          onClose();
        }, 300); // 애니메이션 완료 후 실제로 닫기
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [isVisible]);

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
