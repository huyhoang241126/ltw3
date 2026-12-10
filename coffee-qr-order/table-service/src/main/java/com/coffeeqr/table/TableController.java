package com.coffeeqr.table;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
public class TableController {

    private final DiningTableRepository tableRepository;
    private final TableSessionRepository sessionRepository;

    public TableController(DiningTableRepository tableRepository, TableSessionRepository sessionRepository) {
        this.tableRepository = tableRepository;
        this.sessionRepository = sessionRepository;
    }

    @GetMapping("/tables")
    public List<DiningTable> getAllTables() {
        return tableRepository.findAll();
    }

    @GetMapping("/tables/{id}")
    public ResponseEntity<Map<String, Object>> getTableById(@PathVariable Long id) {
        DiningTable table = tableRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Table Not Found", "Không tìm thấy bàn với id = " + id));
        Optional<TableSession> activeSession = sessionRepository.findFirstByTableIdAndStatus(id, "ACTIVE");
        return ResponseEntity.ok(Map.of(
                "id", table.getId(),
                "code", table.getCode(),
                "seats", table.getSeats(),
                "qr_secret", table.getQrSecret(),
                "status", table.getStatus(),
                "active_session_id", activeSession.map(TableSession::getId).orElse(0L)
        ));
    }

    @PostMapping("/tables")
    public ResponseEntity<DiningTable> createTable(@RequestBody DiningTable req) {
        if (req.getCode() == null || req.getCode().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Table Code", "Mã bàn (code) không được để trống");
        }
        req.setId(null);
        req.setCode(req.getCode().trim());
        if (req.getQrSecret() == null || req.getQrSecret().isBlank()) {
            req.setQrSecret("qr-" + UUID.randomUUID().toString().substring(0, 8));
        }
        if (req.getStatus() == null || req.getStatus().isBlank()) {
            req.setStatus("EMPTY");
        }
        if (req.getSeats() == null || req.getSeats() <= 0) {
            req.setSeats(4);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(tableRepository.save(req));
    }

    // Khách quét QR mở phiên bàn: bắt buộc qr_secret, trả thêm mã bàn (code)
    @PostMapping("/tables/{id}/open-session")
    public ResponseEntity<TableSession> openSession(@PathVariable Long id,
                                                    @RequestBody(required = false) Map<String, String> body) {
        DiningTable table = tableRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Table Not Found", "Không tìm thấy bàn id = " + id));

        String providedSecret = null;
        if (body != null) {
            providedSecret = body.get("qr_secret") != null ? body.get("qr_secret") : body.get("qrSecret");
        }
        if (providedSecret == null || providedSecret.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "Missing QR Secret", "Thiếu hoặc rỗng mã qr_secret khi mở phiên bàn");
        }
        if (!table.getQrSecret().equals(providedSecret)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Invalid QR Secret",
                    "Mã qr_secret không hợp lệ cho bàn " + table.getCode());
        }

        Optional<TableSession> existing = sessionRepository.findFirstByTableIdAndStatus(id, "ACTIVE");
        if (existing.isPresent()) {
            TableSession current = existing.get();
            current.setCode(table.getCode());
            return ResponseEntity.ok(current);
        }

        table.setStatus("SERVING");
        tableRepository.save(table);

        TableSession session = new TableSession();
        session.setTableId(id);
        session.setStatus("ACTIVE");
        session.setOpenedAt(LocalDateTime.now());
        TableSession saved = sessionRepository.save(session);
        saved.setCode(table.getCode());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // Đóng phiên bàn
    @PostMapping("/tables/{id}/close-session")
    public ResponseEntity<Map<String, Object>> closeSession(@PathVariable Long id) {
        DiningTable table = tableRepository.findById(id)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "Table Not Found", "Không tìm thấy bàn id = " + id));
        table.setStatus("EMPTY");
        tableRepository.save(table);

        Optional<TableSession> existing = sessionRepository.findFirstByTableIdAndStatus(id, "ACTIVE");
        if (existing.isPresent()) {
            TableSession s = existing.get();
            s.setStatus("CLOSED");
            s.setClosedAt(LocalDateTime.now());
            sessionRepository.save(s);
        }
        return ResponseEntity.ok(Map.of(
                "message", "Đã đóng phiên bàn và trả bàn về EMPTY",
                "table_id", id,
                "table_code", table.getCode()
        ));
    }
}
