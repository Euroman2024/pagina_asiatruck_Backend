import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

/**
 * Repuesto enviado por el sistema de proformas. Se identifica por el SKU (= código en proformas).
 * Los campos que no lleguen no se modifican (así una variación de stock no reenvía las fotos).
 */
export class SincronizarRepuestoDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  sku: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  nombre?: string;

  @IsOptional()
  @IsString()
  descripcion?: string | null;

  /** Código cliente: el que se muestra al público en vez del código interno */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  codigo_cliente?: string | null;

  /** Precio unitario sin IVA */
  @IsOptional()
  @IsNumber()
  @Min(0)
  precio?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  /** Nombre de la categoría; si no existe en la web se crea */
  @IsOptional()
  @IsString()
  @MinLength(1)
  categoria?: string;

  /** Nombres de las marcas; las que no existan en la web se crean */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  marcas?: string[];

  /** Fotos (data URL o enlaces) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  imagenes?: string[];
}
