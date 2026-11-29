export interface TypingLesson {
  id: string;
  title: string;
  subtitle: string;
  level: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  text: string;
}

export const TYPING_LESSONS: TypingLesson[] = [
  {
    id: 'home-row',
    title: 'Bài 1 · Hàng phím cơ sở',
    subtitle: 'Đặt hai ngón trỏ tại gờ định vị F và J',
    level: 'Cơ bản',
    text: 'asdf jkl; asdf jkl; fj fj dk dk sl sl a; a; fjdk slas dfjk',
  },
  {
    id: 'top-row',
    title: 'Bài 2 · Hàng phím trên',
    subtitle: 'Vươn ngón lên hàng QWERTY và trở về hàng cơ sở',
    level: 'Cơ bản',
    text: 'qwer uiop qwer uiop ty gh we are typing fast with clear focus',
  },
  {
    id: 'bottom-row',
    title: 'Bài 3 · Hàng phím dưới',
    subtitle: 'Luyện chính xác các phím ZXCVBNM và dấu câu cơ bản',
    level: 'Cơ bản',
    text: 'zxcv bnm, zxcv bnm. cv nm type calm, keep eyes on screen.',
  },
  {
    id: 'numbers-symbols',
    title: 'Bài 4 · Hàng số & ký tự',
    subtitle: 'Kết hợp hàng số 0-9 và dấu ngoặc phổ biến',
    level: 'Trung bình',
    text: '1234 5678 90-0 2026 [10] (a + b) = 42; step 1, step 2.',
  },
  {
    id: 'informatics-vocab',
    title: 'Bài 5 · Thuật ngữ Tin học',
    subtitle: 'Luyện gõ nhanh từ vựng lập trình và máy tính',
    level: 'Trung bình',
    text: 'algorithm binary compiler database network protocol syntax variable',
  },
  {
    id: 'code-practice',
    title: 'Bài 6 · Cú pháp lập trình',
    subtitle: 'Luyện phím Shift, dấu ngoặc và toán tử thực tế',
    level: 'Nâng cao',
    text: 'for (i = 0; i < 10; i++) { sum = sum + i; } print("OK");',
  },
];
