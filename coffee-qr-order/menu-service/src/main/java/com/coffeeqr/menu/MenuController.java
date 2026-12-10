package com.coffeeqr.menu;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
public class MenuController {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    public MenuController(ProductRepository productRepository, CategoryRepository categoryRepository) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
    }

    private Product enrichCategory(Product p) {
        if (p.getCategoryId() != null) {
            categoryRepository.findById(p.getCategoryId())
                    .ifPresent(c -> p.setCategoryName(c.getName()));
        }
        return p;
    }

    // GET /products - Xem toàn bộ danh sách món trong thực đơn
    @GetMapping("/products")
    public List<Product> getAllProducts() {
        Map<Long, String> catMap = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(Category::getId, Category::getName));
        List<Product> products = productRepository.findAll();
        products.forEach(p -> {
            if (p.getCategoryId() != null) {
                p.setCategoryName(catMap.get(p.getCategoryId()));
            }
        });
        return products;
    }

    // GET /products/{id} - Xem chi tiết món theo mã (Order Service gọi qua OpenFeign)
    @GetMapping("/products/{id}")
    public ResponseEntity<?> getProductById(@PathVariable Long id) {
        return productRepository.findById(id)
                .<ResponseEntity<?>>map(p -> ResponseEntity.ok(enrichCategory(p)))
                .orElseGet(() -> {
                    ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND, "Không tìm thấy món với id = " + id);
                    pd.setTitle("Product Not Found");
                    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
                });
    }

    // POST /products - Thêm món mới vào thực đơn
    @PostMapping("/products")
    public ResponseEntity<?> createProduct(@RequestBody Product product) {
        product.setId(null);
        if (product.getCategoryId() == null) {
            product.setCategoryId(1L);
        }
        if (product.getAvailable() == null) {
            product.setAvailable(true);
        }
        product.setCreatedAt(LocalDateTime.now());
        product.setUpdatedAt(LocalDateTime.now());
        Product saved = productRepository.save(product);
        return ResponseEntity.status(HttpStatus.CREATED).body(enrichCategory(saved));
    }

    // PUT /products/{id} - Cập nhật thông tin / giá / trạng thái còn hàng của món
    @PutMapping("/products/{id}")
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody Product req) {
        return productRepository.findById(id)
                .<ResponseEntity<?>>map(existing -> {
                    if (req.getName() != null) {
                        existing.setName(req.getName());
                    }
                    if (req.getDescription() != null) {
                        existing.setDescription(req.getDescription());
                    }
                    if (req.getPrice() != null) {
                        existing.setPrice(req.getPrice());
                    }
                    if (req.getCategoryId() != null) {
                        existing.setCategoryId(req.getCategoryId());
                    }
                    if (req.getAvailable() != null) {
                        existing.setAvailable(req.getAvailable());
                    }
                    existing.setUpdatedAt(LocalDateTime.now());
                    Product saved = productRepository.save(existing);
                    return ResponseEntity.ok(enrichCategory(saved));
                })
                .orElseGet(() -> {
                    ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND, "Không tìm thấy món với id = " + id);
                    pd.setTitle("Product Not Found");
                    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
                });
    }

    // DELETE /products/{id} - Xóa món khỏi thực đơn
    @DeleteMapping("/products/{id}")
    public ResponseEntity<?> deleteProduct(@PathVariable Long id) {
        if (!productRepository.existsById(id)) {
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                    HttpStatus.NOT_FOUND, "Không tìm thấy món với id = " + id);
            pd.setTitle("Product Not Found");
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
        }
        productRepository.deleteById(id);
        return ResponseEntity.ok(Map.of(
                "message", "Đã xóa món thành công",
                "deleted_id", id
        ));
    }

    // GET /categories - Xem danh sách danh mục
    @GetMapping("/categories")
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    // POST /categories - Tạo danh mục mới
    @PostMapping("/categories")
    public ResponseEntity<Category> createCategory(@RequestBody Category category) {
        category.setId(null);
        if (category.getSortOrder() == null) {
            category.setSortOrder(0);
        }
        if (category.getActive() == null) {
            category.setActive(true);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryRepository.save(category));
    }
}

