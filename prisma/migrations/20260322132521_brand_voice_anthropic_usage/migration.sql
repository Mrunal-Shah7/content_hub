-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "brand_voice_extracted_at" TIMESTAMP(3),
ADD COLUMN     "brand_voice_extraction_model" TEXT,
ADD COLUMN     "brand_voice_input_tokens" INTEGER,
ADD COLUMN     "brand_voice_output_tokens" INTEGER;
