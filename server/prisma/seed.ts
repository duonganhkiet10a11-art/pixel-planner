import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function getVietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const SAMPLE_TASKS = [
  {
    title: 'Xử lý đầu việc ưu tiên cao buổi sáng',
    description: 'Hoàn thành phần việc đòi hỏi tập trung sâu trong giờ vàng.',
    category: 'WORK',
    priority: 'HIGH',
    dueTime: '09:00',
    isImportantDay: true,
    repeatType: 'DAILY',
    orderIndex: 0,
  },
  {
    title: 'Đọc tài liệu & cập nhật kiến thức chuyên môn',
    description: 'Dành 45 phút nghiên cứu và ghi chú các điểm trọng tâm.',
    category: 'STUDY',
    priority: 'HIGH',
    dueTime: '14:00',
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: 1,
  },
  {
    title: 'Vận động nhẹ & thư giãn cuối chiều',
    description: 'Đi bộ hoặc giãn cơ 30 phút để tái tạo năng lượng.',
    category: 'HEALTH',
    priority: 'MEDIUM',
    dueTime: '17:30',
    isImportantDay: false,
    repeatType: 'DAILY',
    orderIndex: 2,
  },
  {
    title: 'Uống đủ 2 lít nước trong ngày',
    description: 'Chia đều các lần uống nước giữa các phiên tập trung.',
    category: 'HEALTH',
    priority: 'LOW',
    dueTime: '12:00',
    isImportantDay: false,
    repeatType: 'DAILY',
    orderIndex: 3,
  },
  {
    title: 'Tổng kết ngày & chuẩn bị 3 ưu tiên cho ngày mai',
    description: 'Rà soát lịch trình và thu gọn không gian làm việc trước khi nghỉ.',
    category: 'PERSONAL',
    priority: 'MEDIUM',
    dueTime: '21:00',
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: 4,
  },
  {
    title: 'Gọi điện hỏi thăm gia đình cuối tuần',
    description: 'Chia sẻ kế hoạch tuần mới và dành thời gian kết nối.',
    category: 'PERSONAL',
    priority: 'LOW',
    dueTime: '20:00',
    isImportantDay: true,
    repeatType: 'WEEKLY',
    orderIndex: 5,
  },
];

const MOTIVATION_QUOTES = [
  { vibe: 'IT_CODER', context: 'TASK_REMINDER', content: 'Đã đến khung giờ dự kiến cho đầu việc này, bắt đầu nhẹ nhàng 15 phút trước nhé.' },
  { vibe: 'IT_CODER', context: 'MORNING_BOOST', content: 'Chào buổi sáng! Chúc bạn một ngày làm việc bình tĩnh, rõ ràng và đúng nhịp.' },
  { vibe: 'IT_CODER', context: 'TASK_COMPLETED', content: 'Đã ghi nhận hoàn thành mục này, tiến độ hôm nay đang đi rất đúng nhịp.' },
  { vibe: 'IT_CODER', context: 'ALL_DONE', content: 'Toàn bộ kế hoạch hôm nay đã khép lại trọn vẹn, bạn hãy dành thời gian nghỉ ngơi nhé.' },
  { vibe: 'IT_CODER', context: 'EVENING_WRAPUP', content: 'Cuối ngày rồi, cùng nhìn lại những bước tiến hôm nay và chuẩn bị nghỉ ngơi sớm.' },
  { vibe: 'GYMER_BRO', context: 'TASK_REMINDER', content: 'Đã đến giờ cho mục tiêu tiếp theo, giữ nhịp đều đặn từng bước một nhé.' },
  { vibe: 'GYMER_BRO', context: 'MORNING_BOOST', content: 'Ngày mới đã sẵn sàng! Giữ cân bằng năng lượng và bắt đầu với ưu tiên số 1 nhé.' },
  { vibe: 'GYMER_BRO', context: 'TASK_COMPLETED', content: 'Tuyệt vời! Bạn đã hoàn thành thêm một đầu việc quan trọng trong ngày.' },
  { vibe: 'GYMER_BRO', context: 'ALL_DONE', content: 'Tất cả kế hoạch trong ngày đều đã hoàn tất gọn gàng. Thư giãn và hồi phục năng lượng nhé.' },
  { vibe: 'GYMER_BRO', context: 'EVENING_WRAPUP', content: 'Một ngày chủ động đã khép lại, chúc bạn có giấc ngủ sâu và tái tạo sức khỏe.' },
];

async function main() {
  const today = getVietnamToday();

  await prisma.userSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      sfxEnabled: false,
      sfxVolume: 0.25,
      bgmEnabled: false,
      bgmVolume: 0.3,
      currentBgmTrack: 'bgm-coder-1',
      motivationEnabled: true,
      aiVibe: 'IT_CODER',
      theme: 'PASTEL_CREAM',
      morningBriefTime: '07:30',
      eveningReviewTime: '21:30',
    },
  });

  const taskCount = await prisma.task.count();
  if (taskCount === 0) {
    await prisma.task.createMany({
      data: SAMPLE_TASKS.map((t) => ({ ...t, dueDate: today })),
    });
  }

  const chatCount = await prisma.chatMessage.count();
  if (chatCount === 0) {
    await prisma.chatMessage.create({
      data: {
        role: 'assistant',
        content:
          'Chào bạn! Mình là trợ lý Pixel Planner. Hệ thống đã sẵn sàng — hôm nay bạn muốn ưu tiên xử lý task nào trước?',
        vibe: 'IT_CODER',
        triggerType: 'CHAT',
      },
    });
  }

  const quoteCount = await prisma.motivationQuote.count();
  if (quoteCount === 0) {
    await prisma.motivationQuote.createMany({
      data: MOTIVATION_QUOTES,
    });
  }

  console.log('Seed completed:', {
    userSetting: 1,
    tasks: await prisma.task.count(),
    chatMessages: await prisma.chatMessage.count(),
    motivationQuotes: await prisma.motivationQuote.count(),
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
