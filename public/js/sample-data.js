/**
 * sample-data.js
 * Tạo bộ đề mã hóa mẫu môn Toán THPT 2025 để người dùng kiểm thử ngay lập tức
 * Tổng cộng: 40 câu Phần I, 14 câu Phần II, 20 câu Phần III
 * -> Với cấu trúc Toán (12-4-6): Bốc được tối đa 3 đề không trùng (cần 36-12-18).
 * -> Nếu chọn bốc 4 đề (cần 48-16-24): Hệ thống sẽ báo ngân hàng không đủ ở cả 3 phần!
 */

const SampleData = (() => {
  function buildSampleTextFile1() {
    return `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.

Câu 1. [2D1N1-1] [NB] Cho hàm số $y = x^3 - 3x + 2$. Điểm cực đại của hàm số là
*A. $x = -1$.
B. $x = 1$.
C. $x = 0$.
D. $x = 2$.

Câu 2. [2D1N1-2] [NB] Tiệm cận đứng của đồ thị hàm số $y = \\frac{2x - 1}{x + 3}$ là đường thẳng có phương trình
A. $x = 2$.
*B. $x = -3$.
C. $x = 3$.
D. $y = 2$.

Câu 3. [2D1H2-1] [TH] Giá trị lớn nhất của hàm số $y = x^4 - 2x^2 + 3$ trên đoạn $[0; 2]$ bằng
A. $2$.
B. $3$.
*C. $11$.
D. $7$.

Câu 4. [2D2N1-1] [NB] Tập xác định của hàm số $y = \\log_2(x - 1)$ là
A. $(0; +\\infty)$.
B. $[1; +\\infty)$.
*C. $(1; +\\infty)$.
D. $\\mathbb{R} \\setminus \\{1\\}$.

Câu 5. [2D2N2-1] [NB] Nghiệm của phương trình $3^{x-1} = 27$ là
A. $x = 2$.
B. $x = 3$.
*C. $x = 4$.
D. $x = 5$.

Câu 6. [2D3N1-1] [NB] Họ tất cả các nguyên hàm của hàm số $f(x) = 3x^2 + 2x$ là
*A. $x^3 + x^2 + C$.
B. $6x + 2 + C$.
C. $x^3 + 2x^2 + C$.
D. $3x^3 + x^2 + C$.

Câu 7. [2D3H2-1] [TH] Tính tích phân $I = \\int_0^1 (2x + 1)\\,dx$.
A. $I = 1$.
*B. $I = 2$.
C. $I = 3$.
D. $I = 4$.

Câu 8. [2H3N1-1] [NB] Trong không gian $Oxyz$, cho vectơ $\\vec{a} = (1; -2; 3)$. Độ dài của vectơ $\\vec{a}$ bằng
A. $\\sqrt{6}$.
B. $6$.
*C. $\\sqrt{14}$.
D. $14$.

Câu 9. [2H3N2-1] [NB] Trong không gian $Oxyz$, mặt phẳng $(P): 2x - y + 3z - 5 = 0$ có một vectơ pháp tuyến là
*A. $\\vec{n} = (2; -1; 3)$.
B. $\\vec{n} = (2; 1; 3)$.
C. $\\vec{n} = (2; -1; -5)$.
D. $\\vec{n} = (-1; 3; -5)$.

Câu 10. [2H3H3-1] [TH] Trong không gian $Oxyz$, phương trình mặt cầu tâm $I(1; -2; 0)$ bán kính $R = 3$ là
A. $(x+1)^2 + (y-2)^2 + z^2 = 9$.
*B. $(x-1)^2 + (y+2)^2 + z^2 = 9$.
C. $(x-1)^2 + (y+2)^2 + z^2 = 3$.
D. $(x+1)^2 + (y-2)^2 + z^2 = 3$.

Câu 11. [2X1N1-1] [NB] Gieo một con xúc xắc cân đối và đồng chất một lần. Xác suất để mặt xuất hiện có số chấm chia hết cho 3 là
A. $\\frac{1}{6}$.
*B. $\\frac{1}{3}$.
C. $\\frac{1}{2}$.
D. $\\frac{2}{3}$.

Câu 12. [2X2H1-1] [TH] Cho mẫu số liệu ghép nhóm có tứ phân vị $Q_1 = 12,5$ và $Q_3 = 20,5$. Khoảng tứ phân vị của mẫu số liệu là
A. $6$.
B. $7$.
*C. $8$.
D. $9$.

Câu 13. [2D1N1-3] [NB] Hàm số $y = -x^3 + 3x^2 - 1$ đồng biến trên khoảng nào dưới đây?
*A. $(0; 2)$.
B. $(-\\infty; 0)$.
C. $(2; +\\infty)$.
D. $(-2; 0)$.

Câu 14. [2D1H1-2] [TH] Đường tiệm cận ngang của đồ thị hàm số $y = \\frac{3x + 2}{x - 1}$ là
A. $y = 1$.
B. $y = -2$.
*C. $y = 3$.
D. $x = 3$.

Câu 15. [2D2H1-2] [TH] Với $a > 0$, giá trị của $\\log_2(8a^2)$ bằng
A. $3 + \\log_2 a$.
*B. $3 + 2\\log_2 a$.
C. $8 + 2\\log_2 a$.
D. $6\\log_2 a$.

Câu 16. [2D2H2-2] [TH] Tập nghiệm của bất phương trình $\\log_{\\frac{1}{2}}(x - 2) > -1$ là
A. $(2; +\\infty)$.
*B. $(2; 4)$.
C. $(4; +\\infty)$.
D. $(-\\infty; 4)$.

Câu 17. [2D3N1-2] [NB] Nguyên hàm của hàm số $f(x) = \\cos 2x$ là
A. $\\sin 2x + C$.
B. $-\\frac{1}{2}\\sin 2x + C$.
*C. $\\frac{1}{2}\\sin 2x + C$.
D. $2\\sin 2x + C$.

Câu 18. [2D3H2-2] [TH] Nếu $\\int_1^3 f(x)\\,dx = 5$ và $\\int_1^3 g(x)\\,dx = -2$ thì $\\int_1^3 [f(x) - 2g(x)]\\,dx$ bằng
A. $1$.
B. $3$.
C. $7$.
*D. $9$.

Câu 19. [2H3N1-2] [NB] Trong không gian $Oxyz$, cho $A(1; 2; -1)$ và $B(3; 0; 5)$. Tọa độ trung điểm $M$ của đoạn thẳng $AB$ là
*A. $M(2; 1; 2)$.
B. $M(2; -1; 3)$.
C. $M(4; 2; 4)$.
D. $M(1; -1; 3)$.

Câu 20. [2H3H2-2] [TH] Khoảng cách từ điểm $M(1; 2; -1)$ đến mặt phẳng $(P): 2x - 2y + z + 3 = 0$ bằng
A. $1$.
*B. $\\frac{2}{3}$.
C. $\\frac{4}{3}$.
D. $2$.

PHẦN II. Câu trắc nghiệm đúng sai.

Câu 1. [2D1H3-1] [TH] Cho hàm số $y = f(x) = \\frac{x^2 - 2x + 2}{x - 1}$ có đồ thị $(C)$.
*a) Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{1\\}$.
*b) Đồ thị $(C)$ có tiệm cận đứng là đường thẳng $x = 1$.
c) Hàm số đồng biến trên khoảng $(0; 2)$.
*d) Đường tiệm cận xiên của đồ thị $(C)$ là $y = x - 1$.

Câu 2. [2D3H3-1] [TH] Một chất điểm chuyển động thẳng với vận tốc $v(t) = 6t - t^2$ (m/s) trong khoảng thời gian $t \\in [0; 6]$ giây.
*a) Vận tốc ban đầu của chất điểm tại $t = 0$ bằng $0$ m/s.
*b) Vận tốc lớn nhất của chất điểm đạt được tại $t = 3$ giây.
c) Gia tốc của chất điểm tại $t = 2$ giây là $a(2) = 4\\text{ m/s}^2$.
*d) Quãng đường chất điểm đi được trong 6 giây đầu tiên là $36$ m.

Câu 3. [2H3H3-2] [TH] Trong không gian $Oxyz$, cho điểm $A(1; 0; 2)$, $B(3; 2; 0)$ và mặt phẳng $(P): x + y - z + 1 = 0$.
*a) Vectơ $\\overrightarrow{AB} = (2; 2; -2)$.
b) Điểm $A$ thuộc mặt phẳng $(P)$.
*c) Đường thẳng $AB$ vuông góc với mặt phẳng $(P)$.
d) Mặt cầu đường kính $AB$ có bán kính bằng $2\\sqrt{3}$.

Câu 4. [2X1V2-1] [VD] Một hộp có 6 bi đỏ và 4 bi xanh. Lấy ngẫu nhiên lần lượt không hoàn lại 2 viên bi.
*a) Xác suất viên bi thứ nhất là bi đỏ bằng $0,6$.
*b) Biết viên bi thứ nhất là bi đỏ, xác suất viên bi thứ hai là bi xanh bằng $\\frac{4}{9}$.
c) Xác suất cả hai viên bi đều màu xanh bằng $\\frac{1}{5}$.
*d) Xác suất lấy được 2 viên bi khác màu bằng $\\frac{8}{15}$.

Câu 5. [2D1V2-1] [VD] Cho hàm số $y = x^3 - 3mx^2 + 3(m^2 - 1)x$ với $m$ là tham số thực.
*a) Đạo hàm của hàm số là $y' = 3x^2 - 6mx + 3(m^2 - 1)$.
*b) Hàm số luôn có hai điểm cực trị với mọi giá trị của $m$.
c) Điểm cực đại của hàm số luôn là $x = m + 1$.
*d) Khoảng cách giữa hai hoành độ cực trị luôn bằng $2$ với mọi $m$.

Câu 6. [2D2H3-1] [TH] Xét phương trình $4^x - 5 \\cdot 2^x + 4 = 0$.
*a) Đặt $t = 2^x$ ($t > 0$), phương trình trở thành $t^2 - 5t + 4 = 0$.
*b) Phương trình có đúng hai nghiệm phân biệt.
c) Tổng hai nghiệm của phương trình bằng $5$.
*d) Nghiệm lớn nhất của phương trình là $x = 2$.

Câu 7. [2H3V2-1] [VD] Trong không gian $Oxyz$, cho đường thẳng $d: \\frac{x-1}{2} = \\frac{y+1}{-1} = \\frac{z}{2}$ và điểm $M(1; 1; 2)$.
*a) Một vectơ chỉ phương của $d$ là $\\vec{u} = (2; -1; 2)$.
b) Điểm $M$ nằm trên đường thẳng $d$.
*c) Độ dài vectơ $\\vec{u}$ bằng $3$.
*d) Mặt phẳng đi qua $M$ và vuông góc với $d$ có phương trình $2x - y + 2z - 5 = 0$.

PHẦN III. Câu trắc nghiệm trả lời ngắn.

Câu 1. [2D1V1-1] [VD] Tìm giá trị cực tiểu của hàm số $y = x^3 - 3x^2 + 5$.
Đáp án: 1

Câu 2. [2D2V2-1] [VD] Tổng tất cả các nghiệm của phương trình $2^{x^2 - 3x} = 4$ bằng bao nhiêu?
Đáp án: 3

Câu 3. [2D3V3-1] [VD] Tính diện tích hình phẳng giới hạn bởi đồ thị hàm số $y = x^2 - 4x + 3$ và trục hoành (làm tròn đến hàng phần trăm).
Đáp án: 1,33

Câu 4. [2H3V1-1] [VD] Trong không gian $Oxyz$, cho $A(1; 2; 3)$ và $B(4; 6; 3)$. Tính độ dài đoạn thẳng $AB$.
Đáp án: 5

Câu 5. [2X1V3-1] [VD] Có bao nhiêu số tự nhiên gồm 3 chữ số khác nhau được lập từ tập $\\{1, 2, 3, 4, 5\\}$?
Đáp án: 60

Câu 6. [2D1V3-2] [VD] Một công ty sản xuất $x$ sản phẩm mỗi ngày với hàm lợi nhuận $P(x) = -x^2 + 80x - 500$ (nghìn đồng). Cần sản xuất bao nhiêu sản phẩm mỗi ngày để lợi nhuận lớn nhất?
Đáp án: 40

Câu 7. [2D3V2-1] [VD] Biết $\\int_0^2 (3x^2 + 2x)\\,dx = a$. Tìm giá trị của $a$.
Đáp án: 12

Câu 8. [2H3V3-1] [VD] Trong không gian $Oxyz$, mặt cầu $(S): x^2 + y^2 + z^2 - 2x + 4y - 6z - 2 = 0$ có bán kính bằng bao nhiêu?
Đáp án: 4

Câu 9. [2X2V1-1] [VD] Một hộp có 5 bi trắng và 3 bi đen. Lấy ngẫu nhiên 2 bi. Tính xác suất để lấy được 2 bi trắng (làm tròn đến hàng phần trăm).
Đáp án: 0,36

Câu 10. [2D1V2-2] [VD] Tìm số đường tiệm cận đứng của đồ thị hàm số $y = \\frac{x + 1}{x^2 - 4}$.
Đáp án: 2
`;
  }

  function buildSampleTextFile2() {
    return `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.

Câu 1. [2D1N1-4] [NB] Cho hàm số $y = x^4 - 2x^2 + 1$. Số điểm cực trị của hàm số là
A. $1$.
B. $2$.
*C. $3$.
D. $0$.

Câu 2. [2D1N2-2] [NB] Giá trị nhỏ nhất của hàm số $y = x^2 - 4x + 5$ trên $\\mathbb{R}$ bằng
*A. $1$.
B. $2$.
C. $5$.
D. $0$.

Câu 3. [2D1H1-3] [TH] Đồ thị hàm số $y = \\frac{x - 2}{x + 1}$ cắt trục tung tại điểm có tung độ bằng
A. $2$.
*B. $-2$.
C. $1$.
D. $-1$.

Câu 4. [2D2N1-2] [NB] Đạo hàm của hàm số $y = e^{2x}$ là
A. $e^{2x}$.
*B. $2e^{2x}$.
C. $\\frac{1}{2}e^{2x}$.
D. $2xe^{2x-1}$.

Câu 5. [2D2N2-2] [NB] Nghiệm của phương trình $\\log_3(2x - 1) = 2$ là
A. $x = 3$.
B. $x = 4$.
*C. $x = 5$.
D. $x = 6$.

Câu 6. [2D3N1-3] [NB] Họ nguyên hàm của hàm số $f(x) = \\frac{1}{x}$ trên khoảng $(0; +\\infty)$ là
*A. $\\ln x + C$.
B. $-\\frac{1}{x^2} + C$.
C. $\\ln(2x) + C$.
D. $e^x + C$.

Câu 7. [2D3H2-3] [TH] Giá trị của tích phân $\\int_0^{\\frac{\\pi}{2}} \\sin x\\,dx$ bằng
A. $0$.
*B. $1$.
C. $-1$.
D. $2$.

Câu 8. [2H3N1-3] [NB] Trong không gian $Oxyz$, tích vô hướng của $\\vec{u} = (1; 2; 3)$ và $\\vec{v} = (2; -1; 1)$ bằng
A. $2$.
*B. $3$.
C. $4$.
D. $5$.

Câu 9. [2H3N2-3] [NB] Trong không gian $Oxyz$, điểm nào sau đây thuộc mặt phẳng $(P): x - 2y + z - 3 = 0$?
*A. $A(3; 0; 0)$.
B. $B(1; 1; 1)$.
C. $C(0; 1; 0)$.
D. $D(2; 1; 0)$.

Câu 10. [2H3H1-2] [TH] Trong không gian $Oxyz$, cho $\\vec{a} = (1; 0; -2)$ và $\\vec{b} = (2; 1; 1)$. Tọa độ của $2\\vec{a} + \\vec{b}$ là
A. $(3; 1; -1)$.
*B. $(4; 1; -3)$.
C. $(4; 1; -1)$.
D. $(3; 2; -3)$.

Câu 11. [2X1N2-1] [NB] Số cách chọn 3 học sinh từ một nhóm gồm 7 học sinh là
A. $21$.
*B. $35$.
C. $210$.
D. $7^3$.

Câu 12. [2X2N1-1] [NB] Phương sai của một mẫu số liệu bằng $16$. Độ lệch chuẩn của mẫu số liệu đó bằng
A. $2$.
*B. $4$.
C. $8$.
D. $256$.

Câu 13. [2D1H2-3] [TH] Cho hàm số $y = \\frac{x + 1}{x - 2}$. Khẳng định nào sau đây đúng?
*A. Hàm số nghịch biến trên từng khoảng xác định.
B. Hàm số đồng biến trên từng khoảng xác định.
C. Hàm số có một điểm cực đại.
D. Hàm số có hai điểm cực trị.

Câu 14. [2D2H1-3] [TH] Tập nghiệm của bất phương trình $2^x > 8$ là
A. $(2; +\\infty)$.
*B. $(3; +\\infty)$.
C. $(-\\infty; 3)$.
D. $[3; +\\infty)$.

Câu 15. [2D3H1-2] [TH] Cho $F(x)$ là một nguyên hàm của $f(x) = 2x + 3$ thỏa mãn $F(0) = 1$. Khi đó $F(2)$ bằng
A. $9$.
B. $10$.
*C. $11$.
D. $12$.

Câu 16. [2D3H3-2] [TH] Thể tích khối tròn xoay sinh ra khi quay hình phẳng giới hạn bởi $y = x$, $y = 0$, $x = 0$, $x = 3$ quanh trục $Ox$ là
*A. $9\\pi$.
B. $3\\pi$.
C. $27\\pi$.
D. $6\\pi$.

Câu 17. [2H3N3-2] [NB] Trong không gian $Oxyz$, đường thẳng $\\Delta: \\frac{x-2}{1} = \\frac{y+3}{-2} = \\frac{z-1}{4}$ đi qua điểm nào sau đây?
A. $(-2; 3; -1)$.
*B. $(2; -3; 1)$.
C. $(1; -2; 4)$.
D. $(2; 3; 1)$.

Câu 18. [2H3H2-3] [TH] Góc giữa hai mặt phẳng $(P): x + y = 0$ và $(Q): y + z = 0$ bằng
A. $30^\\circ$.
B. $45^\\circ$.
*C. $60^\\circ$.
D. $90^\\circ$.

Câu 19. [2X1H1-2] [TH] Tung hai đồng xu cân đối và đồng chất. Xác suất để có ít nhất một mặt ngửa là
A. $\\frac{1}{4}$.
B. $\\frac{1}{2}$.
*C. $\\frac{3}{4}$.
D. $1$.

Câu 20. [2D1V1-2] [VD] Số giao điểm của đồ thị hàm số $y = x^3 - 3x$ và trục hoành là
A. $1$.
B. $2$.
*C. $3$.
D. $0$.

PHẦN II. Câu trắc nghiệm đúng sai.

Câu 1. [2D1H2-4] [TH] Cho hàm số $y = x^3 - 3x^2 + 4$ có đồ thị $(C)$.
*a) Hàm số đạt cực đại tại $x = 0$.
*b) Giá trị cực tiểu của hàm số bằng $0$.
c) Hàm số đồng biến trên khoảng $(0; 2)$.
*d) Đồ thị $(C)$ đi qua điểm $A(1; 2)$.

Câu 2. [2D2H2-3] [TH] Xét hàm số $f(x) = \\ln(x^2 + 1)$.
*a) Tập xác định của hàm số là $\\mathbb{R}$.
*b) Đạo hàm của hàm số là $f'(x) = \\frac{2x}{x^2 + 1}$.
c) Hàm số đạt cực đại tại $x = 0$.
*d) Giá trị nhỏ nhất của hàm số trên $\\mathbb{R}$ bằng $0$.

Câu 3. [2D3V1-2] [VD] Cho hàm số $f(x) = 3x^2 - 4x + 1$ và $F(x)$ là nguyên hàm của $f(x)$ thỏa mãn $F(1) = 2$.
*a) $F(x) = x^3 - 2x^2 + x + 2$.
b) $F(0) = 1$.
*c) $\\int_0^2 f(x)\\,dx = 2$.
*d) Phương trình $f(x) = 0$ có hai nghiệm phân biệt trong đoạn $[0; 1]$.

Câu 4. [2H3H1-3] [TH] Trong không gian $Oxyz$, cho tam giác $ABC$ có $A(1; 0; 0)$, $B(0; 2; 0)$, $C(0; 0; 2)$.
*a) Trọng tâm tam giác $ABC$ là $G\\left(\\frac{1}{3}; \\frac{2}{3}; \\frac{2}{3}\\right)$.
*b) Phương trình mặt phẳng $(ABC)$ là $2x + y + z - 2 = 0$.
c) Độ dài cạnh $BC$ bằng $2$.
*d) Thể tích khối tứ diện $OABC$ bằng $\\frac{2}{3}$.

Câu 5. [2X1H2-2] [TH] Một lớp có 20 học sinh nam và 15 học sinh nữ. Giáo viên chọn ngẫu nhiên 1 học sinh lên bảng.
*a) Tổng số học sinh của lớp là $35$.
*b) Xác suất chọn được học sinh nam là $\\frac{4}{7}$.
c) Xác suất chọn được học sinh nữ là $\\frac{1}{2}$.
*d) Nếu chọn 2 học sinh, số cách chọn là $C_{35}^2 = 595$.

Câu 6. [2D1V3-3] [VD] Cho hàm số $y = \\frac{2x + 1}{x - 1}$ có đồ thị $(H)$.
*a) Đồ thị $(H)$ có tâm đối xứng là $I(1; 2)$.
*b) Hàm số nghịch biến trên khoảng $(1; +\\infty)$.
c) Tiếp tuyến của $(H)$ tại $x = 2$ có hệ số góc bằng $3$.
*d) Tiệm cận ngang của $(H)$ là $y = 2$.

Câu 7. [2H3V3-2] [VD] Trong không gian $Oxyz$, cho mặt cầu $(S): (x - 1)^2 + (y + 2)^2 + (z - 3)^2 = 25$.
*a) Tâm mặt cầu là $I(1; -2; 3)$.
*b) Bán kính mặt cầu là $R = 5$.
c) Gốc tọa độ $O(0; 0; 0)$ nằm ngoài mặt cầu $(S)$.
*d) Mặt phẳng $(P): z = 3$ cắt mặt cầu theo đường tròn lớn có bán kính bằng $5$.

PHẦN III. Câu trắc nghiệm trả lời ngắn.

Câu 1. [2D1V1-3] [VD] Tìm giá trị lớn nhất của hàm số $y = -x^2 + 6x - 5$ trên đoạn $[0; 5]$.
Đáp án: 4

Câu 2. [2D2V1-2] [VD] Tính giá trị của biểu thức $P = \\log_2 8 + \\log_3 81$.
Đáp án: 7

Câu 3. [2D3V2-2] [VD] Tính tích phân $I = \\int_1^3 (2x - 1)\\,dx$.
Đáp án: 6

Câu 4. [2H3V2-2] [VD] Trong không gian $Oxyz$, tính khoảng cách từ gốc tọa độ $O$ đến mặt phẳng $(P): 2x - y + 2z - 9 = 0$.
Đáp án: 3

Câu 5. [2X1V1-2] [VD] Một tổ có 6 học sinh. Có bao nhiêu cách xếp 6 học sinh đó thành một hàng dọc?
Đáp án: 720

Câu 6. [2D1V2-3] [VD] Cho hàm số $y = x^3 - 12x + 1$. Hiệu giữa giá trị cực đại và giá trị cực tiểu của hàm số bằng bao nhiêu?
Đáp án: 32

Câu 7. [2D2V2-2] [VD] Có bao nhiêu số nguyên $x$ thỏa mãn bất phương trình $2^x \\le 16$ và $x > 0$?
Đáp án: 4

Câu 8. [2D3V3-2] [VD] Tính diện tích hình phẳng giới hạn bởi $y = 2x$, $y = 0$, $x = 0$ và $x = 4$.
Đáp án: 16

Câu 9. [2H3V1-2] [VD] Trong không gian $Oxyz$, cho $\\vec{a} = (3; 4; 0)$. Tính độ dài vectơ $2\\vec{a}$.
Đáp án: 10

Câu 10. [2X2V2-1] [VD] Cho cấp số cộng $(u_n)$ có $u_1 = 2$ và công sai $d = 3$. Tìm giá trị của $u_{10}$.
Đáp án: 29
`;
  }

  function getSampleFiles() {
    return [
      { name: 'De_Ma_Hoa_Toan_THPT_So_1.txt', content: buildSampleTextFile1() },
      { name: 'De_Ma_Hoa_Toan_THPT_So_2.txt', content: buildSampleTextFile2() },
    ];
  }

  function buildTemplateForSubject(subject) {
    const subjName = subject ? subject.name : 'Vật lí';
    const p1 = subject ? subject.p1 : 18;
    const p2 = subject ? subject.p2 : 4;
    const p3 = subject ? subject.p3 : 6;
    const lines = [];

    if (p1 > 0) {
      lines.push(
        `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Thí sinh trả lời từ câu 1 đến câu ${p1}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`
      );
      for (let i = 1; i <= Math.min(p1, 5); i++) {
        lines.push(`Câu ${i}. Nội dung câu hỏi trắc nghiệm số ${i} môn ${subjName}`);
        lines.push(`*A. Phương án đúng câu ${i}.`);
        lines.push(`B. Phương án B câu ${i}.`);
        lines.push(`C. Phương án C câu ${i}.`);
        lines.push(`D. Phương án D câu ${i}.`);
      }
    }
    if (p2 > 0) {
      lines.push(
        `PHẦN II. Câu trắc nghiệm đúng sai. Thí sinh trả lời từ câu 1 đến câu ${p2}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`
      );
      for (let i = 1; i <= Math.min(p2, 2); i++) {
        lines.push(`Câu ${i}. Nội dung tình huống / dữ kiện câu đúng sai số ${i} môn ${subjName}.`);
        lines.push(`*a) Nhận định a đúng.`);
        lines.push(`b) Nhận định b sai.`);
        lines.push(`*c) Nhận định c đúng.`);
        lines.push(`d) Nhận định d sai.`);
      }
    }
    if (p3 > 0) {
      lines.push(`PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời từ câu 1 đến câu ${p3}.`);
      for (let i = 1; i <= Math.min(p3, 3); i++) {
        lines.push(`Câu ${i}. Nội dung câu hỏi trả lời ngắn số ${i} môn ${subjName}?`);
        lines.push(`A. ${i * 2}`);
      }
    }
    return lines.join('\n');
  }

  function buildDemoBankForSubject(subject) {
    if (!subject || subject.id === 'toan') return getSampleFiles();
    const codePrefix = (subject.id || 'MON').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    const makeFile = (fileIdx) => {
      const lines = [];
      const p1Count = subject.p1 > 0 ? Math.ceil(subject.p1 * 1.6) : 0;
      const p2Count = subject.p2 > 0 ? Math.ceil(subject.p2 * 1.6) : 0;
      const p3Count = subject.p3 > 0 ? Math.ceil(subject.p3 * 1.6) : 0;

      if (p1Count > 0) {
        lines.push(
          `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Thí sinh trả lời từ câu 1 đến câu ${p1Count}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`
        );
        for (let i = 1; i <= p1Count; i++) {
          const globalIdx = (fileIdx - 1) * p1Count + i;
          const lvl = i % 3 === 0 ? 'VD' : i % 2 === 0 ? 'TH' : 'NB';
          const topicNum = (i % 4) + 1;
          lines.push(`Câu ${i}. [${codePrefix}C${topicNum}-${lvl}] [${lvl}] Câu hỏi trắc nghiệm môn ${subject.name} (Mã mẫu #${globalIdx}, Chủ đề ${topicNum}).`);
          lines.push(`*A. Đáp án đúng của câu #${globalIdx}.\tB. Phương án B câu #${globalIdx}.\tC. Phương án C câu #${globalIdx}.\tD. Phương án D câu #${globalIdx}.`);
        }
      }
      if (p2Count > 0) {
        lines.push(
          `PHẦN II. Câu trắc nghiệm đúng sai. Thí sinh trả lời từ câu 1 đến câu ${p2Count}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`
        );
        for (let i = 1; i <= p2Count; i++) {
          const globalIdx = (fileIdx - 1) * p2Count + i;
          const lvl = i % 2 === 0 ? 'VD' : 'TH';
          lines.push(`Câu ${i}. [${codePrefix}DS-${lvl}] [${lvl}] Cho tình huống/dữ kiện môn ${subject.name} (Câu Đ/S mẫu #${globalIdx}).`);
          lines.push(`*a) Nhận định a của câu #${globalIdx} là đúng.`);
          lines.push(`b) Nhận định b của câu #${globalIdx} là sai.`);
          lines.push(`*c) Nhận định c của câu #${globalIdx} là đúng.`);
          lines.push(`d) Nhận định d của câu #${globalIdx} là sai.`);
        }
      }
      if (p3Count > 0) {
        lines.push(`PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời từ câu 1 đến câu ${p3Count}.`);
        for (let i = 1; i <= p3Count; i++) {
          const globalIdx = (fileIdx - 1) * p3Count + i;
          lines.push(`Câu ${i}. [${codePrefix}TLN-VD] [VD] Tính giá trị bài toán trả lời ngắn môn ${subject.name} (Câu mẫu #${globalIdx})?`);
          lines.push(`A. ${globalIdx * 2}`);
        }
      }
      return lines.join('\n');
    };
    return [
      { name: `De_Ma_Hoa_${codePrefix}_Mau_1.txt`, content: makeFile(1) },
      { name: `De_Ma_Hoa_${codePrefix}_Mau_2.txt`, content: makeFile(2) },
    ];
  }

  return {
    getSampleFiles,
    buildSampleTextFile1,
    buildTemplateForSubject,
    buildDemoBankForSubject,
  };
})();
