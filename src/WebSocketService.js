// 순수한 유틸 함수로 변경 - React 훅 사용하지 않음
const WebSocketService = () => {
  let socket = null;
  let isConnected = false;
  let isLoading = false;

  const log = (msg) => {
    console.log('[WEBSOCKET]', msg);
  };

  const connect = (onMessage) => {
    return new Promise((resolve, reject) => {
      try {
        if (socket && socket.readyState === 1) {
          resolve(socket);
          return;
        }

        // SockJS import가 필요하므로 global SockJS 사용
        if (typeof window.SockJS === 'undefined') {
          reject(new Error('SockJS가 로드되지 않았습니다.'));
          return;
        }

        socket = new window.SockJS("http://localhost:8080/ws/buildingSummary");

        socket.onopen = function () {
          log("WebSocket 연결 성공");
          isConnected = true;
          resolve(socket);
        };

        socket.onmessage = function (event) {
          try {
            const data = JSON.parse(event.data);
            log("서버 응답: " + JSON.stringify(data, null, 2));
            
            if (data.type === "message" && data.payload && onMessage) {
              onMessage(data.payload);
            }
          } catch (error) {
            console.error('[WEBSOCKET][PARSE_ERROR]', error);
          }
        };

        socket.onclose = function () {
          log("WebSocket 연결 종료");
          isConnected = false;
          socket = null;
        };

        socket.onerror = function (err) {
          log("에러 발생: " + JSON.stringify(err));
          isConnected = false;
          reject(err);
        };
      } catch (error) {
        reject(error);
      }
    });
  };

  const SHOP_RADIUS = 100; // 가게 반경
  const sendBuildingRequest = async (location, radius = 100, onMessage) => {
    isLoading = true;
    try {
      const socketInstance = await connect(onMessage);
      
      const request = {
        type: "buildingSpec",
        requestId: `req-${Date.now()}`,
        payload: {
          x: String(location.longitude),
          y: String(location.latitude),
          radius: String(radius)
        }
      };

      socketInstance.send(JSON.stringify(request));
      log("요청 전송: " + JSON.stringify(request));
    } catch (error) {
      console.error('[WEBSOCKET][SEND_ERROR]', error);
      throw error;
    } finally {
      isLoading = false;
    }
  };

  const disconnect = () => {
    if (socket) {
      socket.close();
      socket = null;
      isConnected = false;
    }
  };

  return {
    isConnected,
    isLoading,
    sendBuildingRequest,
    disconnect
  };
};

export default WebSocketService;
