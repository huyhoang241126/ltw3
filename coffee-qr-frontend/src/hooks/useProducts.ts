import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCategory,
  createProduct,
  deleteProduct,
  getCategories,
  getProducts,
  updateProduct,
} from '../api/menuApi';
import { queryKeys } from '../api/queryKeys';
import type { CreateCategoryInput, CreateProductInput, Product, UpdateProductInput } from '../types/product';

export function useProducts() {
  return useQuery({ queryKey: queryKeys.products, queryFn: getProducts });
}

export function useCategories() {
  return useQuery({ queryKey: queryKeys.categories, queryFn: getCategories });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProductInput) => createProduct(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.products }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateProductInput }) => updateProduct(id, input),
    // Cập nhật lạc quan cho công tắc Còn/Hết món
    onMutate: async ({ id, input }) => {
      await qc.cancelQueries({ queryKey: queryKeys.products });
      const previous = qc.getQueryData<Product[]>(queryKeys.products);
      qc.setQueryData<Product[]>(queryKeys.products, (old) =>
        old?.map((p) => (p.id === id ? { ...p, ...input } : p)),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(queryKeys.products, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.products }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.products }),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.categories }),
  });
}
