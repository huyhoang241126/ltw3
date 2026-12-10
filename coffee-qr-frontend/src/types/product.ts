/** JSON thô từ menu-service (snake_case) */
export interface ProductDto {
  id: number;
  name: string;
  description: string | null;
  price: number;
  available: boolean;
  category_id: number;
  category_name: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryDto {
  id: number;
  name: string;
  active: boolean;
  sort_order: number;
}

/** Kiểu dùng trong UI (camelCase) */
export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  available: boolean;
  categoryId: number;
  categoryName: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: number;
  name: string;
  active: boolean;
  sortOrder: number;
}

export interface CreateProductInput {
  name: string;
  description?: string;
  price: number;
  categoryId: number;
  available?: boolean;
  imageUrl?: string;
}

/** PUT /products/{id}: backend chỉ cập nhật field khác null (không cập nhật image_url) */
export type UpdateProductInput = Partial<Omit<CreateProductInput, 'imageUrl'>>;

export interface CreateCategoryInput {
  name: string;
  sortOrder?: number;
  active?: boolean;
}

export interface DeleteProductResult {
  message: string;
  deletedId: number;
}
