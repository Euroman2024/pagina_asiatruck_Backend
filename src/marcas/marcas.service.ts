import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProformasClienteService, ResultadoEnvio } from '../sincronizacion/proformas-cliente.service';
import { CreateMarcaDto } from './dto/create-marca.dto';
import { UpdateMarcaDto } from './dto/update-marca.dto';

const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim();

/**
 * Marcas de la web. Crear, renombrar y eliminar se sincroniza con el sistema de proformas:
 * primero se envía allá; si proformas lo rechaza (p. ej. la usan repuestos activos) no se hace aquí.
 * Si proformas no responde, el cambio se hace igual y se avisa en `sincronizacionProformas`.
 * Los modelos son solo de la web (proformas no los tiene).
 */
@Injectable()
export class MarcasService {
  constructor(
    private prisma: PrismaService,
    private proformas: ProformasClienteService,
  ) {}

  async create(dto: CreateMarcaDto) {
    const nombre = limpiar(dto.nombre ?? '');
    if (!nombre) throw new BadRequestException('Escribe el nombre de la marca');
    await this.exigirNombreLibre(nombre);

    const sincronizacionProformas = await this.enviar('guardar', nombre);
    const creada = await this.prisma.marca.create({ data: { ...dto, nombre } });
    return { ...creada, sincronizacionProformas };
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

  async update(id: string, dto: UpdateMarcaDto) {
    const actual = await this.prisma.marca.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Marca no encontrada');

    const nombre = dto.nombre !== undefined ? limpiar(dto.nombre) : actual.nombre;
    if (!nombre) throw new BadRequestException('El nombre no puede estar vacío');

    if (nombre !== actual.nombre) await this.exigirNombreLibre(nombre, id);
    // Se envía siempre: guardar de nuevo sirve para reintentar si antes proformas no respondió
    const sincronizacionProformas: ResultadoEnvio = await this.enviar('guardar', nombre, actual.nombre);
    const actualizada = await this.prisma.marca.update({ where: { id }, data: { ...dto, nombre } });
    return { ...actualizada, sincronizacionProformas };
  }

  async remove(id: string) {
    const actual = await this.prisma.marca.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Marca no encontrada');
    const enUso = await this.prisma.modelo.count({ where: { marcaId: id } });
    if (enUso > 0) {
      throw new ConflictException(
        `No se puede eliminar: la marca tiene ${enUso} ${enUso === 1 ? 'modelo' : 'modelos'}. Elimina esos modelos primero.`,
      );
    }
    const sincronizacionProformas = await this.enviar('eliminar', actual.nombre);
    const eliminada = await this.prisma.marca.delete({ where: { id } });
    return { ...eliminada, sincronizacionProformas };
  }

  /** Sin distinguir mayúsculas: "jac" y "JAC" serían la misma marca en proformas */
  private async exigirNombreLibre(nombre: string, exceptoId?: string) {
    const otra = await this.prisma.marca.findFirst({
      where: { nombre: { equals: nombre, mode: 'insensitive' }, ...(exceptoId && { NOT: { id: exceptoId } }) },
    });
    if (otra) throw new ConflictException(`Ya existe la marca "${otra.nombre}"`);
  }

  /** Envía a proformas; si proformas lo rechaza, corta con el motivo */
  private async enviar(accion: 'guardar' | 'eliminar', nombre: string, nombreAnterior?: string) {
    const resultado = await this.proformas.enviarCatalogo('marca', accion, nombre, { nombreAnterior });
    if (!resultado.ok && !resultado.sinConexion) {
      throw new ConflictException(`El sistema de proformas no lo permite: ${resultado.error}`);
    }
    return resultado;
  }
}
