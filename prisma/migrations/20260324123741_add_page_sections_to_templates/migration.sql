-- AlterTable
ALTER TABLE "client_templates" ADD COLUMN     "page_sections" JSONB;

-- AlterTable
ALTER TABLE "templates" ADD COLUMN     "page_sections" JSONB;
