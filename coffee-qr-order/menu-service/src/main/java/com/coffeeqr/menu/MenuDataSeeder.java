package com.coffeeqr.menu;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Khởi tạo dữ liệu mẫu idempotent cho menu_db (chỉ chèn khi bảng còn trống).
 */
@Component
public class MenuDataSeeder implements CommandLineRunner {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public MenuDataSeeder(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Override
    public void run(String... args) {
        if (categoryRepository.count() > 0 || productRepository.count() > 0) {
            return;
        }

        Category c1 = new Category();
        c1.setName("Cà phê truyền thống");
        c1.setSortOrder(1);
        c1.setActive(true);
        c1 = categoryRepository.save(c1);

        Category c2 = new Category();
        c2.setName("Trà & Trà sữa");
        c2.setSortOrder(2);
        c2.setActive(true);
        c2 = categoryRepository.save(c2);

        Category c3 = new Category();
        c3.setName("Đá xay & Bánh ngọt");
        c3.setSortOrder(3);
        c3.setActive(true);
        categoryRepository.save(c3);

        Product p1 = new Product();
        p1.setCategoryId(c1.getId());
        p1.setName("Cà phê đen đá");
        p1.setDescription("Cà phê phin truyền thống đậm vị");
        p1.setPrice(25000L);
        p1.setAvailable(true);
        productRepository.save(p1);

        Product p2 = new Product();
        p2.setCategoryId(c1.getId());
        p2.setName("Bạc xỉu");
        p2.setDescription("Nhiều sữa tươi, ít cà phê thơm béo");
        p2.setPrice(32000L);
        p2.setAvailable(true);
        productRepository.save(p2);

        Product p3 = new Product();
        p3.setCategoryId(c2.getId());
        p3.setName("Trà đào cam sả");
        p3.setDescription("Trà đen ủ lạnh kèm đào miếng và sả tươi");
        p3.setPrice(35000L);
        p3.setAvailable(true);
        productRepository.save(p3);

        Product p4 = new Product();
        p4.setCategoryId(c1.getId());
        p4.setName("Cold Brew Cam Vàng");
        p4.setDescription("Cà phê ủ lạnh 16 giờ (Hiện đang hết món)");
        p4.setPrice(45000L);
        p4.setAvailable(false);
        productRepository.save(p4);
    }
}

