import React from 'react';
import './LoadingIndicator.css';

const LoadingIndicator = ({ message, isVisible }) => {
  if (!isVisible) return null;

  return (
    <div className="loading-indicator-overlay">
      <div className="loading-indicator-container">
        <div className="loading-spinner"></div>
        <div className="loading-message">{message}</div>
      </div>
    </div>
  );
};

export default LoadingIndicator;
