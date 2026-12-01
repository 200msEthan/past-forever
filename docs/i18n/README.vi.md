# Past Forever (Tiếng Việt)

[English](../../README.md) · **Tiếng Việt** · [Español](README.es.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português (Brasil)](README.pt-BR.md) · [한국어](README.ko.md)

> Bản dịch ngắn này được làm với sự trợ giúp của AI. Nếu bạn thấy chỗ nào dịch chưa đúng, hãy mở issue hoặc pull request. Bản tiếng Anh là bản đầy đủ và mới nhất.

**Viết một vòng lặp không bao giờ kết thúc. Vẫn lấy được đáp án của nó, chính xác.** Vòng lặp này không bao giờ dừng, và chương trình vẫn chạy tiếp sau nó:

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5, 25, 625, 390625… bình phương mãi mãi, và các chữ số bên phải đứng yên lại. **Kiểm tra bằng máy tính bất kỳ:**
`90625 × 90625 = 8212890625`, lại kết thúc bằng `90625`. Giữ thêm bao nhiêu chữ số cũng vậy: nó là bình phương của chính nó.
Những số có chữ số kéo dài mãi về bên trái là toán học cũ, số 10-adic (Hensel, 1897). Past Forever cho bạn viết vòng lặp với chúng.

## Thử trong 10 giây

Node 18 trở lên, không cần thư viện nào:

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

Hoặc mở [playground](https://connabyss.github.io/past-forever/) trong trình duyệt.

## Ba câu trả lời trung thực

Mọi giá trị đi ra từ một vòng lặp vô tận là một trong ba thứ: **một con số, có chứng minh**; **`never settles` (không bao giờ
ổn định), có chứng minh**; hoặc **`can't see the end` (không thấy được điểm cuối)**. Nó không giải được mọi chương trình vô tận
bạn có thể viết, và nó nói thẳng khi không giải được.

`proved` nghĩa là được chứng minh bằng các quy tắc viết tay của chính bộ máy, liệt kê trong [HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md).
Chưa có nhà toán học nào duyệt và chưa có trợ lý chứng minh nào kiểm tra chúng.

## Nó đến từ đâu

connabyss nhờ Claude (một AI) tạo một ngôn ngữ mới lạ lùng mọc ra từ việc chơi với các con số. Một ý tưởng từ trò chơi đó là
một vòng lặp kết thúc sau vô tận, và connabyss đã chọn nó. Ngôn ngữ được làm trong một ngày bằng Claude Code.

## Tìm hiểu thêm

[Một chuyến tham quan ngôn ngữ](../../GUIDE.md), [những vòng lặp nói dối](../../liars/README.md), và mọi thứ khác ở
[README tiếng Anh](../../README.md).
