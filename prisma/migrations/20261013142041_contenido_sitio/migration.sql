-- CreateTable
CREATE TABLE "ContenidoSitio" (
    "id" TEXT NOT NULL DEFAULT 'sitio',
    "datos" JSONB NOT NULL,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContenidoSitio_pkey" PRIMARY KEY ("id")
);
