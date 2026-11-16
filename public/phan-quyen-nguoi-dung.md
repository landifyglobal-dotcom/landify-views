# Hệ thống phân quyền người dùng — Landify (nextjs-gis-ms)

> Tài liệu liệt kê toàn bộ tính năng, chức năng của hệ thống phân quyền theo người dùng ở frontend Next.js.
> Quyền thực thi cuối cùng nằm ở backend NestJS; frontend chỉ điều hướng, ẩn/hiện menu và chặn trang.
> Cập nhật: 11/11/2026.

---

## 1. Tổng quan mô hình phân quyền

Hệ thống phân quyền theo **4 lớp độc lập**, kết hợp với nhau:

| Lớp | Trường dữ liệu | Giá trị | Tác dụng chính |
|---|---|---|---|
| 1. Trạng thái đăng nhập | cookie `access_token` (JWT) | Khách vãng lai / Đã đăng nhập | Truy cập khu `/dashboard`, `/admin` và các thao tác cần đăng nhập |
| 2. Vai trò hệ thống | `role` (trong JWT và hồ sơ) | `ADMIN`, `MANAGER`, `CUSTOMER` | Phân tách khu quản trị (`/admin`) và khu người dùng (`/dashboard`) |
| 3. Loại tài khoản & vai trò trong tổ chức | `accountType`, `isOrganizationAccount`, `canManageOrganization`, `organizationMemberships[].memberRole` | `PERSONAL` / `ORGANIZATION`; Trưởng nhóm / Thành viên | Quản lý tổ chức, thanh toán, nâng cấp, dùng chung quota |
| 4. Vai trò người đăng tin | `posterRole` | `khach`, `chu_nha`, `moi_gioi`, `dang_thue` | Tính năng khi đăng tin (VD: cơ sở nhiều khu) |

Ngoài ra còn **trạng thái tài khoản** (`status`: `ACTIVE` / `INACTIVE`, bị chặn) do quản trị viên điều khiển.

---

## 2. Xác thực & phiên đăng nhập

### 2.1. Các chức năng xác thực
- **Đăng ký** tài khoản bằng email/mật khẩu (có Cloudflare Turnstile chống bot).
- **Xác thực email**, gửi lại email xác thực.
- **Đăng nhập** bằng email/mật khẩu hoặc **Google** (`/api/auth/google`).
- **Quên mật khẩu / Đặt lại mật khẩu** qua email.
- **Đặt mật khẩu lần đầu** cho tài khoản đăng ký bằng Google (`hasPassword = false`).
- **Đổi mật khẩu** trong Cài đặt.
- **Đăng xuất** (xóa cookie `access_token`).
- **Đăng ký thiết bị** khi đăng nhập (`deviceId`, `userAgent`, nền tảng…) — phục vụ chặn thiết bị.

### 2.2. Phiên đăng nhập
- Token JWT lưu ở cookie `access_token`, thời hạn **36 giờ**.
- Khi API trả `401` với thông báo token hết hạn/unauthorized → tự xóa cookie và chuyển về `/login`.

### 2.3. Điều hướng sau đăng nhập
- `ADMIN` / `MANAGER` → `/admin`.
- `CUSTOMER` → `/dashboard`.
- Nếu có tham số `next` (trang người dùng định vào trước khi bị yêu cầu đăng nhập) → quay lại đúng trang đó.
- Nếu `openNew=1` (bấm “Đăng tin” khi chưa đăng nhập) → qua `/auth/continue` để mở ngay form đăng tin mới.

---

## 3. Bảo vệ tuyến đường (Middleware)

File: `middleware.ts` — áp dụng cho `/dashboard/*`, `/admin/*`.

| Tình huống | Hành vi |
|---|---|
| Chưa đăng nhập, vào `/dashboard/*` hoặc `/admin/*` | Chuyển về `/login?next=<trang gốc>` |
| Chưa đăng nhập, vào `/dashboard/tin-dang*` | Như trên, thêm `openNew=1` |
| `CUSTOMER` vào `/admin/*` | Chuyển về `/dashboard` |
| `ADMIN`/`MANAGER` vào `/dashboard/*` | Chuyển về `/admin` |

Bổ sung: layout `(admin)` và `(dashboard)` kiểm tra lại phiên ở phía server, không có phiên → `/login`.

---

## 4. Quyền theo vai trò hệ thống

### 4.1. Khách vãng lai (chưa đăng nhập)
- Xem trang chủ, giới thiệu, bảng giá, hỗ trợ, tài liệu.
- Tìm kiếm, lọc, xem danh sách và chi tiết tin đăng trọ; xem bản đồ tin đăng.
- Xem trang công khai của người đăng (`/nguoi-dang/[userId]`).
- Đọc tin tức, danh mục tin tức.
- **Đặt lịch hẹn xem phòng** (không cần tài khoản).
- **Không được**: xem số điện thoại liên hệ, báo cáo vi phạm tin, đăng tin → hệ thống yêu cầu đăng nhập.

### 4.2. CUSTOMER — Người dùng (khu `/dashboard`)

| Menu | Đường dẫn | Chức năng |
|---|---|---|
| Bảng điều khiển | `/dashboard` | Thống kê tổng quan tài khoản |
| Tin đăng | `/dashboard/tin-dang` | Tạo, sửa, xóa, gia hạn tin của mình; xem thống kê lượt xem/quan tâm |
| Lịch hẹn xem phòng | `/dashboard/lich-hen` | Tab **Nhận được** (xác nhận / từ chối lịch hẹn của khách) và **Của tôi** (lịch đã đặt, hủy lịch) |
| Quản lý báo cáo | `/dashboard/bao-cao` | Xem, sửa, hủy báo cáo vi phạm mình đã gửi *(chỉ hiện khi đã từng gửi ít nhất 1 báo cáo)* |
| Thông báo | `/dashboard/notifications` | Danh sách thông báo, đánh dấu đã đọc |
| Thanh toán | `/dashboard/billing` | Ví LAND, nạp LAND, mua gói dịch vụ, lịch sử giao dịch *(xem mục 5.3)* |
| Nâng cấp tài khoản | `/dashboard/account-upgrade` | Chuyển đổi Cá nhân ⇄ Tổ chức *(xem mục 5.3)* |
| Quản lý tổ chức | `/dashboard/organization-management` | *(Chỉ hiện với người quản lý tổ chức — xem mục 5)* |
| Cài đặt | `/dashboard/settings` | Tab: Hồ sơ · Giao diện · Thông báo email · API keys · Mật khẩu |

Các thao tác khác khi đã đăng nhập:
- Xem số điện thoại liên hệ của tin đăng.
- Báo cáo tin vi phạm.
- Quản lý **API key** cá nhân (xem, tạo mới).
- Tùy chỉnh **nhận thông báo qua email**.
- Cập nhật hồ sơ (họ tên, số điện thoại, ảnh đại diện, tỉnh/thành).

### 4.3. ADMIN và MANAGER — Quản trị viên (khu `/admin`)

> Ở frontend, `ADMIN` và `MANAGER` **có quyền giao diện như nhau**. Mọi khác biệt (nếu có) do backend quyết định.

| Nhóm menu | Trang | Chức năng |
|---|---|---|
| Dashboard | `/admin` | Tổng quan hệ thống; huy hiệu đếm việc chờ duyệt (tự làm mới mỗi 60 giây) |
| **Tin đăng** | `/admin/listings` | Xem, duyệt, từ chối, ẩn, xóa, đổi trạng thái, bật/tắt hoạt động tin người dùng |
| | `/admin/listings-scraped` | Quản lý tin thu thập (cào) |
| | `/admin/reports` | Xử lý báo cáo vi phạm |
| | `/admin/listing-stats` | Thống kê lượt xem & quan tâm |
| **Nội dung** | `/admin/articles`, `/new`, `/categories` | Viết, sửa, xuất bản/ẩn, xóa bài viết; quản lý danh mục; tải ảnh bài viết *(chỉ ADMIN/MANAGER)* |
| **Người dùng** | `/admin/users` | Quản lý tài khoản *(xem mục 4.4)* |
| | `/admin/listing-users` | Danh sách người đăng tin và hồ sơ của họ |
| **Danh mục dữ liệu** | `/admin/room-types` | Loại phòng |
| | `/admin/amenities` | Tiện ích tin đăng |
| | `/admin/nearby-places` | Tiện ích lân cận |
| | `/admin/road-names` | Tên đường / hẻm |
| **Hệ thống** | `/admin/notifications` | Thông báo quản trị |
| | `/admin/settings` | Cấu hình hệ thống |

### 4.4. Quản lý tài khoản người dùng (`/admin/users`)

- **Tìm kiếm & lọc**: từ khóa, loại tài khoản (`PERSONAL`/`ORGANIZATION`), trạng thái (`ACTIVE`/`INACTIVE`), vai trò (`ADMIN`/`MANAGER`/`CUSTOMER`), khoảng ngày đăng ký, “mới trong N ngày” (1–365).
- **Sắp xếp** theo ngày tạo / ngày cập nhật, tăng/giảm; phân trang (tối đa 100 dòng/trang).
- **Xem chi tiết** tài khoản: email, họ tên, SĐT, trạng thái, tỉnh, xác thực email, phương thức đăng nhập, loại tài khoản, vai trò, ngày tạo/cập nhật.
- **Đổi vai trò** người dùng: `ADMIN` / `MANAGER` / `CUSTOMER`.
- **Chặn tài khoản**, với các tùy chọn kết hợp:
  - Chặn đăng nhập.
  - Ẩn toàn bộ tin đăng của người dùng.
  - Chặn các thiết bị đã đăng ký.
  - Ghi lý do chặn.
- **Mở khóa** tài khoản (đồng thời bỏ chặn thiết bị).
- **Thay đổi (rotate) API key** của người dùng.

---

## 5. Phân quyền theo tổ chức

### 5.1. Các loại chủ thể

| Chủ thể | Cách nhận biết |
|---|---|
| Tài khoản cá nhân độc lập | `accountType = PERSONAL`, không thuộc tổ chức nào |
| Tài khoản tổ chức (chủ nhóm) | `accountType = ORGANIZATION` hoặc `isOrganizationAccount = true` |
| Trưởng nhóm / Người quản lý | `canManageOrganization = true`, hoặc `memberRole` thuộc: `LEADER`, `TEAM_LEAD`, `ORG_LEADER`, `OWNER`, `ADMIN`, `MANAGER` |
| Thành viên thường | Tài khoản cá nhân có `organizationMemberships` nhưng không phải trưởng nhóm |

### 5.2. Quản lý tổ chức (`/dashboard/organization-management`)
Dành cho tài khoản tổ chức / người có quyền quản lý tổ chức:
- Xem danh sách thành viên (phân trang).
- **Mời thành viên** qua email.
- Xem lời mời đang chờ; **gửi lại** hoặc **hủy** lời mời.
- **Xóa thành viên** khỏi tổ chức.
- Người không có quyền sẽ thấy thông báo và nút dẫn đến trang nâng cấp tài khoản.

Phía người được mời:
- **Chấp nhận** lời mời: `/organization-invitation/accept?token=...`
- **Từ chối** lời mời: `/organization-invitation/reject?token=...`

### 5.3. Quy tắc hiển thị theo tổ chức

| Chức năng | Cá nhân độc lập | Chủ tổ chức / Trưởng nhóm | Thành viên thường |
|---|---|---|---|
| Menu “Quản lý tổ chức” | Ẩn | Hiện | Ẩn |
| Menu “Thanh toán” | Hiện | Hiện | Ẩn |
| Menu “Nâng cấp tài khoản” | Hiện | Hiện | Ẩn |
| Dùng quota/gói dịch vụ của tổ chức | — | Có | Có |

### 5.4. Quota dùng chung
- `quotaSourceOrganizationId`: tổ chức được dùng để trừ quota (chủ tổ chức = chính mình; thành viên = tổ chức tham gia gần nhất).
- `organizationUsage` cung cấp: số dư LAND, gói đang dùng (tổng/đã dùng/còn lại, ngày bắt đầu/hết hạn), giới hạn gói (`maxFiles`, `maxDays`, `maxMembers`) và số thành viên hiện tại.
- Bộ lọc dữ liệu upload GIS có thể chọn theo từng thành viên, kể cả chủ tổ chức.

### 5.5. Chuyển đổi loại tài khoản
- Chuyển **Cá nhân → Tổ chức** hoặc **Tổ chức → Cá nhân**, trừ phí bằng LAND (mặc định 2 LAND và 5 LAND, lấy từ API `account-type-switch-fees`).
- Gói dịch vụ hiển thị trong Thanh toán thay đổi theo loại tài khoản (`INDIVIDUAL` / `ORGANIZATION`).

---

## 6. Vai trò người đăng tin (Poster Role)

| Mã | Nhãn | Có thể tự chọn |
|---|---|---|
| `khach` | Khách | Không (mặc định) |
| `chu_nha` | Chủ nhà | Có |
| `moi_gioi` | Môi giới | Có |
| `dang_thue` | Đang thuê | Có |

- **Lần đăng tin đầu tiên** (`needsPosterRoleSelection = true`): người dùng bắt buộc chọn Chủ nhà / Môi giới / Đang thuê.
- Sau khi chọn, vai trò bị **khóa** (`lockedPosterRole`) cho các tin tiếp theo.
- **Cơ sở nhiều khu** (multi-zone): chỉ dành cho **Chủ nhà** và **Môi giới**; “Đang thuê” không dùng được.
- Nhãn vai trò hiển thị trên tin và trang công khai của người đăng.
- Tương thích mã cũ: `owner` → `chu_nha`, `broker` → `moi_gioi`.

---

## 7. Ma trận quyền tổng hợp

| Chức năng | Khách | CUSTOMER | Thành viên tổ chức | Trưởng nhóm / Chủ tổ chức | ADMIN / MANAGER |
|---|:-:|:-:|:-:|:-:|:-:|
| Xem tin, bản đồ, tin tức | ✅ | ✅ | ✅ | ✅ | ✅ |
| Đặt lịch xem phòng | ✅ | ✅ | ✅ | ✅ | ✅ |
| Xem SĐT liên hệ | ❌ | ✅ | ✅ | ✅ | ✅ |
| Báo cáo vi phạm | ❌ | ✅ | ✅ | ✅ | ✅ |
| Đăng / quản lý tin của mình | ❌ | ✅ | ✅ | ✅ | — ¹ |
| Quản lý lịch hẹn nhận được | ❌ | ✅ | ✅ | ✅ | — ¹ |
| API key cá nhân | ❌ | ✅ | ✅ | ✅ | — ¹ |
| Thanh toán / ví LAND | ❌ | ✅ | ❌ | ✅ | — ¹ |
| Nâng cấp tài khoản | ❌ | ✅ | ❌ | ✅ | — ¹ |
| Quản lý thành viên tổ chức | ❌ | ❌ | ❌ | ✅ | — ¹ |
| Duyệt / ẩn / xóa tin mọi người | ❌ | ❌ | ❌ | ❌ | ✅ |
| Xử lý báo cáo vi phạm | ❌ | ❌ | ❌ | ❌ | ✅ |
| Quản lý bài viết & danh mục | ❌ | ❌ | ❌ | ❌ | ✅ |
| Quản lý tài khoản, đổi vai trò, chặn | ❌ | ❌ | ❌ | ❌ | ✅ |
| Quản lý danh mục dữ liệu | ❌ | ❌ | ❌ | ❌ | ✅ |
| Cấu hình hệ thống | ❌ | ❌ | ❌ | ❌ | ✅ |

¹ Tài khoản ADMIN/MANAGER bị chuyển hướng khỏi `/dashboard` về `/admin`, nên không dùng các chức năng của khu người dùng.

---

## 8. Ghi chú kỹ thuật

- **Nguồn quyền**: vai trò hệ thống đọc từ payload JWT (middleware) và từ `GET /auth/profile-me` (sidebar, trang). Middleware chỉ giải mã JWT, không kiểm chữ ký — mọi kiểm tra quyền thực sự phải nằm ở backend NestJS.
- **ADMIN và MANAGER** chưa được phân biệt ở frontend.
- **Không nhất quán nhỏ** giữa menu và trang:
  - Trang Thanh toán / Nâng cấp chỉ chặn *tài khoản tổ chức không phải trưởng nhóm*; thành viên thường (tài khoản cá nhân thuộc tổ chức) bị ẩn menu nhưng vẫn vào được nếu gõ trực tiếp URL.
  - Trang Quản lý tổ chức cho phép `canManageOrganization` **hoặc** tài khoản tổ chức, còn menu chỉ hiện khi `canManageOrganization = true`.
- File `app/(dashboard)/middleware.ts` không được Next.js sử dụng (chỉ `middleware.ts` ở gốc dự án có hiệu lực).

### Các file liên quan
- `middleware.ts` — chặn tuyến đường theo đăng nhập và vai trò.
- `app/actions/auth.actions.ts` — đăng nhập, điều hướng theo vai trò.
- `app/actions/profile.actions.ts` — hồ sơ, đổi mật khẩu, chuyển loại tài khoản.
- `app/actions/admin-users.actions.ts` — đổi vai trò, chặn/mở khóa, rotate API key.
- `app/actions/organization.actions.ts` — thành viên & lời mời tổ chức.
- `lib/organization-member-ui.ts` — xác định trưởng nhóm / thành viên.
- `lib/poster-role.ts` — vai trò người đăng tin.
- `components/layout/SidebarClient.tsx`, `components/layout/AdminSidebar.tsx` — menu theo quyền.
