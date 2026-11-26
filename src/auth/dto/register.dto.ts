import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class RegisterDto {
  @Transform(recortar)
  @IsEmail({}, { message: 'Ingresa un email válido' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password: string;

  @IsOptional()
  @IsString()
  nombre?: string;

  @Transform(recortar)
  @Matches(/^\+?[\d\s-]{7,20}$/, { message: 'Ingresa un teléfono válido' })
  telefono: string;

  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(500, { message: 'El comentario no puede superar los 500 caracteres' })
  comentario?: string;
}
