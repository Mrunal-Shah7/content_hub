-- CreateEnum
CREATE TYPE "MemoryCategory" AS ENUM ('CLAIMS_AND_STATS', 'CONTENT_PREFERENCES', 'TOPICS_COVERED');

-- CreateEnum
CREATE TYPE "MemorySource" AS ENUM ('AGENT_EXTRACTED', 'AGENT_INFERRED', 'MANUAL_ADMIN');

-- CreateEnum
CREATE TYPE "ChangeRequestStatus" AS ENUM ('PENDING', 'APPLIED', 'REJECTED');

-- CreateTable
CREATE TABLE "client_memories" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "content_piece_id" UUID,
    "category" "MemoryCategory" NOT NULL,
    "content" TEXT NOT NULL,
    "source" "MemorySource" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_memories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "change_requests" (
    "id" UUID NOT NULL,
    "content_piece_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "request" TEXT NOT NULL,
    "section_edited" TEXT,
    "status" "ChangeRequestStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "client_memories_client_id_category_is_active_idx" ON "client_memories"("client_id", "category", "is_active");

-- CreateIndex
CREATE INDEX "change_requests_content_piece_id_idx" ON "change_requests"("content_piece_id");

-- AddForeignKey
ALTER TABLE "client_memories" ADD CONSTRAINT "client_memories_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_memories" ADD CONSTRAINT "client_memories_content_piece_id_fkey" FOREIGN KEY ("content_piece_id") REFERENCES "content_pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_content_piece_id_fkey" FOREIGN KEY ("content_piece_id") REFERENCES "content_pieces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
