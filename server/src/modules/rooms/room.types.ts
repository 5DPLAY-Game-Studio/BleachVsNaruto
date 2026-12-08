export type RoomVisibility = 'PUBLIC' | 'PRIVATE';
export type RoomStatus = 'WAITING' | 'STARTING' | 'IN_BATTLE' | 'FINISHED';

export interface RoomPlayerSlot {
  guestId: string | null;
  displayName: string | null;
  slot: 1 | 2;
  ready: boolean;
}

export interface RoomDomainModel {
  id: string;
  code: string;
  hostId: string;
  visibility: RoomVisibility;
  passwordHash: string | null;
  status: RoomStatus;
  maxPlayers: 2;
  matchId: string | null;
  players: [RoomPlayerSlot, RoomPlayerSlot];
  createdAt: string;
  updatedAt: string;
}

export interface PublicRoomDto {
  roomId: string;
  roomCode: string;
  hostId: string;
  visibility: RoomVisibility;
  hasPassword: boolean;
  status: RoomStatus;
  maxPlayers: 2;
  playerCount: number;
  matchId: string | null;
  players: [RoomPlayerSlot, RoomPlayerSlot];
  createdAt: string;
}

export function toPublicRoom(room: RoomDomainModel): PublicRoomDto {
  const playerCount = room.players.filter((p) => p.guestId !== null).length;
  return {
    roomId: room.id,
    roomCode: room.code,
    hostId: room.hostId,
    visibility: room.visibility,
    hasPassword: room.passwordHash !== null,
    status: room.status,
    maxPlayers: room.maxPlayers,
    playerCount,
    matchId: room.matchId,
    players: room.players,
    createdAt: room.createdAt,
  };
}
