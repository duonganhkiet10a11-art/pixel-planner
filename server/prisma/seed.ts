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
    title: 'Review Pull Request & dọn tech debt buổi sáng',
    description: 'Kiểm tra các PR tồn đọng và refactor module auth.',
    category: 'WORK',
    priority: 'HIGH',
    dueTime: '09:00',
    isImportantDay: true,
    repeatType: 'DAILY',
    orderIndex: 0,
  },
  {
    title: 'Học TypeScript nâng cao & Prisma ORM',
    description: 'Đọc tài liệu về type inference và tối ưu query SQLite.',
    category: 'STUDY',
    priority: 'HIGH',
    dueTime: '14:00',
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: 1,
  },
  {
    title: 'Tập gym buổi chiều: Ngực + Vai + Cardio 20p',
    description: 'Khởi động kỹ khớp vai trước khi vào bài chính.',
    category: 'HEALTH',
    priority: 'MEDIUM',
    dueTime: '17:30',
    isImportantDay: false,
    repeatType: 'DAILY',
    orderIndex: 2,
  },
  {
    title: 'Uống đủ 2 lít nước trong ngày',
    description: 'Chia đều 8 cốc nước, đặt bình ngay cạnh bàn làm việc.',
    category: 'HEALTH',
    priority: 'LOW',
    dueTime: '12:00',
    isImportantDay: false,
    repeatType: 'DAILY',
    orderIndex: 3,
  },
  {
    title: 'Dọn dẹp góc làm việc & chuẩn bị đồ cho ngày mai',
    description: 'Lau bàn phím, sắp xếp dây sạc và ghi nhanh 3 việc ưu tiên.',
    category: 'PERSONAL',
    priority: 'MEDIUM',
    dueTime: '21:00',
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: 4,
  },
  {
    title: 'Gọi điện hỏi thăm gia đình cuối tuần',
    description: 'Chia sẻ kế hoạch tháng mới và đặt lịch về thăm nhà.',
    category: 'PERSONAL',
    priority: 'LOW',
    dueTime: '20:00',
    isImportantDay: true,
    repeatType: 'WEEKLY',
    orderIndex: 5,
  },
];

const MOTIVATION_QUOTES = [
  // IT_CODER (15)
  { vibe: 'IT_CODER', context: 'TASK_REMINDER', content: 'Ping! Có task đang chờ trong backlog kìa, xử lý gọn trước khi nó thành bug nhé!' },
  { vibe: 'IT_CODER', context: 'TASK_REMINDER', content: 'Deadline đang gõ cửa rồi dev ơi, bật chế độ focus và ship nó đi thôi!' },
  { vibe: 'IT_CODER', context: 'TASK_REMINDER', content: 'Đừng để task này rơi vào trạng thái "pending mãi mãi", vào việc 15 phút là xong ngay!' },
  { vibe: 'IT_CODER', context: 'MORNING_BOOST', content: 'Chào buổi sáng! Cà phê đã sẵn sàng, chúc bạn một ngày code mượt không một dòng red error.' },
  { vibe: 'IT_CODER', context: 'MORNING_BOOST', content: 'New day, fresh branch! Khởi đầu ngày mới thật tập trung và deploy năng lượng tích cực nhé.' },
  { vibe: 'IT_CODER', context: 'MORNING_BOOST', content: 'Hệ thống đã boot xong, bộ nhớ đã clear. Hôm nay cùng nhau build những thứ thật chất!' },
  { vibe: 'IT_CODER', context: 'TASK_COMPLETED', content: 'Build succeeded! Một task nữa vừa được merge gọn gàng vào danh sách hoàn thành.' },
  { vibe: 'IT_CODER', context: 'TASK_COMPLETED', content: '10 điểm clean code! Bạn xử lý task này nhanh như cách chạy `npm run build` không lỗi.' },
  { vibe: 'IT_CODER', context: 'TASK_COMPLETED', content: 'Commit thành công! Giữ nhịp độ này thì mọi mục tiêu hôm nay chỉ là chuyện nhỏ.' },
  { vibe: 'IT_CODER', context: 'ALL_DONE', content: 'Zero open issues! Toàn bộ backlog hôm nay đã xanh lét, bạn xứng đáng được nghỉ ngơi rồi.' },
  { vibe: 'IT_CODER', context: 'ALL_DONE', content: '100% coverage cho ngày hôm nay! Tắt màn hình và thưởng cho mình một buổi tối thật chill nhé.' },
  { vibe: 'IT_CODER', context: 'ALL_DONE', content: 'Tất cả task đã được ship đúng hẹn. GGWP, hẹn gặp lại bạn ở sprint ngày mai!' },
  { vibe: 'IT_CODER', context: 'EVENING_WRAPUP', content: 'Cuối ngày rồi, cùng review lại log hôm nay xem chúng ta đã tiến bộ được những gì nhé.' },
  { vibe: 'IT_CODER', context: 'EVENING_WRAPUP', content: 'Chuẩn bị shutdown thiết bị nào! Ghi lại vài dòng retrospective rồi đi ngủ sớm giữ sức.' },
  { vibe: 'IT_CODER', context: 'EVENING_WRAPUP', content: 'Hôm nay bạn đã nỗ lực hết mình rồi. Để mọi thứ lại sau lưng và sạc lại pin cho ngày mai.' },

  // GYMER_BRO (15)
  { vibe: 'GYMER_BRO', context: 'TASK_REMINDER', content: 'Tới giờ vào set rồi bro! Đừng bỏ lỡ task này, kỷ luật tạo nên sức mạnh!' },
  { vibe: 'GYMER_BRO', context: 'TASK_REMINDER', content: 'Chuông reo rồi kìa chiến hữu, đứng dậy xử lý nốt việc này như đẩy thêm một rep cuối!' },
  { vibe: 'GYMER_BRO', context: 'TASK_REMINDER', content: 'Không có lý do, chỉ có hành động! Vào việc ngay để không bị tụt form hôm nay nhé.' },
  { vibe: 'GYMER_BRO', context: 'MORNING_BOOST', content: 'Dậy thôi chiến hữu! Mặt trời lên rồi, hôm nay là ngày để phá kỷ lục cá nhân mới!' },
  { vibe: 'GYMER_BRO', context: 'MORNING_BOOST', content: 'Nạp năng lượng, uống ngụm nước lớn và sẵn sàng nghiền nát mọi mục tiêu trong ngày nào!' },
  { vibe: 'GYMER_BRO', context: 'MORNING_BOOST', content: 'Mỗi buổi sáng là một hiệp đấu mới. Giữ lưng thẳng, tinh thần thép và chiến hết mình!' },
  { vibe: 'GYMER_BRO', context: 'TASK_COMPLETED', content: 'Quá cháy bro ơi! Thêm một rep hoàn hảo nữa được ghi nhận vào bảng thành tích!' },
  { vibe: 'GYMER_BRO', context: 'TASK_COMPLETED', content: 'Light weight baby! Bạn vừa xử lý gọn task này không chút do dự, tiếp tục giữ lửa nhé!' },
  { vibe: 'GYMER_BRO', context: 'TASK_COMPLETED', content: 'Đỉnh cao kỷ luật! Cứ từng bước chắc chắn như vậy thì mục tiêu nào cũng chinh phục được.' },
  { vibe: 'GYMER_BRO', context: 'ALL_DONE', content: 'Full buổi tập hoàn hảo! Hôm nay bạn đã thắng tuyệt đối, về ăn ngon và phục hồi cơ bắp thôi!' },
  { vibe: 'GYMER_BRO', context: 'ALL_DONE', content: 'Không sót một rep nào! Tự hào vỗ vai bản thân vì sự bền bỉ ngày hôm nay đi bro.' },
  { vibe: 'GYMER_BRO', context: 'ALL_DONE', content: 'Cleared toàn bộ lịch trình! Phong độ là nhất thời, kỷ luật của bạn hôm nay mới là mãi mãi.' },
  { vibe: 'GYMER_BRO', context: 'EVENING_WRAPUP', content: 'Đã đến giờ giãn cơ và tổng kết ngày! Hôm nay bạn thấy năng lượng của mình thế nào?' },
  { vibe: 'GYMER_BRO', context: 'EVENING_WRAPUP', content: 'Giấc ngủ sâu là bí quyết phục hồi tốt nhất. Tổng kết nhanh rồi lên giường nghỉ ngơi nhé!' },
  { vibe: 'GYMER_BRO', context: 'EVENING_WRAPUP', content: 'Một ngày cống hiến hết mình đã khép lại. Hít thở sâu, thả lỏng và chuẩn bị cho ngày mai mạnh mẽ hơn!' },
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
