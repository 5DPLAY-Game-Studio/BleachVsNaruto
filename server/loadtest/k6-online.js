import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';

const BASE_HTTP = __ENV.BASE_HTTP || 'http://127.0.0.1:3000/api/v1';
const BASE_WS = __ENV.BASE_WS || 'ws://127.0.0.1:3000/battle';

export const options = {
  scenarios: {
    room_lifecycle: {
      executor: 'ramping-vus',
      startVUs: 2,
      stages: [
        { duration: '15s', target: 20 },
        { duration: '30s', target: 20 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<300'],
    checks: ['rate>0.98'],
  },
};

export default function () {
  const uniqueIp = `10.${__VU % 250}.${__ITER % 250}.1`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Forwarded-For': uniqueIp,
  };

  // 1. Create guest
  const guestRes = http.post(
    `${BASE_HTTP}/guests`,
    JSON.stringify({ displayName: `K6_${__VU}_${__ITER}` }),
    { headers },
  );
  const okGuest = check(guestRes, { 'guest created (201)': (r) => r.status === 201 });
  if (!okGuest) return;

  const { token } = guestRes.json();
  const authHeaders = { ...headers, Authorization: `Bearer ${token}` };

  // 2. Create & list room
  const roomRes = http.post(
    `${BASE_HTTP}/rooms`,
    JSON.stringify({ visibility: 'PUBLIC', maxPlayers: 2 }),
    { headers: authHeaders },
  );
  const okRoom = check(roomRes, { 'room created (201)': (r) => r.status === 201 });
  if (!okRoom) return;

  const { roomId } = roomRes.json();

  const listRes = http.get(`${BASE_HTTP}/rooms`, { headers: authHeaders });
  check(listRes, { 'list rooms (200)': (r) => r.status === 200 });

  // 3. Connect RFC 6455 WS, subscribe, send heartbeat
  const wsRes = ws.connect(BASE_WS, { headers: { Authorization: `Bearer ${token}` } }, (socket) => {
    let pongSeen = false;

    socket.on('message', (data) => {
      const env = JSON.parse(data);
      if (env.type === 'session:connected') {
        socket.send(
          JSON.stringify({
            protocolVersion: 1,
            eventId: `sub-${__VU}-${__ITER}`,
            type: 'room:subscribe',
            sequence: 1,
            timestamp: Date.now(),
            roomId,
            payload: { roomId },
          }),
        );
        socket.send(
          JSON.stringify({
            protocolVersion: 1,
            eventId: `hb-${__VU}-${__ITER}`,
            type: 'network:heartbeat',
            sequence: 2,
            timestamp: Date.now(),
            roomId,
            payload: { clientSentAt: Date.now(), lastRttMs: 20, clientFps: 30 },
          }),
        );
      } else if (env.type === 'network:pong') {
        pongSeen = true;
        socket.close();
      }
    });

    socket.setTimeout(() => {
      check(pongSeen, { 'received ws network:pong': (v) => v === true });
      socket.close();
    }, 3000);
  });

  check(wsRes, { 'ws upgraded (101)': (r) => r && r.status === 101 });

  // 4. Clean up room
  http.del(`${BASE_HTTP}/rooms/${roomId}`, null, { headers: authHeaders });
  sleep(0.5);
}
