-- AlterTable: la contraseña pasa a ser opcional (cuentas creadas con Google) y se agrega el id de Google
ALTER TABLE "Usuario" ALTER COLUMN "password" DROP NOT NULL,
ADD COLUMN     "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_googleId_key" ON "Usuario"("googleId");
