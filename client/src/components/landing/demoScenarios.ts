import type { Profession } from '../../types/models';

export const DEMO_COMPANIONS = ['Minh', 'Chuyên sâu', 'Trực tuyến'] as const;

export interface DemoScenario {
  id: string;
  profession: Profession;
  command: string;
  roleLabel: string;
  tasks: Array<{
    title: string;
    time: string;
    tag: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
  }>;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'clinic',
    profession: 'HEALTHCARE',
    command: 'Sáng khám bệnh, chiều họp, tối nghỉ ngơi',
    roleLabel: 'Bác sĩ / Y tế',
    tasks: [
      { title: 'Khám lâm sàng & Giao ban sáng', time: '08:00', tag: 'Lâm sàng', priority: 'HIGH' },
      { title: 'Hội chẩn & Họp chuyên môn khoa', time: '14:00', tag: 'Hội chẩn', priority: 'MEDIUM' },
      { title: 'Thư giãn & Phục hồi sau ca trực', time: '19:30', tag: 'Nghỉ ngơi', priority: 'LOW' },
    ],
  },
  {
    id: 'work',
    profession: 'BUSINESS_BA',
    command: 'Sáng tập trung việc khó, chiều trao đổi team, tối đọc sách',
    roleLabel: 'Công sở / Chuyên môn',
    tasks: [
      { title: 'Xử lý đầu việc trọng tâm giờ vàng', time: '09:00', tag: 'Giờ vàng', priority: 'HIGH' },
      { title: 'Họp đồng bộ tiến độ với nhóm', time: '14:30', tag: 'Phối hợp', priority: 'MEDIUM' },
      { title: 'Đọc sách & Tổng kết ngày nhẹ nhàng', time: '20:00', tag: 'Cá nhân', priority: 'LOW' },
    ],
  },
  {
    id: 'study',
    profession: 'STUDENT',
    command: 'Sáng ôn thi, chiều làm đồ án, tối chạy bộ',
    roleLabel: 'Sinh viên / Học tập',
    tasks: [
      { title: '2 phiên Pomodoro ôn đề trọng tâm', time: '08:30', tag: 'Ôn thi', priority: 'HIGH' },
      { title: 'Hoàn thiện báo cáo đồ án nhóm', time: '14:00', tag: 'Deadline', priority: 'HIGH' },
      { title: 'Chạy bộ nhẹ 25 phút giữ sức', time: '18:00', tag: 'Sức khỏe', priority: 'LOW' },
    ],
  },
];
