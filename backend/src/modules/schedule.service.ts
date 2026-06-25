import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface SlotAvailability {
  startTime: string;
  endTime: string;
  capacity: number;
  booked: number;
  remaining: number;
  full: boolean;
}

@Injectable()
export class ScheduleService {
  constructor(private prisma: PrismaService) {}

  /** 解析某日的時段定義(套用例外 → 否則用每週班表) */
  private async slotsForDate(
    tenantId: string,
    date: Date,
  ): Promise<{ startTime: string; endTime: string; capacity: number }[]> {
    const exception = await this.prisma.scheduleException.findUnique({
      where: { tenantId_date: { tenantId, date } },
    });
    if (exception) {
      if (exception.isClosed) return []; // 公休/特休
      return (exception.slots as any[]) || [];
    }
    const weekday = date.getUTCDay();
    const templates = await this.prisma.scheduleTemplate.findMany({
      where: { tenantId, weekday, enabled: true },
      orderBy: { startTime: 'asc' },
    });
    return templates.map((t) => ({
      startTime: t.startTime,
      endTime: t.endTime,
      capacity: t.capacity,
    }));
  }

  /** 計算某日各時段剩餘名額(名額連動:扣除未取消的預約)*/
  async availability(tenantId: string, dateStr: string): Promise<SlotAvailability[]> {
    const date = new Date(`${dateStr}T00:00:00.000Z`);
    const slots = await this.slotsForDate(tenantId, date);
    if (slots.length === 0) return [];

    const bookings = await this.prisma.booking.findMany({
      where: {
        tenantId,
        bookingDate: date,
        status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
      },
      select: { startTime: true },
    });
    const bookedMap = new Map<string, number>();
    for (const b of bookings) {
      bookedMap.set(b.startTime, (bookedMap.get(b.startTime) || 0) + 1);
    }

    return slots.map((s) => {
      const booked = bookedMap.get(s.startTime) || 0;
      const remaining = Math.max(0, s.capacity - booked);
      return { ...s, booked, remaining, full: remaining <= 0 };
    });
  }

  /** 預約前驗證:時段存在且尚有名額 */
  async checkSlotBookable(tenantId: string, dateStr: string, startTime: string) {
    const slots = await this.availability(tenantId, dateStr);
    const slot = slots.find((s) => s.startTime === startTime);
    if (!slot) return { ok: false, reason: '該時段未開放預約' as string, slot: null };
    if (slot.full) return { ok: false, reason: '該時段名額已滿', slot };
    return { ok: true, reason: '', slot };
  }
}
