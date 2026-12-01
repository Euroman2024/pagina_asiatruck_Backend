import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Categoría o marca enviada por el sistema de proformas. Se identifica por el nombre
 * (sin distinguir mayúsculas); al renombrar llega también el nombre anterior.
 *   guardar:  crea, renombra o (si no existía) crea con el nombre nuevo
 *   eliminar: se quita de la web (rechaza si aún la usan repuestos o modelos)
 */
export class SincronizarCatalogoDto {
  @IsIn(['categoria', 'marca'])
  tipo: 'categoria' | 'marca';

  @IsIn(['guardar', 'eliminar'])
  accion: 'guardar' | 'eliminar';

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nombre_anterior?: string;
}
