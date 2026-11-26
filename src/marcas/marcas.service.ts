import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMarcaDto } from './dto/create-marca.dto';
import { UpdateMarcaDto } from './dto/update-marca.dto';

@Injectable()
export class MarcasService {
  constructor(private prisma: PrismaService) {}

  create(createMarcaDto: CreateMarcaDto) {
    return this.prisma.marca.create({ data: createMarcaDto });
  }

  findAll() {
    return this.prisma.marca.findMany({ include: { modelos: true } });
  }

  findOne(id: string) {
    return this.prisma.marca.findUnique({
      where: { id },
      include: { modelos: true },
    });
  }

  update(id: string, updateMarcaDto: UpdateMarcaDto) {
    return this.prisma.marca.update({ where: { id }, data: updateMarcaDto });
  }

  async remove(id: string) {
    const enUso = await this.prisma.modelo.count({ where: { marcaId: id } });
    if (enUso > 0) {
      throw new ConflictException(
        `No se puede eliminar: la marca tiene ${enUso} ${enUso === 1 ? 'modelo' : 'modelos'}. Elimina esos modelos primero.`,
      );
    }
    return this.prisma.marca.delete({ where: { id } });
  }
}