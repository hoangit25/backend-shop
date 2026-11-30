# HELP CENTER & SUPPORT SYSTEM – COMPLETE IMPLEMENTATION SPECIFICATION

## 1. Mục tiêu dự án

Xây dựng hệ thống **Help Center & Support** hoàn chỉnh cho nền tảng E-commerce, phục vụ hai nhóm người dùng:

- **User:** Người sử dụng website mua sắm, cần tìm kiếm thông tin hỗ trợ, gửi yêu cầu hỗ trợ, theo dõi Ticket và trò chuyện trực tiếp với Admin.
- **Admin:** Người quản trị, chịu trách nhiệm quản lý nội dung Help Center, tiếp nhận và xử lý Ticket, Live Chat, quản lý danh mục, bài viết và FAQ.

Hệ thống Client và Admin phải sử dụng chung Backend, Database và cơ chế xác thực hiện tại.

### Nguyên tắc quan trọng

1. Tận dụng tối đa cấu trúc, component, API, middleware và quy ước code hiện có.
2. Không tự ý tạo thêm hệ thống xác thực mới.
3. Không thay đổi các chức năng E-commerce không liên quan.
4. Không tự ý thay đổi nghiệp vụ hoặc cấu trúc Database hiện tại nếu chưa đánh giá ảnh hưởng.
5. Tận dụng giao diện nếu đã có, responsive trên Desktop, Tablet và Mobile.
7. Phân biệt rõ hai vai trò User và Admin.
8. Không hiển thị thông tin nội bộ của Admin cho User.

---

# 2. CLIENT – USER SUPPORT

## 2.1. Help Center Home

Route: `/help`

### Mục tiêu
Là trang trung tâm hỗ trợ để User gửi yêu cầu hỗ trợ.

## 2.6. Create Support Ticket

Route: `/help/contact`

### Mục tiêu
Cho phép User gửi yêu cầu hỗ trợ đến Admin.

### Form tạo Ticket

Các trường:

- Subject: Tiêu đề yêu cầu.
- Category: Danh mục hỗ trợ.
- Related Order: Đơn hàng liên quan, không bắt buộc.
- Description: Nội dung chi tiết.
- Attachments: Hình ảnh hoặc tệp đính kèm nếu được hỗ trợ.

### Validation
- Subject bắt buộc.
- Category bắt buộc.
- Description bắt buộc.
- Kiểm tra định dạng và dung lượng file.
- Hiển thị lỗi rõ ràng tại từng trường.

### Sau khi gửi thành công
- Hiển thị thông báo thành công.
- Hiển thị mã Ticket.
- Cho phép User chuyển đến Ticket Detail.
- Ticket được lưu vào Database.
- Tạo Conversation tương ứng để User và Admin trao đổi.

## 2.7. My Support

Route: `/account/support`

### Mục tiêu
Cho phép User quản lý các yêu cầu hỗ trợ đã gửi.

### Giao diện
- Tiêu đề My Support.
- Tổng quan số lượng Ticket.
- Danh sách Ticket dạng Table hoặc Card tùy thiết bị.

### Các cột thông tin
- Ticket ID.
- Subject.
- Category.
- Created Date.
- Last Updated.
- Status.
- Priority.

### Bộ lọc
- All.
- Open.
- In Progress.
- Resolved.
- Closed.

### Chức năng
- Tìm kiếm Ticket.
- Lọc theo Status.
- Phân trang.
- Click Ticket để xem chi tiết.
- Chỉ hiển thị Ticket thuộc User đang đăng nhập.

## 2.8. Ticket Detail & Conversation

Route: `/account/support/:id`

### Giao diện
- Ticket ID.
- Subject.
- Category.
- Status.
- Priority.
- Created Date.
- Nội dung yêu cầu ban đầu.
- Danh sách tin nhắn trao đổi.
- Form nhập nội dung phản hồi.
- Khu vực đính kèm file.

### Chức năng
- User có thể gửi tin nhắn cho Admin.
- Hiển thị tin nhắn theo thời gian.
- Phân biệt tin nhắn User và Admin.
- Hiển thị thời gian gửi.
- Hiển thị trạng thái đã đọc nếu được hỗ trợ.
- Cho phép User đóng Ticket khi phù hợp.
- Có thể mở lại Ticket theo quy tắc nghiệp vụ.

### Bảo mật
- User chỉ được xem Ticket thuộc tài khoản của mình.
- Không hiển thị Internal Notes.
- Không cho phép User thay đổi thông tin phân công Admin hoặc Priority nội bộ.

## 2.9. Live Chat Widget

### Mục tiêu
Cung cấp tính năng trò chuyện trực tiếp giữa User và Admin.

### Chức năng
- User có thể bắt đầu cuộc trò chuyện.
- Gửi và nhận tin nhắn realtime.
- Lưu lịch sử hội thoại.
- Khi tải lại trang, hội thoại cũ vẫn được khôi phục.
- Hiển thị thời gian gửi.
- Hiển thị trạng thái kết nối.
- Có trạng thái đang nhập nếu được triển khai.
- Tự động đánh dấu tin nhắn đã đọc theo quy tắc phù hợp.
- Xử lý mất kết nối và tự động kết nối lại.

---

# 3. ADMIN – SUPPORT MANAGEMENT

## 3.1. Support Dashboard

Route: `/admin/support`

### Mục tiêu
Cung cấp cái nhìn tổng quan về hoạt động hỗ trợ.

### KPI Cards
- Total Tickets.
- Open Tickets.
- In Progress Tickets.
- Resolved Tickets.
- Active Live Chats.
- Average Response Time.

### Biểu đồ thống kê

**A. Ticket Statistics**
- Thống kê số lượng Ticket theo thời gian.
- Cho phép lọc theo ngày, tuần, tháng hoặc khoảng thời gian.
- Có thể phân loại theo Status.

**B. Support Activity**
- Thống kê số lượng tin nhắn.
- Thống kê Live Chat.
- Thống kê Ticket mới.

**C. Ticket Status Distribution**
- Biểu đồ thể hiện tỷ lệ Ticket theo từng trạng thái.

### Recent Activities
- Ticket mới.
- Tin nhắn mới.
- Ticket vừa được giải quyết.

### Quick Actions
- Open Chat Inbox.
- Manage Tickets.



## 3.2. Admin Chat Inbox

Route: `/admin/support/chat`

### Mục tiêu
Cho phép Admin quản lý tất cả cuộc trò chuyện Live Chat và các Conversation liên quan đến Ticket.


Chức năng:
- Tìm kiếm theo User Name hoặc nội dung.
- Lọc theo trạng thái.
- Sắp xếp theo thời gian tin nhắn mới nhất.
- Hiển thị Conversation chưa đọc.

**Cột 2 – Chat Window**

Chức năng:
- khi bấm vào đoạn chat chỉ tải tối đa 20 tin nhắn mới nhất của conversation
- Gửi và nhận tin nhắn realtime.
- Tự động cập nhật Conversation List.
- Tự động cuộn xuống tin nhắn mới nhất khi mới vào đoạn chat và khi nhận được tin nhắn trực tiếp.
- Chỉ khi cuộn lên mới tải thêm tin nhắn cũ trước đó.
- Đánh dấu tin nhắn đã đọc.
- Xử lý reconnect.
- Không gửi trùng tin nhắn khi kết nối lại.

**Cột 3 – User Details**

Chức năng:
- Xem thông tin User.
- Xem các Ticket của User.
- Thay đổi trạng thái Conversation.
- Đóng hoặc mở lại Conversation theo quyền.

### Responsive
- Desktop: 3 cột.
- Tablet: Có thể chuyển User Details thành Drawer.
- Mobile: Chuyển thành các màn hình tuần tự:
  1. Conversation List.
  2. Chat Window.
  3. User Details.

## 3.3. Ticket Management

Route: `/admin/support/tickets`

### Giao diện
Hiển thị danh sách tất cả Ticket.

### Các cột
- Ticket ID.
- Subject.
- User.
- Category.
- Assigned Admin.
- Priority.
- Status.
- Created Date.
- Updated Date.

### Bộ lọc
- Status.
- Priority.
- Category.
- Assigned Admin.
- Date Range.

### Chức năng
- Tìm kiếm Ticket.
- Lọc và sắp xếp.
- Phân trang.
- Gán Ticket cho Admin.
- Thay đổi Priority.
- Thay đổi Status.
- Mở Ticket Detail.

## 3.4. Ticket Detail

Route: `/admin/support/tickets/:id`

### Giao diện
Chia thành các khu vực:

**A. Ticket Information**
- Ticket ID.
- Subject.
- User Information.
- Category.
- Priority.
- Status.
- Created Date.
- Updated Date.

**B. Conversation**
- Hiển thị toàn bộ lịch sử trao đổi.
- Tin nhắn User.
- Tin nhắn Admin.
- Thời gian gửi.
- File đính kèm.

**C. Reply**
- Ô nhập phản hồi.
- Nút gửi.
- Hỗ trợ file nếu có.

**D. Internal Notes**
- Admin có thể ghi chú nội bộ.
- Internal Notes không hiển thị cho User.
- Giao diện phải phân biệt rõ Internal Notes và tin nhắn bình thường.

**E. Management Actions**
- Assign Admin.
- Change Priority.
- Change Status.
- Resolve Ticket.
- Close Ticket.
- Reopen Ticket nếu phù hợp.

---

# 4. BACKEND ARCHITECTURE

Trước khi triển khai, Agent phải kiểm tra Backend hiện tại để tận dụng các module, middleware và quy ước có sẵn.

## 4.1. Các Model đề xuất

### HelpCategory
- name
- slug
- description
- icon
- displayOrder
- status

### SupportTicket
- ticketNumber
- user
- subject
- category
- relatedOrder
- description
- priority
- status
- assignedTo
- conversation
- createdAt
- updatedAt
- resolvedAt
- closedAt

### SupportConversation

Sử dụng chung cho Live Chat và Ticket Conversation.

Các trường đề xuất:
- type: LIVE_CHAT | TICKET
- user
- assignedTo
- ticket
- status
- lastMessage
- lastMessageAt
- unreadCount hoặc cấu trúc unread phù hợp
- createdAt
- updatedAt

### ConversationMessage

Các trường đề xuất:
- conversation
- sender
- senderRole: USER | ADMIN
- message
- attachments
- messageType
- isRead
- readAt
- createdAt

### Lưu ý về kiến trúc

- Ticket và Live Chat nên dùng chung Conversation và ConversationMessage.
- SupportTicket lưu thông tin nghiệp vụ của Ticket.
- SupportConversation lưu thông tin hội thoại.
- ConversationMessage lưu tin nhắn.
- Không tạo thêm TicketMessage riêng nếu không có lý do kiến trúc rõ ràng.
- Internal Notes phải được phân biệt và bảo vệ riêng.
- Không cho phép User đọc Internal Notes.

## 4.2. API Design

Agent cần kiểm tra quy ước API hiện tại trước khi triển khai.

Các nhóm API cần có:

**User Support**
- POST `/support/tickets`
- GET `/support/tickets/me`
- GET `/support/tickets/:id`
- POST `/support/tickets/:id/messages`
- PATCH `/support/tickets/:id/close`
- PATCH `/support/tickets/:id/reopen`

**Live Chat**
- POST `/support/conversations`
- GET `/support/conversations/me`
- GET `/support/conversations/:id/messages`
- POST `/support/conversations/:id/messages`

**Admin Support**
- GET `/admin/support/conversations`
- GET `/admin/support/conversations/:id`
- PATCH `/admin/support/conversations/:id/status`
- GET `/admin/support/tickets`
- GET `/admin/support/tickets/:id`
- PATCH `/admin/support/tickets/:id`
- POST `/admin/support/tickets/:id/reply`

Tên endpoint có thể điều chỉnh theo quy ước hiện tại của dự án, nhưng phải bảo đảm đầy đủ chức năng và phân quyền.

## 4.3. Authentication & Authorization

Tận dụng hệ thống xác thực hiện tại.

### User
- Được xem Help Center công khai.
- Được tạo Ticket khi đăng nhập.
- Chỉ xem được Ticket của chính mình.
- Chỉ tham gia Conversation của chính mình.
- Không được truy cập API Admin.
- Không được đọc Internal Notes.

### Admin
- Có quyền quản lý Help Center.
- Có quyền xem và xử lý Ticket.
- Có quyền truy cập Admin Chat Inbox.
- Có quyền gửi phản hồi.
- Có quyền ghi Internal Notes.
- Có quyền phân công và thay đổi trạng thái theo phân quyền.

Backend phải kiểm tra quyền truy cập tại mỗi API, không chỉ ẩn giao diện ở Frontend.

## 4.4. Realtime – Socket.IO

Nếu triển khai Live Chat realtime, cần:

- Xác thực Socket bằng JWT hiện tại.
- Kiểm tra quyền tham gia Conversation.
- User chỉ tham gia Conversation thuộc mình.
- Admin chỉ truy cập Conversation theo quyền.
- Lưu Message vào Database trước khi phát sự kiện realtime.
- Phát sự kiện đến đúng Conversation.
- Xử lý reconnect.
- Tránh gửi trùng Message.
- Có cơ chế phân trang lịch sử tin nhắn.
- Có trạng thái đọc tin nhắn.
- Có typing indicator nếu triển khai.

**Lưu ý triển khai:**. Hãy triển khai như trên môi trường production , không mặc định rằng Socket.IO persistent connection có thể hoạt động ổn định. Cần đánh giá phương án chuyển phần realtime sang môi trường Node.js persistent hosting hoặc sử dụng dịch vụ realtime phù hợp.

## 4.5. File Upload

Tận dụng Cloudinary hiện tại nếu dự án đã tích hợp.

- Kiểm tra định dạng file.
- Giới hạn dung lượng.
- Kiểm tra quyền upload.
- Không cho phép upload file nguy hiểm.
- Lưu URL và metadata cần thiết.
- Không lưu file binary trực tiếp trong MongoDB nếu không có lý do phù hợp.

---

# 5. UI/UX SYSTEM

Toàn bộ giao diện phải thống nhất với Design System hiện có của E-commerce.

## 5.1. Visual Style
- Modern.
- Clean.
- Professional.
- Minimal.
- Dễ đọc.
- Không sử dụng quá nhiều màu sắc.
- Có khoảng trắng hợp lý.
- Phân cấp thông tin rõ ràng.

## 5.2. Components
Tái sử dụng component hiện tại nếu phù hợp:

- Button.
- Input.
- Textarea.
- Select.
- Dropdown.
- Card.
- Modal.
- Drawer.
- Badge.
- Avatar.
- Table.
- Pagination.
- Tabs.
- Accordion.
- Tooltip.
- Toast.
- Loading Skeleton.
- Empty State.
- Confirmation Dialog.

## 5.3. Status Colors

Sử dụng màu nhất quán để phân biệt trạng thái:

- Open.
- In Progress.
- Waiting for User.
- Resolved.
- Closed.

Priority:
- Low.
- Medium.
- High.
- Urgent.

Màu sắc phải phù hợp với Design System hiện tại, tránh sử dụng quá nhiều màu nổi bật cùng lúc.

## 5.4. Responsive Requirements

### Desktop
- Tận dụng không gian màn hình.
- Admin Table và Chat Inbox có bố cục rõ ràng.
- Sidebar không chiếm quá nhiều diện tích.

### Tablet
- Tối ưu chiều rộng.
- Có thể sử dụng Drawer cho thông tin phụ.
- Không để nội dung bị tràn.

### Mobile
- Các Table chuyển thành Card hoặc danh sách phù hợp.
- Form sử dụng một cột.
- Button dễ thao tác.
- Chat Widget chuyển sang giao diện toàn màn hình.
- Không có horizontal overflow.
- Không che khuất nội dung quan trọng.

## 5.5. UI States

Tất cả các trang phải có đầy đủ:

- Loading State.
- Skeleton State nếu phù hợp.
- Empty State.
- Error State.
- Success State.
- Disabled State.
- Validation State.
- Permission Denied State.

Không để trang trống hoặc chỉ hiển thị lỗi kỹ thuật khi API thất bại.

---

# 6. DATA FLOW & BUSINESS RULES

## 6.1. Ticket Flow

1. User tạo Ticket.
2. Backend tạo SupportTicket.
3. Backend tạo SupportConversation loại TICKET.
4. Ticket liên kết với Conversation.
5. Admin nhận được Ticket mới.
6. Admin phản hồi trong Conversation.
7. User nhận được phản hồi.
8. Admin hoặc User thực hiện các thao tác trạng thái theo quyền.
9. Khi xử lý xong, Ticket chuyển Resolved hoặc Closed theo quy tắc nghiệp vụ.

## 6.2. Live Chat Flow

1. User mở Live Chat.
2. Backend kiểm tra hoặc tạo Conversation.
3. User gửi Message.
4. Backend lưu Message.
5. Socket phát sự kiện đến Admin Inbox.
6. Admin phản hồi.
7. Backend lưu Message.
8. Socket phát sự kiện đến User.
9. Khi User tải lại trang, hệ thống khôi phục Conversation và lịch sử tin nhắn.

## 6.3. Notification

Tận dụng Notification System hiện tại nếu có.

Có thể thông báo khi:
- User tạo Ticket mới.
- User gửi tin nhắn mới.
- Admin phản hồi Ticket.
- Admin nhận Live Chat mới.
- Ticket thay đổi trạng thái.
- Ticket được phân công cho Admin.

Không tạo thêm Notification System riêng nếu hệ thống hiện tại đã đáp ứng.

---

# 7. SECURITY & VALIDATION

- Kiểm tra Authentication và Authorization ở Backend.
- Không tin tưởng userId gửi từ Frontend.
- Lấy User hiện tại từ thông tin xác thực.
- Kiểm tra quyền sở hữu Ticket và Conversation.
- Chặn truy cập Internal Notes từ User.
- Validate tất cả dữ liệu đầu vào.
- Giới hạn kích thước Message.
- Kiểm tra file upload.
- Chống gửi Message trùng khi retry.
- Không để User giả mạo senderRole.
- Không để User truy cập dữ liệu của User khác.
- Xử lý lỗi tập trung theo quy ước dự án.

---

# 8. IMPLEMENTATION WORKFLOW FOR AI AGENT

## Phase 1 – Analyze Existing Project

Trước khi sửa code, hãy kiểm tra:

**Frontend**
- Cấu trúc thư mục.
- Router.
- Auth state.
- Axios instance.
- Query management.
- Layout Client.
- Layout Admin.
- Component UI dùng chung.
- Notification.
- Cloudinary upload.
- Styling convention.

**Backend**
- Cấu trúc module.
- Auth middleware.
- Role middleware.
- User Model.
- Admin Model hoặc cơ chế phân quyền hiện tại.
- Order Model.
- Notification Model.
- Upload module.
- Error handling.
- API response convention.
- Socket.IO nếu có.
- Hosting và deployment.

Sau đó báo cáo:
1. Cấu trúc hiện tại.
2. Những module có thể tái sử dụng.
3. Những phần cần tạo mới.
4. Những phần cần điều chỉnh.
5. Rủi ro ảnh hưởng đến chức năng hiện tại.
6. Kế hoạch triển khai theo từng Phase.

Không sửa code trong giai đoạn phân tích.

## Phase 2 – Backend Core

Triển khai lần lượt:
- HelpCategory.
- HelpArticle.
- HelpFAQ.
- SupportTicket.
- SupportConversation.
- ConversationMessage.
- API.
- Validation.
- Authorization.
- Notification integration.

Kiểm tra API bằng test phù hợp trước khi chuyển sang Frontend.

## Phase 3 – Client Help Center

Triển khai:
1. Help Center Home.
2. Search Results.
3. Category Detail.
4. Article Detail.
5. FAQ.
6. Create Ticket.
7. My Support.
8. Ticket Detail.

## Phase 4 – Admin Support

Triển khai:
1. Support Dashboard.
2. Ticket Management.
3. Ticket Detail.
4. Category Management.
5. Article Management.
6. FAQ Management.

## Phase 5 – Live Chat

Triển khai:
1. Socket authentication.
2. Conversation API.
3. Message API.
4. Admin Chat Inbox.
5. Client Live Chat Widget.
6. Realtime events.
7. Reconnect.
8. Read status.
9. Unread count.
10. File attachments nếu cần.

## Phase 6 – Testing & Optimization

Kiểm tra:

**User**
- Xem Help Center.
- Tìm kiếm bài viết.
- Xem FAQ.
- Tạo Ticket.
- Xem Ticket của mình.
- Gửi tin nhắn.
- Không thể truy cập Ticket của User khác.
- Không thể xem Internal Notes.

**Admin**
- Xem Dashboard.
- Quản lý Ticket.
- Phản hồi Ticket.
- Ghi Internal Notes.
- Phân công Admin.
- Thay đổi trạng thái.
- Quản lý Category.
- Quản lý Article.
- Quản lý FAQ.
- Nhận và trả lời Live Chat.

**Realtime**
- Hai chiều User/Admin.
- Không mất lịch sử khi F5.
- Không gửi trùng Message.
- Xử lý mất kết nối.
- Cập nhật Unread Count.
- Kiểm tra quyền truy cập Conversation.

**UI**
- Desktop.
- Tablet.
- Mobile.
- Loading.
- Empty.
- Error.
- Validation.
- Responsive.

---

# 9. STRICT RULES

1. Không thay đổi các module E-commerce không liên quan.
2. Không tự ý thay đổi Authentication hiện tại.
3. Không tạo thêm User Role mới nếu không cần thiết.
4. Không tạo hai hệ thống Message độc lập cho Ticket và Live Chat khi có thể dùng chung Conversation.
7. Ưu tiên các tên định danh:
   - UserProfile.
   - UserDetails.
   - userId.
   - UserMessage.
   - User Support.
   - User Information.
8. Phân biệt User và Admin rõ ràng.
9. Không tự ý đổi tên các collection hoặc field đang được sử dụng trong Database.
11. Không tạo dữ liệu giả để thay thế API thật khi triển khai chức năng thực tế.
12. Không tự ý xóa hoặc viết lại component đang hoạt động tốt.
13. Không thay đổi UI của các trang ngoài phạm vi Help Center & Support.
14. Phải kiểm tra build và các chức năng liên quan sau mỗi giai đoạn.

---

# 10. EXPECTED RESULT

Sau khi hoàn thành, hệ thống phải có:

**Client**
- Create Ticket.
- My Support.
- Ticket Conversation.
- Live Chat Widget.

**Admin**
- Support Dashboard.
- Admin Chat Inbox.
- Ticket Management.
- Ticket Detail.

**Backend**
- Dùng chung hệ thống User/Admin hiện tại.
- Dùng chung Database.
- Có phân quyền rõ ràng.
- Có lưu lịch sử hội thoại.
- Có realtime nếu hạ tầng hỗ trợ.
- Có validation và bảo mật.
- Tích hợp Notification và Cloudinary hiện tại nếu phù hợp.

**Yêu cầu cuối cùng:** Hãy triển khai theo từng Phase, không thực hiện toàn bộ cùng lúc. Sau mỗi Phase, báo cáo các file đã tạo/chỉnh sửa, chức năng đã hoàn thành, kết quả kiểm tra và các vấn đề còn tồn tại. Chờ xác nhận trước khi chuyển sang Phase tiếp theo.