import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProformasClienteService } from '../sincronizacion/proformas-cliente.service';
import { CreateRepuestoDto } from './dto/create-repuesto.dto';
import { UpdateRepuestoDto } from './dto/update-repuesto.dto';

const INCLUDE_COMPLETO = {
  categoria: true,
  marcas: true,
  compatibilidad: { include: { modelo: { include: { marca: true } } } },
} as const;

@Injectable()
export class RepuestosService {
  constructor(
    private prisma: PrismaService,
    private proformas: ProformasClienteService,
  ) {}

  /**
   * Con la sincronización activa el stock no se toca desde la web: lo controla el kárdex de
   * proformas (un repuesto nuevo nace en 0 y su stock llega desde proformas).
   * Lo demás se guarda aquí y se envía a proformas; el resultado va en `sincronizacionProformas`.
   */
  async create({ marcaIds, modeloIds, ...data }: CreateRepuestoDto) {
    const creado = await this.prisma.repuesto.create({
      data: {
        ...data,
        ...(this.proformas.activa && { stock: 0 }),
        marcas: marcaIds?.length ? { connect: marcaIds.map((id) => ({ id })) } : undefined,
        compatibilidad: modeloIds?.length
          ? { create: modeloIds.map((modeloId) => ({ modeloId })) }
          : undefined,
      },
    });
    return { ...creado, sincronizacionProformas: await this.proformas.enviarRepuesto(creado.id) };
  }

  findAll() {
    return this.prisma.repuesto.findMany({ include: INCLUDE_COMPLETO });
  }

  findOne(id: string) {
    return this.prisma.repuesto.findUnique({ where: { id }, include: INCLUDE_COMPLETO });
  }

  async update(id: string, { marcaIds, modeloIds, stock, ...data }: UpdateRepuestoDto) {
    const anterior = await this.prisma.repuesto.findUnique({ where: { id }, select: { sku: true } });
    const actualizado = await this.prisma.repuesto.update({
      where: { id },
      data: {
        ...data,
        ...(!this.proformas.activa && stock !== undefined && { stock }),
        // Si viene la lista, reemplaza por completo las marcas
        marcas: marcaIds ? { set: marcaIds.map((marcaId) => ({ id: marcaId })) } : undefined,
        // Si viene la lista, reemplaza por completo los modelos compatibles
        compatibilidad: modeloIds
          ? { deleteMany: {}, create: modeloIds.map((modeloId) => ({ modeloId })) }
          : undefined,
      },
    });
    return { ...actualizado, sincronizacionProformas: await this.proformas.enviarRepuesto(id, anterior?.sku) };
  }

  remove(id: string) {
    return this.prisma.$transaction([
      this.prisma.compatibilidad.deleteMany({ where: { repuestoId: id } }),
      this.prisma.repuesto.delete({ where: { id } }),
    ]);
  }
}
