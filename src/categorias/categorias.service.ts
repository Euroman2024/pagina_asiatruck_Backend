import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';

@Injectable()
export class CategoriasService {
  constructor(private prisma: PrismaService) {}

  create(createCategoriaDto: CreateCategoriaDto) {
    return this.prisma.categoria.create({ data: createCategoriaDto });
  }

  findAll() {
    return this.prisma.categoria.findMany({ orderBy: { nombre: "asc" } });
  }

  findOne(id: string) {
    return this.prisma.categoria.findUnique({ where: { id } });
  }

  update(id: string, updateCategoriaDto: UpdateCategoriaDto) {
    return this.prisma.categoria.update({ where: { id }, data: updateCategoriaDto });
  }

  async remove(id: string) {
    const enUso = await this.prisma.repuesto.count({ where: { categoriaId: id } });
    if (enUso > 0) {
      throw new ConflictException(
        `No se puede eliminar: la categoría tiene ${enUso} ${enUso === 1 ? 'repuesto' : 'repuestos'}. Pásalos a otra categoría o elimínalos primero.`,
      );
    }
    return this.prisma.categoria.delete({ where: { id } });
  }
}