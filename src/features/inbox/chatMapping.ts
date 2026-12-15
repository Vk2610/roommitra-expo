import type { HistoryMessage } from './types';
import type { ChatThreadDisplayItem } from './ChatThreadScreen';
import { visitDateLabel } from '../rooms/visitValidation';
export function mapHistory(messages: HistoryMessage[], userId: string): ChatThreadDisplayItem[] {
  const items: ChatThreadDisplayItem[] = [];
  let day = '',
    previous: HistoryMessage | undefined;
  for (const m of messages) {
    const key = new Date(Date.parse(m.createdAt) + 330 * 60000).toISOString().slice(0, 10);
    if (day !== key) {
      items.push({ itemType: 'DATE_SEPARATOR', id: 'date:' + key, label: visitDateLabel(key) });
      day = key;
      previous = undefined;
    }
    const outgoing = m.senderType === 'USER' && m.senderUserId === userId;
    items.push({
      id: m.id,
      kind: m.senderType === 'SYSTEM' ? 'SYSTEM' : outgoing ? 'OUTGOING' : 'INCOMING',
      senderId: m.senderUserId ?? undefined,
      content: m.body ?? '',
      timestamp: new Date(m.createdAt).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
      }),
      status: outgoing ? (m.isRead ? 'READ' : 'SENT') : null,
      consecutive:
        previous?.senderType === 'USER' &&
        m.senderType === 'USER' &&
        previous.senderUserId === m.senderUserId,
      visitEvent:
        m.senderType === 'SYSTEM' && m.visitCard
          ? {
              heading: m.body ?? '',
              propertyTitle: m.visitCard.propertyTitle,
              locality: m.visitCard.locality,
              visitDateLabel: visitDateLabel(m.visitCard.visitDate),
              visitTimeSlot: m.visitCard.visitTimeSlot,
              status: m.visitCard.status,
            }
          : null,
    });
    previous = m;
  }
  return items;
}
