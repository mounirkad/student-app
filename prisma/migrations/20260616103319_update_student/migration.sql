/*
  Warnings:

  - Added the required column `dateNaiss` to the `Student` table without a default value. This is not possible if the table is not empty.
  - Added the required column `niveau` to the `Student` table without a default value. This is not possible if the table is not empty.
  - Added the required column `notes` to the `Student` table without a default value. This is not possible if the table is not empty.
  - Added the required column `telephone` to the `Student` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "dateNaiss" TEXT NOT NULL,
ADD COLUMN     "niveau" TEXT NOT NULL,
ADD COLUMN     "notes" JSONB NOT NULL,
ADD COLUMN     "telephone" TEXT NOT NULL;
