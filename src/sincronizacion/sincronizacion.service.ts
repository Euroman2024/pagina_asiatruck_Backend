import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { SincronizarRepuestoDto } from './dto/sincronizar-repuesto.dto';

type Tx = Prisma.TransactionClient;

/** Recibe los repuestos del sistema de proformas y los crea o actualiza en la web por SKU */
@Injectable()
export class SincronizacionService {
  constructor(private prisma: PrismaService) {}

  async sincronizarRepuesto(dto: SincronizarRepuestoDto) {
    const sku = dto.sku.trim();

    return this.prisma.$transaction(async (tx) => {
      const existente = await tx.repuesto.findUnique({ where: { sku } });
      const categoriaId = dto.categoria ? await this.categoriaPorNombre(tx, dto.categoria) : undefined;
      const marcas = dto.marcas ? await this.marcasPorNombre(tx, dto.marcas) : undefined;

      const datos = {
        ...(dto.nombre !== undefined && { nombre: dto.nombre.trim() }),
        ...(dto.descripcion !== undefined && { descripcion: dto.descripcion?.trim() || null }),
        ...(dto.precio !== undefined && { precio: dto.precio }),
        ...(dto.stock !== undefined && { stock: dto.stock }),
        ...(dto.imagenes !== undefined && { imagenes: dto.imagenes }),
      };

      if (existente) {
        const actualizado = await tx.repuesto.update({
          where: { id: existente.id },
          data: {
            ...datos,
            ...(categoriaId && { categoriaId }),
            ...(marcas && { marcas: { set: marcas.map((id) => ({ id })) } }),
          },
        });
        return { accion: 'actualizado', id: actualizado.id, sku };
      }

      // Un repuesto nuevo necesita al menos nombre, precio y categoría
      if (!datos.nombre || datos.precio === undefined || !categoriaId) {
        throw new BadRequestException(`El repuesto ${sku} no existe en la web: envía nombre, precio y categoría para crearlo`);
      }
      const creado = await tx.repuesto.create({
        data: {
          sku,
          nombre: datos.nombre,
          descripcion: datos.descripcion ?? null,
          precio: datos.precio,
          stock: datos.stock ?? 0,
          imagenes: datos.imagenes ?? [],
          categoriaId,
          ...(marcas && { marcas: { connect: marcas.map((id) => ({ id })) } }),
        },
      });
      return { accion: 'creado', id: creado.id, sku };
    });
  }

  /** Categoría por nombre (sin distinguir mayúsculas); si no existe se crea */
  private async categoriaPorNombre(tx: Tx, nombre: string) {
    const limpio = nombre.trim();
    const encontrada = await tx.categoria.findFirst({ where: { nombre: { equals: limpio, mode: 'insensitive' } } });
    return (encontrada ?? (await tx.categoria.create({ data: { nombre: limpio } }))).id;
  }

  /** Marcas por nombre (sin distinguir mayúsculas); las que no existen se crean */
  private async marcasPorNombre(tx: Tx, nombres: string[]) {
    const ids: string[] = [];
    for (const nombre of [...new Set(nombres.map((n) => n.trim()).filter(Boolean))]) {
      const encontrada = await tx.marca.findFirst({ where: { nombre: { equals: nombre, mode: 'insensitive' } } });
      ids.push((encontrada ?? (await tx.marca.create({ data: { nombre } }))).id);
    }
    return ids;
  }
}
