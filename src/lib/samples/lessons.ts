import type { Lesson } from "@/lib/types";

// Built-in lessons, written by hand for this product (the texts are our own
// wording of standard primary-school topics, not copied from any textbook).
// Every sourceQuote is an exact span of its sourceText; a test checks that.

const NUOC: Lesson = {
  id: "NUOC-1001",
  title: "Vòng tuần hoàn của nước trong tự nhiên",
  lang: "vi",
  grade: "Khoa học lớp 4",
  sample: true,
  createdAt: 1766620800000,
  sourceText:
    "Nước ở sông, hồ, ao, biển luôn bay hơi vào không khí. Trời càng nắng nóng, nước bay hơi càng nhanh. Hơi nước bay lên cao, gặp không khí lạnh thì ngưng tụ thành những hạt nước rất nhỏ. Nhiều hạt nước nhỏ hợp lại tạo thành mây. Các hạt nước trong mây lớn dần, nặng lên rồi rơi xuống thành mưa. Nước mưa chảy vào sông, suối, ao, hồ rồi ra biển, một phần ngấm xuống đất. Rồi nước lại bay hơi, lại thành mây, lại thành mưa. Cứ như thế, nước đi thành một vòng không bao giờ dừng, gọi là vòng tuần hoàn của nước trong tự nhiên. Nhờ vòng tuần hoàn này, nước trên Trái Đất không mất đi mà chỉ chuyển từ nơi này sang nơi khác, từ dạng này sang dạng khác.",
  keyPoints: [
    {
      id: "k1",
      label: "bay hơi",
      text: "Nước ở sông, hồ, biển bay hơi vào không khí; trời càng nắng nóng thì bay hơi càng nhanh.",
      question: "Nước ở sông, hồ, biển làm sao lên được trời?",
      askTonight: "Phơi áo ướt ngoài nắng thì nước trong áo đi đâu hả con?",
      sourceQuote: "Nước ở sông, hồ, ao, biển luôn bay hơi vào không khí",
    },
    {
      id: "k2",
      label: "mây",
      text: "Hơi nước lên cao gặp lạnh thì ngưng tụ thành những hạt nước rất nhỏ, tạo thành mây.",
      question: "Mây được tạo thành từ gì?",
      askTonight: "Con ơi, mây trên trời làm bằng gì vậy?",
      sourceQuote: "gặp không khí lạnh thì ngưng tụ thành những hạt nước rất nhỏ",
    },
    {
      id: "k3",
      label: "mưa",
      text: "Các hạt nước trong mây lớn dần, nặng lên rồi rơi xuống thành mưa.",
      question: "Vì sao có mưa?",
      askTonight: "Vì sao mây đen thì hay có mưa hả con?",
      sourceQuote: "Các hạt nước trong mây lớn dần, nặng lên rồi rơi xuống thành mưa",
    },
    {
      id: "k4",
      label: "về sông, biển",
      text: "Nước mưa chảy vào sông, suối, ao, hồ rồi ra biển, một phần ngấm xuống đất.",
      question: "Mưa rơi xuống rồi thì nước mưa đi đâu?",
      askTonight: "Mưa xong, nước ngoài sân nhà mình chảy đi đâu con nhỉ?",
      sourceQuote: "Nước mưa chảy vào sông, suối, ao, hồ rồi ra biển, một phần ngấm xuống đất",
    },
    {
      id: "k5",
      label: "vòng lặp lại",
      text: "Bay hơi, thành mây, thành mưa cứ lặp lại mãi thành một vòng không bao giờ dừng: đó là vòng tuần hoàn của nước.",
      question: "Vì sao gọi là “vòng tuần hoàn” của nước?",
      askTonight: "Nước đi hết một vòng rồi có dừng lại không con?",
      sourceQuote: "nước đi thành một vòng không bao giờ dừng",
    },
    {
      id: "k6",
      label: "nước không mất đi",
      text: "Nước trên Trái Đất không mất đi, chỉ chuyển từ nơi này sang nơi khác, từ dạng này sang dạng khác.",
      question: "Mưa nhiều như vậy thì nước trên Trái Đất có nhiều thêm không? Nước có bị mất đi không?",
      askTonight: "Nước con uống hôm nay có thể từng là nước mưa ngày xưa không?",
      sourceQuote: "nước trên Trái Đất không mất đi mà chỉ chuyển từ nơi này sang nơi khác",
    },
  ],
};

const PLANTS: Lesson = {
  id: "PLANT-1002",
  title: "How plants make food",
  lang: "en",
  grade: "Science in English, Grade 5",
  sample: true,
  createdAt: 1766620800000,
  sourceText:
    "Plants make their own food. This is called photosynthesis. It happens mostly in the leaves. The green colour of leaves comes from chlorophyll, which catches energy from sunlight. Roots take in water from the soil, and the water travels up the stem to the leaves. Leaves take in carbon dioxide from the air through tiny holes called stomata. Using the energy of sunlight, the plant turns water and carbon dioxide into sugar, which is its food, and oxygen. The plant uses the sugar to grow and stores what is left. The oxygen goes out into the air through the stomata, and people and animals breathe it.",
  keyPoints: [
    {
      id: "k1",
      label: "makes its own food",
      text: "Plants make their own food; this is called photosynthesis.",
      question: "Where does a plant's food come from?",
      askTonight: "Does a plant eat soil, or does it make its own food?",
      sourceQuote: "Plants make their own food",
    },
    {
      id: "k2",
      label: "chlorophyll",
      text: "Chlorophyll, which makes leaves green, catches energy from sunlight.",
      question: "What does the green part of a leaf do?",
      askTonight: "Why do you think leaves are green?",
      sourceQuote: "chlorophyll, which catches energy from sunlight",
    },
    {
      id: "k3",
      label: "water from roots",
      text: "Roots take in water from the soil, and it travels up the stem to the leaves.",
      question: "How does water get to the leaves?",
      askTonight: "When we water a plant, how does the water reach the top leaves?",
      sourceQuote: "Roots take in water from the soil",
    },
    {
      id: "k4",
      label: "carbon dioxide",
      text: "Leaves take in carbon dioxide from the air through tiny holes called stomata.",
      question: "What do leaves take in from the air, and how?",
      askTonight: "Which gas do plants take in from the air?",
      sourceQuote: "Leaves take in carbon dioxide from the air through tiny holes called stomata",
    },
    {
      id: "k5",
      label: "sugar and oxygen",
      text: "With the energy of sunlight, the plant turns water and carbon dioxide into sugar, its food, and oxygen.",
      question: "What does the plant make out of water and carbon dioxide?",
      askTonight: "What two things does a plant make when the sun shines on it?",
      sourceQuote: "the plant turns water and carbon dioxide into sugar",
    },
    {
      id: "k6",
      label: "oxygen goes out",
      text: "The oxygen goes out into the air, and people and animals breathe it.",
      question: "What happens to the oxygen the plant makes?",
      askTonight: "Where does the oxygen we breathe come from?",
      sourceQuote: "The oxygen goes out into the air through the stomata",
    },
  ],
};

const BACHDANG: Lesson = {
  id: "BACH-1003",
  title: "Chiến thắng Bạch Đằng năm 938",
  lang: "vi",
  grade: "Lịch sử và Địa lí",
  sample: true,
  createdAt: 1766620800000,
  sourceText:
    "Năm 938, quân Nam Hán đem thuyền chiến theo đường biển sang xâm lược nước ta, do Lưu Hoằng Tháo chỉ huy. Ngô Quyền chỉ huy quân dân ta chống giặc. Ông cho đóng cọc gỗ đầu nhọn bịt sắt xuống lòng sông Bạch Đằng ở những chỗ hiểm yếu. Khi thủy triều lên, nước che lấp hết cọc. Ngô Quyền cho thuyền nhẹ ra khiêu chiến, giả vờ thua để nhử thuyền giặc vào sâu trong sông. Lúc thủy triều xuống, cọc nhô lên, quân ta từ hai bên bờ đổ ra đánh. Thuyền giặc to nặng, va vào cọc nhọn nên vỡ và đắm rất nhiều. Quân Nam Hán thua to, Lưu Hoằng Tháo tử trận. Chiến thắng Bạch Đằng chấm dứt hơn một nghìn năm nước ta bị phong kiến phương Bắc đô hộ, mở ra thời kì độc lập lâu dài cho dân tộc.",
  keyPoints: [
    {
      id: "k1",
      label: "năm 938, Ngô Quyền",
      text: "Năm 938, quân Nam Hán theo đường biển sang xâm lược nước ta; Ngô Quyền chỉ huy quân dân ta chống giặc.",
      question: "Trận Bạch Đằng diễn ra năm nào? Ai chỉ huy quân ta, và đánh quân xâm lược nào?",
      askTonight: "Ai đã đánh tan quân Nam Hán trên sông Bạch Đằng hả con?",
      sourceQuote: "Ngô Quyền chỉ huy quân dân ta chống giặc",
    },
    {
      id: "k2",
      label: "cọc gỗ bịt sắt",
      text: "Ngô Quyền cho đóng cọc gỗ đầu nhọn bịt sắt xuống lòng sông Bạch Đằng.",
      question: "Ngô Quyền đã chuẩn bị gì dưới lòng sông Bạch Đằng?",
      askTonight: "Dưới lòng sông Bạch Đằng năm ấy có gì đặc biệt hả con?",
      sourceQuote: "đóng cọc gỗ đầu nhọn bịt sắt xuống lòng sông Bạch Đằng",
    },
    {
      id: "k3",
      label: "nhử giặc lúc triều lên",
      text: "Khi thủy triều lên che lấp cọc, thuyền nhẹ của ta ra khiêu chiến, giả vờ thua để nhử thuyền giặc vào sâu trong sông.",
      question: "Quân ta nhử thuyền giặc vào sông bằng cách nào?",
      askTonight: "Vì sao quân ta lại giả vờ thua chạy hả con?",
      sourceQuote: "giả vờ thua để nhử thuyền giặc vào sâu trong sông",
    },
    {
      id: "k4",
      label: "triều xuống, thuyền đắm",
      text: "Lúc thủy triều xuống, cọc nhô lên, quân ta đổ ra đánh; thuyền giặc to nặng va vào cọc nên vỡ và đắm.",
      question: "Chuyện gì xảy ra khi thủy triều xuống?",
      askTonight: "Nước sông rút xuống thì thuyền giặc bị làm sao hả con?",
      sourceQuote: "Lúc thủy triều xuống, cọc nhô lên",
    },
    {
      id: "k5",
      label: "Nam Hán thua to",
      text: "Quân Nam Hán thua to, tướng giặc Lưu Hoằng Tháo tử trận.",
      question: "Kết quả trận đánh ra sao?",
      askTonight: "Trận Bạch Đằng ai thắng, ai thua hả con?",
      sourceQuote: "Quân Nam Hán thua to",
    },
    {
      id: "k6",
      label: "chấm dứt Bắc thuộc",
      text: "Chiến thắng Bạch Đằng chấm dứt hơn một nghìn năm bị phong kiến phương Bắc đô hộ, mở ra thời kì độc lập lâu dài.",
      question: "Chiến thắng Bạch Đằng có ý nghĩa gì với nước ta?",
      askTonight: "Vì sao trận Bạch Đằng lại quan trọng với nước mình vậy con?",
      sourceQuote: "chấm dứt hơn một nghìn năm nước ta bị phong kiến phương Bắc đô hộ",
    },
  ],
};

export const SAMPLE_LESSONS: Lesson[] = [NUOC, PLANTS, BACHDANG];

export function sampleLesson(id: string): Lesson | undefined {
  return SAMPLE_LESSONS.find((l) => l.id === id);
}
