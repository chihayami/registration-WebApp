export interface Practice {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  target: string;
  capacity: number;
  registeredCount: number;
  status: string; // 付加情報としてステータスも返す
}

export interface Grade {
  name: string;
}

export interface UserPayload {
  lastName: string;
  firstName: string;
  grade: string;
}

export interface SelectionPayload {
  practiceId: string;
  needKey: boolean;
  needWatch: boolean;
}

export interface RegistrationPayload {
  user: UserPayload;
  selections: SelectionPayload[];
}

export interface RegistrationResult {
  success: boolean;
}

export interface Venue {
  name: string;
}

export interface NewPracticePayload {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  target: string;
  capacity: number;
}

export interface UserRegistration {
  rowIndex: number;
  practice: Practice | undefined;
}

export interface PracticeResult {
  practice: Practice;
  participants: { lastName: string; firstName: string; grade: string; isKey: boolean; isWatch: boolean }[];
}
