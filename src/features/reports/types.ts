export type ReportTargetType = 'ROOM_LISTING' | 'MESS_LISTING' | 'REVIEW';

export type ReportReason =
  | 'FAKE_LISTING'
  | 'INCORRECT_INFO'
  | 'NO_LONGER_AVAILABLE'
  | 'ABUSIVE_REVIEW'
  | 'MISLEADING';

export interface ReportReasonOption {
  value: ReportReason;
  label: string;
  description: string;
}

export const REPORT_REASON_OPTIONS: ReportReasonOption[] = [
  {
    value: 'FAKE_LISTING',
    label: 'Fake Listing',
    description: 'Listing appears fabricated or fraudulent',
  },
  {
    value: 'INCORRECT_INFO',
    label: 'Incorrect Information',
    description: 'Price, timings, address or photos are inaccurate',
  },
  {
    value: 'NO_LONGER_AVAILABLE',
    label: 'No Longer Available',
    description: 'Property or listing is no longer vacant or active',
  },
  {
    value: 'ABUSIVE_REVIEW',
    label: 'Abusive Review',
    description: 'Review contains abusive, hateful or harassing language',
  },
  {
    value: 'MISLEADING',
    label: 'Misleading',
    description: 'Content or claims are deceptive or misleading',
  },
];

export const MAX_REPORT_DETAILS_LENGTH = 1000;

export type ReportStatus = 'OPEN' | 'REVIEWED' | 'ACTIONED';

export interface ReportRecord {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  status: ReportStatus;
  createdAt: string;
}

export interface ReportReviewContext {
  targetType: 'ROOM' | 'MESS';
  targetId: string;
}

export interface SubmitReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string | null;
}
