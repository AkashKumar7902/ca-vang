import type { Lesson } from "@/lib/types";

// TEST LESSON (drive-test clone only, not part of the product).
// Junction rules for a car driver (licence class B), in the app's own lesson format.
// sourceText is the law's own wording, copied word for word from the consolidated
// Law on Road Traffic Order and Safety (VBHN 55/VBHN-VPQH: Law 36/2024/QH15 as amended
// by Law 118/2025/QH15), https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/55-vbhn-vpqh.pdf
// Articles, in order: 11(4)(b), 11(4)(c), 22(2), 22(3), 15(3), 14(6)(đ), 27(5).
// Key point texts are plain learner Vietnamese; the law stays the witness in sourceQuote.

export const DRIVE: Lesson = {
  id: "LAI-1005",
  title: "Qua ngã tư bằng ô tô",
  lang: "vi",
  grade: "Ôn thi giấy phép lái xe hạng B",
  sample: true,
  createdAt: 1766620800000,
  sourceText:
    "Tín hiệu đèn màu vàng phải dừng lại trước vạch dừng; trường hợp đang đi trên vạch dừng hoặc đã đi qua vạch dừng mà tín hiệu đèn màu vàng thì được đi tiếp. " +
    "Tín hiệu đèn màu đỏ là cấm đi. " +
    "Tại nơi đường giao nhau không có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên phải. " +
    "Tại nơi đường giao nhau có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên trái. " +
    "Khi chuyển hướng, người lái xe, người điều khiển xe máy chuyên dùng phải nhường đường cho người đi bộ, xe thô sơ, xe đi ngược chiều và chỉ chuyển hướng khi không gây trở ngại hoặc nguy hiểm cho người, phương tiện khác. " +
    "Không được vượt xe trong trường hợp sau đây: Nơi đường giao nhau, đường bộ giao nhau cùng mức với đường sắt. " +
    "Khi có tín hiệu của xe ưu tiên, người và phương tiện tham gia giao thông đường bộ phải giảm tốc độ, đi sát lề đường bên phải hoặc dừng lại để nhường đường.",
  keyPoints: [
    {
      id: "k1",
      label: "đèn vàng",
      text: "Đèn vàng thì phải dừng lại trước vạch dừng; chỉ khi xe đã ở trên vạch hoặc đã qua vạch rồi thì mới được đi tiếp.",
      question: "Sắp tới ngã tư thì đèn chuyển sang vàng, người lái ô tô phải làm gì?",
      askTonight: "Đèn vừa chuyển vàng mà xe chưa tới vạch thì mình làm gì?",
      sourceQuote: "Tín hiệu đèn màu vàng phải dừng lại trước vạch dừng",
    },
    {
      id: "k2",
      label: "đèn đỏ, rẽ phải",
      text: "Đèn đỏ là cấm đi: muốn rẽ phải cũng phải dừng lại, chỉ được rẽ khi có đèn mũi tên xanh cho phép.",
      question: "Đang đèn đỏ mà muốn rẽ phải thì người lái ô tô làm gì?",
      askTonight: "Đèn đỏ, không có mũi tên, mình rẽ phải được không?",
      sourceQuote: "Tín hiệu đèn màu đỏ là cấm đi",
    },
    {
      id: "k3",
      label: "nhường bên phải",
      text: "Ở ngã tư không có vòng xuyến (hai đường ngang nhau), phải nhường đường cho xe đi đến từ bên phải.",
      question: "Hai xe cùng tới một ngã tư không đèn, không biển, không vòng xuyến: phải nhường xe đến từ phía nào?",
      askTonight: "Ngã tư nhỏ không đèn, xe bên nào được đi trước?",
      sourceQuote: "Tại nơi đường giao nhau không có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên phải",
    },
    {
      id: "k4",
      label: "vòng xuyến",
      text: "Ở nơi đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên trái.",
      question: "Sắp vào vòng xuyến thì phải nhường xe đến từ phía nào?",
      askTonight: "Vào vòng xuyến thì mình nhìn bên nào?",
      sourceQuote: "Tại nơi đường giao nhau có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên trái",
    },
    {
      id: "k5",
      label: "người đi bộ",
      text: "Khi rẽ trái, rẽ phải thì phải nhường đường cho người đi bộ đang qua đường.",
      question: "Đèn xanh, đang rẽ mà có người đi bộ qua đường thì người lái ô tô làm gì?",
      askTonight: "Đang rẽ mà có người đi bộ thì ai được đi trước?",
      sourceQuote: "phải nhường đường cho người đi bộ, xe thô sơ, xe đi ngược chiều",
    },
    {
      id: "k6",
      label: "vượt ở ngã tư",
      text: "Không được vượt xe khác ở nơi đường giao nhau (ngã ba, ngã tư).",
      question: "Xe phía trước chạy chậm mà sắp tới ngã tư, người lái ô tô có được vượt không?",
      askTonight: "Sắp tới ngã tư, mình có được vượt xe phía trước không?",
      sourceQuote: "Nơi đường giao nhau, đường bộ giao nhau cùng mức với đường sắt",
    },
    {
      id: "k7",
      label: "xe cứu thương",
      text: "Khi có tín hiệu của xe ưu tiên như xe cứu thương, xe cứu hỏa thì phải giảm tốc độ, đi sát lề bên phải hoặc dừng lại để nhường đường.",
      question: "Phía sau có xe cứu thương hụ còi xin đường thì người lái ô tô làm gì?",
      askTonight: "Nghe còi xe cứu thương phía sau thì mình làm gì?",
      sourceQuote: "phải giảm tốc độ, đi sát lề đường bên phải hoặc dừng lại để nhường đường",
    },
  ],
};
