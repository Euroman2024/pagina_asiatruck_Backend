import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateModeloDto } from './dto/create-modelo.dto';
import { UpdateModeloDto } from './dto/update-modelo.dto';

@Injectable()
export class ModelosService {
  constructor(private prisma: PrismaService) {}

  create(createModeloDto: CreateModeloDto) {
    return this.prisma.modelo.create({ data: createModeloDto });
  }

  findAll() {
    return this.prisma.modelo.findMany({ include: { marca: true } });
  }

  findOne(id: string) {
    return this.prisma.modelo.findUnique({
      where: { id },
      include: { marca: true },
    });
  }

  update(id: string, updateModeloDto: UpdateModeloDto) {
    return this.prisma.modelo.update({ where: { id }, data: updateModeloDto });
  }

  remove(id: string) {
    return this.prisma.$transaction([
      this.prisma.compatibilidad.deleteMany({ where: { modeloId: id } }),
      this.prisma.modelo.delete({ where: { id } }),
    ]);
  }
}