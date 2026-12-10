import { axiosClient } from './axiosClient';
import { mapCategory, mapProduct } from './mappers';
import type {
  Category,
  CategoryDto,
  CreateCategoryInput,
  CreateProductInput,
  DeleteProductResult,
  Product,
  ProductDto,
  UpdateProductInput,
} from '../types/product';

export async function getProducts(): Promise<Product[]> {
  const { data } = await axiosClient.get<ProductDto[]>('/products');
  return data.map(mapProduct);
}

export async function getProduct(id: number): Promise<Product> {
  const { data } = await axiosClient.get<ProductDto>(`/products/${id}`);
  return mapProduct(data);
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const { data } = await axiosClient.post<ProductDto>('/products', {
    name: input.name,
    description: input.description ?? null,
    price: input.price,
    category_id: input.categoryId,
    available: input.available ?? true,
    image_url: input.imageUrl || null,
  });
  return mapProduct(data);
}

/** Backend cập nhật từng phần: chỉ gửi field cần đổi */
export async function updateProduct(id: number, input: UpdateProductInput): Promise<Product> {
  const body: Record<string, string | number | boolean> = {};
  if (input.name !== undefined) body.name = input.name;
  if (input.description !== undefined) body.description = input.description;
  if (input.price !== undefined) body.price = input.price;
  if (input.categoryId !== undefined) body.category_id = input.categoryId;
  if (input.available !== undefined) body.available = input.available;
  const { data } = await axiosClient.put<ProductDto>(`/products/${id}`, body);
  return mapProduct(data);
}

export async function deleteProduct(id: number): Promise<DeleteProductResult> {
  const { data } = await axiosClient.delete<{ message: string; deleted_id: number }>(`/products/${id}`);
  return { message: data.message, deletedId: data.deleted_id };
}

export async function getCategories(): Promise<Category[]> {
  const { data } = await axiosClient.get<CategoryDto[]>('/categories');
  return data.map(mapCategory).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const { data } = await axiosClient.post<CategoryDto>('/categories', {
    name: input.name,
    sort_order: input.sortOrder ?? 0,
    active: input.active ?? true,
  });
  return mapCategory(data);
}
