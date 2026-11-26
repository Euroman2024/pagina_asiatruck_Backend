-- CreateTable
CREATE TABLE "_MarcaToRepuesto" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_MarcaToRepuesto_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_MarcaToRepuesto_B_index" ON "_MarcaToRepuesto"("B");

-- AddForeignKey
ALTER TABLE "_MarcaToRepuesto" ADD CONSTRAINT "_MarcaToRepuesto_A_fkey" FOREIGN KEY ("A") REFERENCES "Marca"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MarcaToRepuesto" ADD CONSTRAINT "_MarcaToRepuesto_B_fkey" FOREIGN KEY ("B") REFERENCES "Repuesto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
