# `.github/skills/`

Thư mục tập trung các skill cho agent trong repo `ltw3` (tổng 39 skill, không dùng symlink):

- **7 skill Ponytail** (`ponytail*`): chế độ code tối giản, review, audit, sổ nợ `shortcut:`.
- **26 skill kỹ thuật phần mềm** (sao chép từ nguồn `addyosmani/agent-skills`, commit `57d90c8b`, ngày sao chép: `2026-12-13`): `accessibility-engineering`, `api-and-interface-design`, `browser-testing-with-devtools`, `ci-cd-and-automation`, `code-review-and-quality`, `code-simplification`, `constraint-driven-development`, `context-engineering`, `debugging-and-error-recovery`, `deprecation-and-migration`, `documentation-and-adrs`, `doubt-driven-development`, `frontend-ui-engineering`, `git-workflow-and-versioning`, `idea-refine`, `incremental-implementation`, `interview-me`, `observability-and-instrumentation`, `performance-optimization`, `planning-and-task-breakdown`, `security-and-hardening`, `shipping-and-launch`, `source-driven-development`, `spec-driven-development`, `test-driven-development`, `using-agent-skills`.
- **6 skill thiết kế** (chuyển từ `.github/prompts/` sang ngày `2026-12-13`): `banner-design`, `brand`, `design`, `design-system`, `slides`, `ui-styling`.

## Cách cập nhật
- Với nhóm `addyosmani/agent-skills`: kéo bản mới về thư mục tạm rồi sao chép dereference (`cp -rL <nguồn>/skills/<tên> .github/skills/<tên>`) — không đưa các thư mục symlink vào Git.
- Lưu ý cho repo `ltw3`: `ui-styling` hướng tới `shadcn/ui` (khác stack React 18 + Tailwind v4 tự dựng của `coffee-qr-frontend`); `ponytail-task-to-pr` có `git push` nên chỉ gọi thủ công khi thật sự cần.

