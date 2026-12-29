/*
  Warnings:

  - You are about to drop the `Category` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Tag` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `_CategoryToPost` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `_PostToTag` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "PostCategory" AS ENUM ('Opinion', 'Analysis', 'Technology', 'Culture', 'Society', 'Reviews', 'Personal', 'Religion', 'Health', 'Travel', 'Fitness', 'Sports', 'Books', 'Politics', 'Science', 'Education', 'Philosophy', 'Psychology', 'Cooperate', 'Business', 'Entrepreneurship', 'Leadership', 'Marketing', 'Finance', 'Investing', 'Careers', 'Productivity', 'Management', 'AI');

-- DropForeignKey
ALTER TABLE "_CategoryToPost" DROP CONSTRAINT "_CategoryToPost_A_fkey";

-- DropForeignKey
ALTER TABLE "_CategoryToPost" DROP CONSTRAINT "_CategoryToPost_B_fkey";

-- DropForeignKey
ALTER TABLE "_PostToTag" DROP CONSTRAINT "_PostToTag_A_fkey";

-- DropForeignKey
ALTER TABLE "_PostToTag" DROP CONSTRAINT "_PostToTag_B_fkey";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "categories" "PostCategory"[];

-- DropTable
DROP TABLE "Category";

-- DropTable
DROP TABLE "Tag";

-- DropTable
DROP TABLE "_CategoryToPost";

-- DropTable
DROP TABLE "_PostToTag";
