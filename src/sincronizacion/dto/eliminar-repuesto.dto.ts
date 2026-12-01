import { IsString, MaxLength, MinLength } from 'class-validator';

/** Repuesto eliminado, inactivo o descontinuado en proformas: deja de mostrarse en la web */
export class EliminarRepuestoDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  sku: string;
}
