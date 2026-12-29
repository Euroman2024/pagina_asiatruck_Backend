import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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

  /** Catálogo público: sin el SKU (código interno de bodega) */
  findAll() {
    return this.prisma.repuesto.findMany({ include: INCLUDE_COMPLETO, omit: { sku: true } });
  }

  findOne(id: string) {
    return this.prisma.repuesto.findUnique({ where: { id }, include: INCLUDE_COMPLETO, omit: { sku: true } });
  }

  /** Panel de administración: con el SKU */
  findAllAdmin() {
    return this.prisma.repuesto.findMany({ include: INCLUDE_COMPLETO });
  }

  findOneAdmin(id: string) {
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

  /**
   * Se borra de la web; en proformas queda INACTIVO (conserva su historial de kárdex).
   * Si proformas lo rechaza no se borra aquí; si no responde, se borra igual y se avisa.
   */
  async remove(id: string) {
    const repuesto = await this.prisma.repuesto.findUnique({ where: { id }, select: { sku: true } });
    if (!repuesto) throw new NotFoundException('Repuesto no encontrado');

    const sincronizacionProformas = await this.proformas.eliminarRepuesto(repuesto.sku);
    if (!sincronizacionProformas.ok && !sincronizacionProformas.sinConexion) {
      throw new ConflictException(`El sistema de proformas no lo permite: ${sincronizacionProformas.error}`);
    }
    await this.prisma.$transaction([
      this.prisma.compatibilidad.deleteMany({ where: { repuestoId: id } }),
      this.prisma.repuesto.delete({ where: { id } }),
    ]);
    return { id, sku: repuesto.sku, sincronizacionProformas };
  }
}
