export class CreateRepuestoDto {
  sku: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  stock: number;
  imagenes: string[];
  categoriaId: string;
  marcaIds?: string[];
  modeloIds?: string[];
}
