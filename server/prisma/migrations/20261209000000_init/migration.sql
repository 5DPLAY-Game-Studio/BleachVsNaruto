-- CreateTable
CREATE TABLE "guests" (
    "id" UUID NOT NULL,
    "display_name" VARCHAR(24) NOT NULL,
    "guest_token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(6),

    CONSTRAINT "guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL,
    "room_code" VARCHAR(12) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "winner_id" UUID,
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_players" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "character_id" VARCHAR(64) NOT NULL,
    "player_slot" SMALLINT NOT NULL,
    "result" VARCHAR(20),

    CONSTRAINT "match_players_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "match_players_player_slot_check" CHECK ("player_slot" IN (1, 2))
);

-- CreateIndex
CREATE UNIQUE INDEX "guests_guest_token_hash_key" ON "guests"("guest_token_hash");

-- CreateIndex
CREATE INDEX "idx_matches_started_at" ON "matches"("started_at" DESC);

-- CreateIndex
CREATE INDEX "idx_match_players_guest" ON "match_players"("guest_id", "match_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_match_id_guest_id_key" ON "match_players"("match_id", "guest_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_match_id_player_slot_key" ON "match_players"("match_id", "player_slot");

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
