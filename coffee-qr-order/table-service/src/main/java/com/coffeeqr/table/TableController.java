package com.coffeeqr.table;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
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
    public ResponseEntity<?> getTableById(@PathVariable Long id) {
        Optional<DiningTable> tableOpt = tableRepository.findById(id);
        if (tableOpt.isEmpty()) {
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Không tìm thấy bàn với id = " + id);
            pd.setTitle("Table Not Found");
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
        }
        DiningTable table = tableOpt.get();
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
        req.setId(null);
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

    // Khách quét QR mở phiên bàn
    @PostMapping("/tables/{id}/open-session")
    public ResponseEntity<?> openSession(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        Optional<DiningTable> tableOpt = tableRepository.findById(id);
        if (tableOpt.isEmpty()) {
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Không tìm thấy bàn id = " + id);
            pd.setTitle("Table Not Found");
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
        }
        DiningTable table = tableOpt.get();
        if (body != null && body.containsKey("qr_secret") && !table.getQrSecret().equals(body.get("qr_secret"))) {
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, "Mã qr_secret không hợp lệ cho bàn " + table.getCode());
            pd.setTitle("Invalid QR Secret");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(pd);
        }

        Optional<TableSession> existing = sessionRepository.findFirstByTableIdAndStatus(id, "ACTIVE");
        if (existing.isPresent()) {
            return ResponseEntity.ok(existing.get());
        }

        table.setStatus("SERVING");
        tableRepository.save(table);

        TableSession session = new TableSession();
        session.setTableId(id);
        session.setStatus("ACTIVE");
        session.setOpenedAt(LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionRepository.save(session));
    }

    // Đóng phiên bàn
    @PostMapping("/tables/{id}/close-session")
    public ResponseEntity<?> closeSession(@PathVariable Long id) {
        Optional<DiningTable> tableOpt = tableRepository.findById(id);
        if (tableOpt.isEmpty()) {
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Không tìm thấy bàn id = " + id);
            pd.setTitle("Table Not Found");
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
        }
        DiningTable table = tableOpt.get();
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

