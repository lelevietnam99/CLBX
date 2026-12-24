# Hướng dẫn: quản lý dữ liệu từng CLB an toàn (không sửa trực tiếp Google Sheets)

## Các trang mới

| Trang | Ai dùng | Mục đích |
|---|---|---|
| `clb.html?id=12` | Mọi người | Xem danh sách võ sinh của CLB có STT 12 (không cần mật khẩu, đã ẩn dữ liệu nhạy cảm) |
| `clb-admin.html?id=12` | Quản lý CLB | Đăng nhập bằng mật khẩu riêng của CLB: thêm, sửa, xóa, chấm tiến độ, khôi phục (thùng rác) |
| `quantri-tong.html` | Chủ hệ thống | Cấp / đặt lại mật khẩu từng CLB, tải danh sách mật khẩu, xem nhật ký thay đổi |

`id` chính là **STT của CLB trong tab `DS_CLB_VD`** (cột A).

## Cách hoạt động và vì sao an toàn hơn

- Dữ liệu vẫn nằm trong Google Sheets, nhưng **chỉ một dự án Apps Script riêng (CLB API) được phép ghi**. Bạn gỡ quyền chỉnh sửa của mọi người khác.
- Mỗi CLB có **mật khẩu riêng**; hệ thống chỉ lưu bản mã hóa (băm + muối), không ai xem lại được. Sai 5 lần thì khóa 15 phút. Đăng nhập có hiệu lực 8 giờ và tự hết hiệu lực khi đổi mật khẩu.
- Quản lý CLB này **không thể** sửa hay xóa dữ liệu của CLB khác (kể cả khi cố tình gửi yêu cầu giả).
- Mọi thao tác thêm / sửa / chấm / xóa / khôi phục được ghi vào tab ẩn `NHAT_KY_CLB`. **Xóa nhầm hay xóa cố ý đều khôi phục được** trong "Thùng rác" (hoặc từ tab nhật ký, nơi lưu trọn dữ liệu trước khi xóa).
- Hai người cùng sửa một võ sinh: người đến sau được báo xung đột và không ghi đè.
- Võ sinh được nhận diện bằng **mã định danh** (cột "Mã định danh (không sửa)" tự thêm vào cuối mỗi tab CLB), không dùng số dòng, nên xóa/chèn dòng không làm ghi nhầm người.
- Trang xem công khai **ẩn** các cột `Ghi chú`, `Chiều cao`, `Cân nặng` và chỉ hiện **năm sinh** (không hiện ngày tháng).
- Chống chèn công thức: ô nhập bắt đầu bằng `=`, `+`, `-`, `@` được lưu như văn bản.

## Cài đặt (làm một lần)

1. **Tạo dự án Apps Script mới** tại https://script.new, đặt tên "CLB API", xóa code mẫu và dán toàn bộ file `apps-script/clb-api/Code.gs`.
   Đây là dự án **độc lập**, không đụng tới dự án Apps Script đang chạy Dashboard.
2. **Project Settings (bánh răng) → Script properties → Add**:
   - `SHEET_ID`: mã file Google Sheets (đoạn giữa `/d/` và `/edit` trên thanh địa chỉ).
   - `SUPER_KEY`: mật khẩu quản trị tổng do bạn tự đặt, **từ 12 ký tự**. Chỉ bạn biết.
3. Chọn hàm **`khoiTao`** → **Chạy** → cho phép quyền. Đọc **Nhật ký thực thi**: nó cho biết CLB nào chưa có tab khớp tên (sửa tên tab hoặc tên trong `DS_CLB_VD` cho giống nhau).
4. **Triển khai → Triển khai mới → Ứng dụng web**: *Thực thi với tư cách = Tôi*, *Người có quyền truy cập = Bất kỳ ai*. Copy link `/exec`.
5. Dán link vào **`clb-config.js`** (`window.CLB_API_URL = "..."`), commit lên GitHub.
6. Mở **`quantri-tong.html`**, nhập `SUPER_KEY`, bấm **Cấp mật khẩu cho … CLB chưa có**, tải file CSV và gửi từng CLB link quản lý + mật khẩu của riêng họ.
7. **Khóa Google Sheets**: bấm Chia sẻ, gỡ quyền *Người chỉnh sửa* của mọi người (chỉ để mình bạn). Bước này mới thật sự ngăn việc sửa/xóa trực tiếp.
8. **Vô hiệu hóa API cũ không có mật khẩu** của trang `BAOCAOTIENDO` (link `AKfycbxoWTm…`): vào Apps Script của nó → Triển khai → Quản lý các bản triển khai → Lưu trữ. Nếu không, bất kỳ ai biết link cũ vẫn ghi được.

Sau khi sửa code Apps Script: **Triển khai → Quản lý các bản triển khai → bút chì → Phiên bản mới** (đừng tạo triển khai mới để giữ nguyên link).

## Tải trang nhanh (dùng lại data.json của Dashboard)

Các trang CLB không phải chờ Google Sheets (vài giây) mới có chữ để xem:

1. **Trang xem (`clb.html`)** hiện danh sách ngay từ: *bản lưu trên máy* (lần vào lại) hoặc *`data.json` của repo TONGHOPX* (lần đầu), rồi tự đổi sang **dữ liệu trực tiếp** ngay khi Google Sheets trả lời. Dòng trạng thái ở đầu trang cho biết đang xem nguồn nào. Bản cũ đến muộn không bao giờ ghi đè bản mới.
2. **Trang quản lý (`clb-admin.html`)** luôn dùng dữ liệu trực tiếp (để không thao tác trên dữ liệu cũ), nhưng nhanh hơn trước: form đăng nhập hiện ngay (tên CLB lấy từ `data.json`), và đăng nhập chỉ mất **một** lượt gọi máy chủ thay vì ba.

Để dùng được `data.json`, làm **một lần**:

1. Dán `apps-script/Code.gs` mới của **dự án Dashboard** (repo TONGHOPX) vào Apps Script, Lưu, rồi **Triển khai → bút chì → Phiên bản mới**. Bản này thêm vào `data.json` các trường `clubId` (STT CLB), `pct` (tiến độ), `updated`, `register`.
2. Vào trang `admin.html` của Dashboard bấm **Cập nhật dữ liệu ngay** để sinh lại `data.json`. Từ lúc đó trang CLB mới dùng được `data.json`. Trước đó, trang tự bỏ qua file cũ và chờ dữ liệu trực tiếp (vẫn chạy bình thường, chỉ chưa nhanh).
3. Địa chỉ file nằm trong `clb-config.js` (`CLB_DATA_URL`). Để trống nếu không muốn dùng.

Lưu ý:
- `data.json` chỉ làm mới khi bạn bấm cập nhật ở trang admin của Dashboard (hoặc theo lịch hằng tuần), còn dữ liệu trực tiếp thì mới ngay. Vì vậy ngay sau khi quản lý CLB sửa dữ liệu, người xem lần đầu có thể thấy bản cũ trong giây lát rồi tự chuyển sang bản mới.
- Bản mới **chỉ lưu năm sinh** trong `data.json` (trước đây file công khai này chứa cả ngày tháng sinh đầy đủ của võ sinh).
- Danh sách bài đã/chưa hoàn thành không đưa vào `data.json` (rất dài); chi tiết từng em sẽ hiện "đang tải danh sách bài" cho tới khi dữ liệu trực tiếp về.

## Lưu ý khi dùng

- **Đừng đổi tên dòng tiêu đề** các cột trong tab CLB (`Họ và tên`, `Cấp đai hiện tại`, `Những bài đã hoàn thành`, …): hệ thống nhận cột theo tên tiêu đề. Cột nào có thêm sau này (ví dụ cột thứ R, S, T) sẽ **tự xuất hiện** trong form; cột có dropdown/checkbox trong Sheets cũng hiện đúng kiểu.
- Cột `Cấp đai hiện tại` dùng danh sách 19 cấp trong `chuong-trinh.js`; muốn thêm/sửa bài học thì sửa file này (mọi CLB dùng chung).
- Bảng chấm tiến độ tách danh sách bài dựa trên chương trình học, nên các bài có dấu phẩy trong tên (ví dụ *"Ôn tập: Các bài quyền môn phái, Liên đoàn đã học"*) được nhận đúng. Trang cũ bị lỗi ở các bài này.
- Quên mật khẩu CLB: vào `quantri-tong.html` bấm **Đặt lại** để cấp mật khẩu mới.
- Thùng rác trên trang quản lý hiển thị các lần xóa gần nhất (khoảng 500 thao tác gần nhất của toàn hệ thống). Xóa cũ hơn vẫn nằm trong tab `NHAT_KY_CLB` (chuột phải thanh tab → Hiện sheet).
- Nên đặt tên phiên bản định kỳ (**Tệp → Lịch sử phiên bản → Đặt tên phiên bản hiện tại**) hoặc tạo bản sao file mỗi tuần để có thêm một lớp sao lưu.

## Giới hạn hiện tại

- Mỗi CLB dùng **một mật khẩu chung** (chưa có tài khoản riêng từng người). Ai biết mật khẩu thì quản lý được CLB đó; nhật ký ghi theo CLB, không ghi tên người.
- Người có quyền **chỉnh sửa** file Google Sheets vẫn sửa trực tiếp được (hệ thống cố ý không chặn chủ file). Vì vậy bước 7 ở trên là bắt buộc.
- Trang xem công khai vẫn hiển thị họ tên, pháp danh, cấp đai, tiến độ và ảnh của võ sinh (giống Dashboard hiện tại). Muốn ẩn thêm cột nào, sửa hằng số `PUBLIC_HIDDEN_ROLES` trong `Code.gs`.

## Kho văn bằng thi thăng cấp đai

### Dành cho quản lý CLB

1. Trên Google Drive của CLB, tạo thư mục cho từng đợt thi và tải văn bằng vào đó. CLB tự quản lý dung lượng, tệp và quyền truy cập.
2. Chọn thư mục của cả đợt hoặc một tệp riêng → **Chia sẻ**. Nên giữ chế độ **Bị hạn chế**, thêm tài khoản Google của người cần xem rồi chọn **Sao chép đường liên kết**.
3. Đăng nhập **Quản lý CLB → 🎓 Văn bằng**. Nhập ngày thi, tên đợt thi, tên tệp hoặc thư mục và dán liên kết. Bấm **Lưu liên kết**.
4. Kho nhóm theo ngày và tên đợt. Bấm **+ Thêm vào đợt này** để thêm liên kết khác. Nếu đã lưu cả thư mục, các tệp bổ sung trong thư mục sẽ có sẵn khi mở Drive mà không cần cập nhật kho.
5. Tìm theo ngày (DD/MM/YYYY), tên đợt hoặc tên tài liệu đã nhập. Bấm **Mở Drive** để xem. Nếu Google báo thiếu quyền, kiểm tra tài khoản đang đăng nhập và liên hệ người sở hữu tệp.
6. **Gỡ** chỉ bỏ liên kết trong kho. Tệp, thư mục và quyền chia sẻ trên Drive vẫn giữ nguyên. Để thay liên kết, thêm liên kết mới rồi gỡ liên kết cũ.

### Cập nhật hệ thống

- Cập nhật `apps-script/clb-api/Code.gs` trong dự án Apps Script CLB API. Vào **Triển khai → Quản lý các bản triển khai → Chỉnh sửa → Phiên bản mới → Triển khai** để giữ URL hiện tại. Không cần cấp quyền Drive cho API.
- Đưa `clb-admin.html`, `van-bang.js` và `clb.css` lên GitHub Pages của CLBX cùng nhau.
- Cập nhật `TONGHOPX/apps-script/Code.gs` để bảng tổng hợp bỏ qua tab hệ thống mới khi quét các CLB.
- Lần lưu đầu tạo tab ẩn `VAN_BANG_CLB` trong Google Sheets hiện có. Tab lưu mã CLB, ngày thi, tên đợt, tên tài liệu và liên kết. Không dùng tên này cho tab CLB, không cấp lại mã STT cũ cho CLB khác. Tab ẩn không phải cơ chế bảo mật. Giới hạn người có quyền xem bảng tính gốc.
- Hệ thống kiểm tra dạng liên kết chia sẻ Google Drive, không truy cập nội dung hay xác minh chủ sở hữu. Hãy thử một thư mục mẫu với tài khoản được cấp quyền trước khi nhập hồ sơ thật.

## Đồng bộ trên GitHub Actions

Xem [hướng dẫn không dùng Node.js](DONG_BO_GOOGLE.md) để kiểm tra, triển khai và bật đồng bộ tự động cho cả hai dự án.

## Đồng bộ từ máy cá nhân bằng Google clasp

Công cụ [dong-bo.mjs](tools/dong-bo.mjs) đọc mã trên nhánh main của hai kho công khai. Mỗi lần chạy, công cụ kiểm tra hai dự án rồi chờ bạn xác nhận trước khi lưu và triển khai. Công cụ không chạy nền, không gọi các hàm nghiệp vụ như khoiTao hay rebuildCache.

1. Cài [Node.js LTS](https://nodejs.org/) phiên bản 22 trở lên kèm npm. Bật [Google Apps Script API](https://script.google.com/home/usersettings) cho tài khoản có quyền quản lý cả hai bản triển khai.
2. Tải [tệp đồng bộ](https://github.com/lelevietnam99/CLBX/blob/main/tools/dong-bo.mjs) bằng nút **Download raw file**. Mở Terminal trong thư mục vừa tải. Xem mã trước khi chạy.
3. Chạy `node dong-bo.mjs --check`. Dán lần lượt liên kết trình chỉnh sửa của **DỰ ÁN X** và **API CLB** khi được hỏi. Đăng nhập Google khi clasp mở trình duyệt. Lần này công cụ chỉ kiểm tra, chưa ghi lên Apps Script.
4. Nếu kiểm tra thành công, đóng các cửa sổ đang chỉnh sửa mã. Chạy `node dong-bo.mjs`, kiểm tra danh sách và gõ `CAP NHAT` khi muốn triển khai. Sau đó kiểm tra kho văn bằng bằng một liên kết mẫu. Những lần sau chỉ cần chạy lại lệnh này. Dùng `--login` để xác thực lại.
5. Bản sao trước khi ghi nằm trong thư mục cá nhân `.pqq-dong-bo` với đuôi `.backup.json`. Để quay về phiên bản chạy trước, vào Quản lý các bản triển khai, sửa bản hiện tại, chọn số phiên bản cũ đã hiển thị khi kiểm tra và triển khai. Thao tác này không đổi bản nháp.

**Bảo mật.** Phạm vi OAuth của Google cho phép quản lý mã và bản triển khai của các dự án tài khoản có quyền truy cập. Công cụ nhắm tới hai bản triển khai đang dùng cho trang web. Bảo vệ toàn bộ thư mục `.pqq-dong-bo` vì có thông tin đăng nhập và bản sao mã. Không gửi thư mục này hoặc mã xác thực qua chat. Thu hồi quyền clasp trong tài khoản Google khi ngừng sử dụng. Không chạy nếu bạn không tin cậy mã trên hai nhánh main.

**Khi có lỗi.** Google cập nhật toàn bộ dự án trong một yêu cầu. Công cụ đọc lại các tệp và giữ nội dung tệp khác, kiểm tra bản nháp và dừng nếu phát hiện mã khác bản gốc đã biết. Nếu có khác biệt, hãy đối chiếu thủ công. Hai dự án được triển khai lần lượt, nếu dự án thứ hai lỗi thì dự án thứ nhất có thể đã cập nhật. Không sửa song song khi đang đồng bộ.

## Ảnh liên đoàn của võ sinh

Trong **Quản lý CLB**, chọn **Thêm võ sinh** hoặc **Sửa**. Dán liên kết chia sẻ của một tệp ảnh Google Drive vào ô **LINK ẢNH LIÊN ĐOÀN** cạnh ảnh đại diện. Kiểm tra ảnh xem trước rồi bấm **Lưu**. Xóa link và lưu để bỏ ảnh liên đoàn khỏi hồ sơ. Tệp gốc vẫn ở Drive.

Chỉ dùng ảnh được phép công bố. Trang CLB và bảng tổng hợp hiển thị công khai, đường dẫn ảnh có thể được lưu trong dữ liệu công khai trên GitHub. Với võ sinh nhỏ tuổi, hãy có sự đồng ý của phụ huynh hoặc người giám hộ. Kiểm tra quyền xem tệp bằng cửa sổ ẩn danh. Link thư mục không dùng được.

Khi quản lý mở danh sách, hệ thống tự thêm cột **LINK ẢNH LIÊN ĐOÀN** ở cuối tab nếu thiếu. Không cần sửa cột cấp đai liên đoàn. Trang CLB lấy ảnh khi tải dữ liệu mới. Dashboard tổng nhận ảnh ở lần làm mới dữ liệu tiếp theo hoặc khi quản trị viên bấm **Cập nhật dữ liệu ngay** trên trang admin của TONGHOPX.

## Hồ sơ thành tích và chứng nhận của từng võ sinh

1. Đăng nhập **Quản lý CLB**. Bấm **🏆 Hồ sơ** ngay dưới tên võ sinh và kiểm tra đúng người.
2. Trong **Thành tích**, bấm **+ Thêm thành tích**, nhập tên kỳ thi hoặc giải đấu và chọn huy chương. Có thể thêm ngày thi, nội dung, hạng cân và đường dẫn HTTPS tới video hoặc bài thi. Mỗi nội dung đạt giải là một mục. Hồ sơ tự đếm từng loại huy chương.
3. Trong **Chứng nhận**, bấm **+ Thêm chứng nhận**, đặt tên, dán link chia sẻ tệp hoặc thư mục Google Drive và chọn ngày cấp nếu có. Có thể lưu nhiều mục. Kho **Văn bằng** của cả CLB vẫn được quản lý riêng theo đợt.
4. Mặc định mục mới chỉ dành cho quản lý CLB trên website. Để chia sẻ, đánh dấu **Hiện mục này trên hồ sơ công khai** rồi lưu. Chỉ công khai nội dung đã được đồng ý, đặc biệt với võ sinh nhỏ tuổi. Bất kỳ người xem nào cũng có thể sao chép liên kết công khai. Kiểm tra quyền truy cập trên Drive riêng. Bỏ chọn và lưu để ẩn lại. **Gỡ** xóa mục khỏi hồ sơ, vẫn giữ tệp gốc.
5. Để sửa thông tin, bấm **Chỉnh sửa** dưới tên giải đấu hoặc chứng nhận trong **Quản lý CLB**. Sửa các trường cần thiết rồi bấm **Lưu thay đổi** để cập nhật mục cũ, hoặc **Hủy** để giữ nguyên. Hồ sơ công khai chỉ cho phép xem.
6. Dùng **Mở hồ sơ công khai** để xem thử hoặc **Sao chép link hồ sơ** để chia sẻ. Người xem cũng có thể bấm vào võ sinh trên trang CLB. Dashboard có link hồ sơ sau lần làm mới dữ liệu tổng kế tiếp nếu võ sinh đã có mã định danh. Với dữ liệu cũ, **Tìm tại CLB** lọc theo tên để người xem chọn đúng người.

Thông tin lưu trong tab ẩn **HO_SO_VO_SINH** do API tạo khi lưu lần đầu. Người có quyền truy cập bảng tính gốc vẫn có thể xem nội dung, vì vậy cần giới hạn quyền truy cập bảng tính. Không đổi mã định danh võ sinh hoặc dùng lại mã CLB. Các mục gắn với mã võ sinh trong CLB, không gắn theo tên. Khôi phục võ sinh với mã cũ sẽ nối lại hồ sơ. Bản tổng hợp chỉ lưu mã hồ sơ để mở trang CLB, không sao chép các thành tích và chứng nhận sang data.json.
