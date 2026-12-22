# Đồng bộ hai dự án bằng GitHub Actions

Chỉ cần trình duyệt. GitHub chạy Python, không cần cài Node.js hoặc Python trên máy cá nhân. Tất cả thiết lập GitHub bên dưới nằm trong kho **CLBX**. Không chạy công cụ đăng nhập trên máy dùng chung.

## 1. Xác thực một lần trong Google Cloud Shell

Bạn cần bật Apps Script API cho tài khoản và dự án PQQ-AUTOMATION, tạo OAuth Client loại Desktop application, thêm tài khoản quản lý cả hai bản triển khai vào Test users nếu đang ở Testing. Đổi tên tệp JSON tải từ Google thành `credentials.json`.

1. Mở [Cloud Shell](https://shell.cloud.google.com/) bằng tài khoản của bạn. Vào dấu **⋮** của terminal → **Upload** hoặc **Importer**, tải `credentials.json` vào thư mục chính. Không tải lên kho mã.
2. Xem [mã xác thực](https://github.com/lelevietnam99/CLBX/blob/2a09886f78d43eeff1a53f8fb3308d9c79320a34/tools/setup_google.py). Chạy lần lượt các lệnh sau trong Cloud Shell.

```bash
cd ~
curl -fsSL https://raw.githubusercontent.com/lelevietnam99/CLBX/2a09886f78d43eeff1a53f8fb3308d9c79320a34/tools/setup_google.py -o pqq-setup.py
echo '9f55c3b8cca73a22c9ab01106fad684e3b94b81f921dfce46cb26e308e482b33  pqq-setup.py' | sha256sum -c - && python3 pqq-setup.py
```

3. Khi được hỏi, dán liên kết trang chỉnh sửa **DỰ ÁN X** trước và **API CLB** sau. Nhấn Enter sau mỗi liên kết.
4. Mở tệp PQQ-LOGIN-…txt vừa tải bằng Notepad. Nếu chưa tải được, dùng menu Download của Cloud Shell với tên tệp hiển thị. Nhấn Ctrl+A rồi Ctrl+C, dán vào thanh địa chỉ tab mới và nhấn Enter. Kiểm tra tên miền accounts.google.com, chọn tài khoản thử nghiệm và xem quyền. Chương trình cần quyền quản lý mã và bản triển khai Apps Script, có thể áp dụng cho các dự án khác mà tài khoản truy cập được. Chỉ tiếp tục khi bạn tin tưởng ứng dụng và người có quyền sửa workflow.
5. Sau khi đồng ý, trình duyệt chuyển tới địa chỉ bắt đầu bằng `http://127.0.0.1:`. Nếu báo không kết nối được tại địa chỉ này, đó là điều dự kiến vì chương trình chạy trên Cloud Shell. Sao chép toàn bộ địa chỉ đó (Ctrl+L, Ctrl+C), trở về đúng terminal đang chờ và dán vào lời nhắc ẩn, nhấn Enter. Nếu terminal đã thoát về dấu $ thì không dán, hãy chạy lại. Không gửi URL này cho ai.
6. Cloud Shell tạo và tải xuống tệp `PQQ_GOOGLE-…txt`. Nếu chưa tải được, dùng **⋮ → Download** và nhập tên tệp vừa hiện. Tệp chứa thông tin đăng nhập dạng Base64, không được mã hóa.

## 2. Lưu đúng một bí mật

1. Mở [New repository secret](https://github.com/lelevietnam99/CLBX/settings/secrets/actions/new). Đặt **Name** là `PQQ_GOOGLE`.
2. Dùng Notepad mở tệp TXT vừa tải, sao chép toàn bộ nội dung vào **Secret** và bấm **Add secret**. Không dán vào Variables, Issues, ChatGPT hoặc ghi vào Git. Không chụp màn hình chứa URL xác thực hoặc thông tin bí mật.
3. Xóa bản TXT tạm trên máy và trong Cloud Shell, xóa bản credentials.json đã tải lên Cloud Shell sau khi xong. Giữ bản JSON gốc ở nơi riêng tư. Nếu bị lộ, thu hồi quyền trong tài khoản Google và thay secret.

## 3. Kiểm tra trước khi triển khai

- Mở [Actions → Apps Script](https://github.com/lelevietnam99/CLBX/actions/workflows/apps-script.yml). Chọn **Run workflow → main → check → Run workflow**. Mở lượt chạy, kiểm tra **sync** thành công cho cả hai dự án. Job **test** chỉ dùng dữ liệu giả.
- Nếu có thay đổi riêng trên Google hoặc khác quá một lần cập nhật mã trên GitHub, workflow sẽ dừng. So sánh thủ công thay vì xóa bản nháp. Không chỉnh sửa song song trong lúc đồng bộ.
- Nếu kiểm tra đúng, chạy lại với **deploy**. Công cụ kiểm tra cả hai dự án, cập nhật lần lượt TONGHOPX.gs rồi Mã.gs khi cần và giữ nguyên URL triển khai. Không chạy khoiTao hoặc rebuildCache. Mở trang quản lý CLB và thử lưu một liên kết mẫu.
- Phiên bản Google đã triển khai trước đó là bản khôi phục. Số phiên bản được ghi trong nhật ký. Nếu cần, tắt tự động, vào Quản lý các bản triển khai → Chỉnh sửa → chọn phiên bản cũ. Bản nháp không tự quay lại. Nếu dự án thứ hai lỗi, dự án thứ nhất có thể đã cập nhật.

## 4. Bật tự động sau khi thử thành công

Trong [Settings → Secrets and variables → Actions → Variables](https://github.com/lelevietnam99/CLBX/settings/variables/actions), chọn **New repository variable**, tên `PQQ_AUTO`, giá trị `true`. Đặt lại `false` để tắt. Không lưu mã đăng nhập ở đây.

Workflow kiểm tra ngay khi main của CLBX thay đổi tệp Apps Script, công cụ hoặc kiểm thử liên quan. Nó cũng kiểm tra cả hai kho vào phút 17 và 47 mỗi giờ để phát hiện cập nhật TONGHOPX. GitHub có thể trì hoãn lịch hoặc dừng sau 60 ngày kho công khai không hoạt động. Thay đổi riêng data.json không tạo phiên bản Apps Script.

Chỉ bật khi tin tưởng những người có quyền đẩy mã vào cả hai kho. Bảo vệ nhánh main và kiểm duyệt thay đổi workflow. Với ứng dụng External ở Testing, Google thường giới hạn refresh token còn 7 ngày. Nếu hết hạn, chạy lại bước 1 và cập nhật secret. Trước khi vận hành lâu dài, xem xét yêu cầu xuất bản và xác minh OAuth của Google.
