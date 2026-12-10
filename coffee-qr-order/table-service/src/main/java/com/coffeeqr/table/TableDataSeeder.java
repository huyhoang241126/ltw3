package com.coffeeqr.table;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Khởi tạo dữ liệu bàn và phiên QR mẫu idempotent cho table_db.
 */
@Component
public class TableDataSeeder implements CommandLineRunner {

    private final DiningTableRepository tableRepository;
    private final TableSessionRepository sessionRepository;

    public TableDataSeeder(DiningTableRepository tableRepository, TableSessionRepository sessionRepository) {
        this.tableRepository = tableRepository;
        this.sessionRepository = sessionRepository;
    }

    @Override
    public void run(String... args) {
        if (tableRepository.count() > 0) {
            return;
        }

        DiningTable t1 = new DiningTable();
        t1.setCode("B01");
        t1.setSeats(4);
        t1.setQrSecret("qr-secret-b01");
        t1.setStatus("SERVING");
        t1 = tableRepository.save(t1);

        DiningTable t2 = new DiningTable();
        t2.setCode("B02");
        t2.setSeats(2);
        t2.setQrSecret("qr-secret-b02");
        t2.setStatus("EMPTY");
        tableRepository.save(t2);

        DiningTable t3 = new DiningTable();
        t3.setCode("B03");
        t3.setSeats(6);
        t3.setQrSecret("qr-secret-b03");
        t3.setStatus("EMPTY");
        tableRepository.save(t3);

        TableSession s1 = new TableSession();
        s1.setTableId(t1.getId());
        s1.setStatus("ACTIVE");
        s1.setOpenedAt(LocalDateTime.now());
        sessionRepository.save(s1);
    }
}

