-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'WRITER');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('BLOG', 'WEBPAGE', 'LINKEDIN', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'REDDIT', 'META', 'EMAIL', 'PRODUCT');

-- CreateEnum
CREATE TYPE "BlogSubtype" AS ENUM ('COMPARISON', 'HOWTO', 'LISTICLE', 'CASESTUDY', 'ULTIMATE_GUIDE', 'FAQ_POST', 'ROUNDUP', 'THOUGHT_LEADERSHIP');

-- CreateEnum
CREATE TYPE "PageType" AS ENUM ('HOMEPAGE', 'SERVICE', 'LANDING', 'ABOUT', 'CONTACT', 'PRICING');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('PLANNED', 'GENERATING', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "KeywordIntent" AS ENUM ('INFORMATIONAL', 'COMMERCIAL', 'TRANSACTIONAL', 'NAVIGATIONAL');

-- CreateEnum
CREATE TYPE "KeywordPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "KeywordStatus" AS ENUM ('NEW', 'ASSIGNED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('WEBSITE', 'LINKEDIN', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'REDDIT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'WRITER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "website_url" TEXT NOT NULL,
    "competitor_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "industry" TEXT,
    "target_audience" TEXT,
    "brand_voice" JSONB,
    "content_rules" TEXT,
    "scrape_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "gdrive_folder_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_writers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_writers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "keywords" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "keyword" TEXT NOT NULL,
    "monthly_volume" INTEGER,
    "difficulty" INTEGER,
    "intent" "KeywordIntent",
    "cluster" TEXT,
    "priority" "KeywordPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "KeywordStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "keywords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_pieces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "assigned_to" UUID,
    "type" "ContentType" NOT NULL,
    "blog_subtype" "BlogSubtype",
    "page_type" "PageType",
    "page_sections" JSONB,
    "title" TEXT NOT NULL,
    "primary_keyword" TEXT,
    "lsi_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "paa_questions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "h_tag_outline" JSONB,
    "word_count_target" INTEGER,
    "content_json" JSONB,
    "content_html" TEXT,
    "meta_title" TEXT,
    "meta_description" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'PLANNED',
    "qa_passed" BOOLEAN,
    "qa_notes" JSONB,
    "scheduled_date" TIMESTAMP(3),
    "is_refresh" BOOLEAN NOT NULL DEFAULT false,
    "published_url" TEXT,
    "prompt_used" TEXT,
    "model_used" TEXT,
    "max_tokens_sent" INTEGER,
    "template_id" UUID,
    "client_template_id" UUID,
    "form_field_values" JSONB,
    "gdoc_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_pieces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "content_piece_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "content_json" JSONB NOT NULL,
    "content_html" TEXT NOT NULL,
    "edited_by" TEXT,
    "change_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_calendar" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "content_piece_id" UUID,
    "planned_date" TIMESTAMP(3) NOT NULL,
    "platform" "Platform" NOT NULL,
    "month" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_calendar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "content_type" "ContentType" NOT NULL,
    "blog_subtype" "BlogSubtype",
    "page_type" "PageType",
    "system_prompt" TEXT NOT NULL,
    "user_prompt" TEXT NOT NULL,
    "h_tag_structure" JSONB,
    "prompt_instructions" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "system_prompt" TEXT NOT NULL,
    "user_prompt" TEXT NOT NULL,
    "h_tag_structure" JSONB,
    "prompt_instructions" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_field_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "content_type" "ContentType" NOT NULL,
    "blog_subtype" "BlogSubtype",
    "page_type" "PageType",
    "fields" JSONB NOT NULL,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_field_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_usage_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "content_piece_id" UUID,
    "user_id" UUID NOT NULL,
    "model" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "total_tokens" INTEGER NOT NULL,
    "max_tokens_sent" INTEGER NOT NULL,
    "cost_estimate" DOUBLE PRECISION,
    "purpose" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "client_writers_client_id_user_id_key" ON "client_writers"("client_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_versions_content_piece_id_version_number_key" ON "content_versions"("content_piece_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "form_field_configs_client_id_content_type_blog_subtype_page_key" ON "form_field_configs"("client_id", "content_type", "blog_subtype", "page_type");

-- AddForeignKey
ALTER TABLE "client_writers" ADD CONSTRAINT "client_writers_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_writers" ADD CONSTRAINT "client_writers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "keywords" ADD CONSTRAINT "keywords_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_pieces" ADD CONSTRAINT "content_pieces_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_pieces" ADD CONSTRAINT "content_pieces_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_pieces" ADD CONSTRAINT "content_pieces_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_pieces" ADD CONSTRAINT "content_pieces_client_template_id_fkey" FOREIGN KEY ("client_template_id") REFERENCES "client_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_content_piece_id_fkey" FOREIGN KEY ("content_piece_id") REFERENCES "content_pieces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_calendar" ADD CONSTRAINT "content_calendar_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_calendar" ADD CONSTRAINT "content_calendar_content_piece_id_fkey" FOREIGN KEY ("content_piece_id") REFERENCES "content_pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_templates" ADD CONSTRAINT "client_templates_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_templates" ADD CONSTRAINT "client_templates_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_field_configs" ADD CONSTRAINT "form_field_configs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_usage_logs" ADD CONSTRAINT "token_usage_logs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_usage_logs" ADD CONSTRAINT "token_usage_logs_content_piece_id_fkey" FOREIGN KEY ("content_piece_id") REFERENCES "content_pieces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_usage_logs" ADD CONSTRAINT "token_usage_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

