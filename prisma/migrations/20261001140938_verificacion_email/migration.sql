-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "codigoEnviadoEn" TIMESTAMP(3),
ADD COLUMN     "codigoExpira" TIMESTAMP(3),
ADD COLUMN     "codigoHash" TEXT,
ADD COLUMN     "codigoIntentos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailVerificado" BOOLEAN NOT NULL DEFAULT false;

-- Las cuentas que ya existían quedan verificadas (no deben quedar bloqueadas)
UPDATE "Usuario" SET "emailVerificado" = true;
