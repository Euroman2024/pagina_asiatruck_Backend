import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProformasClienteService, ResultadoEnvio } from '../sincronizacion/proformas-cliente.service';
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';

const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim();

/**
 * Categorías de la web. Crear, renombrar y eliminar se sincroniza con el sistema de proformas:
 * primero se envía allá; si proformas lo rechaza (p. ej. la usan repuestos activos) no se hace aquí.
 * Si proformas no responde, el cambio se hace igual y se avisa en `sincronizacionProformas`.
 */
@Injectable()
export class CategoriasService {
  constructor(
    private prisma: PrismaService,
    private proformas: ProformasClienteService,
  ) {}

  async create(dto: CreateCategoriaDto) {
    const nombre = limpiar(dto.nombre ?? '');
    if (!nombre) throw new BadRequestException('Escribe el nombre de la categoría');
    await this.exigirNombreLibre(nombre);

    const sincronizacionProformas = await this.enviar('guardar', nombre, { descripcion: dto.descripcion ?? null });
    const creada = await this.prisma.categoria.create({ data: { ...dto, nombre } });
    return { ...creada, sincronizacionProformas };
  }

  findAll() {
    return this.prisma.categoria.findMany({ orderBy: { nombre: "asc" } });
  }

  findOne(id: string) {
    return this.prisma.categoria.findUnique({ where: { id } });
  }

  async update(id: string, dto: UpdateCategoriaDto) {
    const actual = await this.prisma.categoria.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Categoría no encontrada');

    const nombre = dto.nombre !== undefined ? limpiar(dto.nombre) : actual.nombre;
    if (!nombre) throw new BadRequestException('El nombre no puede estar vacío');
    if (nombre !== actual.nombre) await this.exigirNombreLibre(nombre, id);

    // Se envía siempre: guardar de nuevo sirve para reintentar si antes proformas no respondió
    const sincronizacionProformas: ResultadoEnvio = await this.enviar('guardar', nombre, {
      nombreAnterior: actual.nombre,
      ...(dto.descripcion !== undefined && { descripcion: dto.descripcion }),
    });
    const actualizada = await this.prisma.categoria.update({ where: { id }, data: { ...dto, nombre } });
    return { ...actualizada, sincronizacionProformas };
  }

  async remove(id: string) {
    const actual = await this.prisma.categoria.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Categoría no encontrada');
    const enUso = await this.prisma.repuesto.count({ where: { categoriaId: id } });
    if (enUso > 0) {
      throw new ConflictException(
        `No se puede eliminar: la categoría tiene ${enUso} ${enUso === 1 ? 'repuesto' : 'repuestos'}. Pásalos a otra categoría o elimínalos primero.`,
      );
    }
    const sincronizacionProformas = await this.enviar('eliminar', actual.nombre);
    const eliminada = await this.prisma.categoria.delete({ where: { id } });
    return { ...eliminada, sincronizacionProformas };
  }

  /** Sin distinguir mayúsculas: "frenos" y "Frenos" serían la misma categoría en proformas */
  private async exigirNombreLibre(nombre: string, exceptoId?: string) {
    const otra = await this.prisma.categoria.findFirst({
      where: { nombre: { equals: nombre, mode: 'insensitive' }, ...(exceptoId && { NOT: { id: exceptoId } }) },
    });
    if (otra) throw new ConflictException(`Ya existe la categoría "${otra.nombre}"`);
  }

  /** Envía a proformas; si proformas lo rechaza, corta con el motivo */
  private async enviar(
    accion: 'guardar' | 'eliminar',
    nombre: string,
    extra?: { nombreAnterior?: string; descripcion?: string | null },
  ) {
    const resultado = await this.proformas.enviarCatalogo('categoria', accion, nombre, extra);
    if (!resultado.ok && !resultado.sinConexion) {
      throw new ConflictException(`El sistema de proformas no lo permite: ${resultado.error}`);
    }
    return resultado;
  }
}
