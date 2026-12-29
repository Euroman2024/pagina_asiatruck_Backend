import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { SincronizarRepuestoDto } from './dto/sincronizar-repuesto.dto';
import { SincronizarCatalogoDto } from './dto/sincronizar-catalogo.dto';

type Tx = Prisma.TransactionClient;

const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim();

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
        // Lo que llega como descripción son las notas internas de proformas: no se guardan en la web
        // (y si quedaron de antes, se borran en la próxima sincronización del repuesto)
        ...(dto.descripcion !== undefined && { descripcion: null }),
        ...(dto.codigo_cliente !== undefined && { codigoCliente: dto.codigo_cliente?.trim() || null }),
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
          descripcion: null,
          codigoCliente: datos.codigoCliente ?? null,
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

  /** Repuesto eliminado, inactivo o descontinuado en proformas: se quita de la web */
  async eliminarRepuesto(skuRecibido: string) {
    const sku = skuRecibido.trim();
    const repuesto = await this.prisma.repuesto.findUnique({ where: { sku } });
    if (!repuesto) return { accion: 'no_existia', sku };
    await this.prisma.$transaction([
      this.prisma.compatibilidad.deleteMany({ where: { repuestoId: repuesto.id } }),
      this.prisma.repuesto.delete({ where: { id: repuesto.id } }),
    ]);
    return { accion: 'eliminado', sku };
  }

  /**
   * Categoría o marca creada, renombrada o desactivada en proformas.
   * Se busca por el nombre anterior (si se renombró) o por el nombre, sin distinguir mayúsculas.
   */
  async sincronizarCatalogo(dto: SincronizarCatalogoDto) {
    const nombre = limpiar(dto.nombre);
    const anterior = limpiar(dto.nombre_anterior ?? '') || nombre;
    const singular = dto.tipo === 'marca' ? 'marca' : 'categoría';

    return this.prisma.$transaction(async (tx) => {
      const tabla = dto.tipo === 'marca' ? tx.marca : tx.categoria;
      // Prisma no permite una unión de delegados en las llamadas: se tipa como el de categoría
      const delegado = tabla as unknown as Tx['categoria'];
      const porNombre = (n: string) => delegado.findFirst({ where: { nombre: { equals: n, mode: 'insensitive' } } });
      const actual = await porNombre(anterior);

      if (dto.accion === 'eliminar') {
        if (!actual) return { accion: 'no_existia', nombre };
        if (dto.tipo === 'categoria') {
          const enUso = await tx.repuesto.count({ where: { categoriaId: actual.id } });
          if (enUso > 0) {
            throw new ConflictException(`En la página web la categoría "${actual.nombre}" tiene ${enUso} ${enUso === 1 ? 'repuesto' : 'repuestos'}`);
          }
          await tx.categoria.delete({ where: { id: actual.id } });
        } else {
          const modelos = await tx.modelo.count({ where: { marcaId: actual.id } });
          if (modelos > 0) {
            throw new ConflictException(`En la página web la marca "${actual.nombre}" tiene ${modelos} ${modelos === 1 ? 'modelo' : 'modelos'}: elimínalos allá primero`);
          }
          await tx.marca.delete({ where: { id: actual.id } });
        }
        return { accion: 'eliminada', nombre: actual.nombre };
      }

      // guardar
      if (actual) {
        const otra = await delegado.findFirst({
          where: { nombre: { equals: nombre, mode: 'insensitive' }, NOT: { id: actual.id } },
        });
        if (otra) throw new ConflictException(`En la página web ya existe otra ${singular} llamada "${otra.nombre}"`);
        if (actual.nombre === nombre) return { accion: 'sin_cambios', id: actual.id, nombre };
        await delegado.update({ where: { id: actual.id }, data: { nombre } });
        return { accion: 'renombrada', id: actual.id, nombre };
      }
      const yaExiste = await porNombre(nombre);
      if (yaExiste) return { accion: 'sin_cambios', id: yaExiste.id, nombre: yaExiste.nombre };
      const creada = await delegado.create({ data: { nombre } });
      return { accion: 'creada', id: creada.id, nombre };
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
