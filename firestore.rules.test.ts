export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'users' | 'students' | 'authorized_teachers' | 'admins';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated list on /students',
    collection: 'students',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { auth: null },
  },
  {
    id: 2,
    name: 'Unverified email spoofing bootstrapped admin',
    collection: 'students',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { auth: { uid: 'spoof', email: 'ysamiksha2007@gmail.com', email_verified: false } },
  },
  {
    id: 3,
    name: 'Self-assigned teacher role on user signup',
    collection: 'users',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'u1', email: 'hacker@edu.com', name: 'Hacker', role: 'teacher' },
  },
  {
    id: 4,
    name: 'Role escalation via user profile update',
    collection: 'users',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { role: 'teacher' },
  },
  {
    id: 5,
    name: 'Student reading another student marksheet (get)',
    collection: 'students',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { viewerEmail: 'alice@edu.com', targetStudentEmail: 'bob@edu.com' },
  },
  {
    id: 6,
    name: 'Student performing unfiltered list query on /students',
    collection: 'students',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { viewerEmail: 'alice@edu.com', queryScope: 'all' },
  },
  {
    id: 7,
    name: 'Student updating own marks',
    collection: 'students',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { totalMarks: 900, percentage: 100, grade: 'A+', result: 'Pass' },
  },
  {
    id: 8,
    name: 'Ghost field injection on student result create',
    collection: 'students',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'std_999', ghostAdminOverride: true },
  },
  {
    id: 9,
    name: 'createdBy UID spoofing by teacher',
    collection: 'students',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdBy: 'other_teacher_uid' },
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering on update',
    collection: 'students',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 11,
    name: 'Client-forged timestamp on create',
    collection: 'users',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '1999-01-01T00:00:00Z', updatedAt: '1999-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Oversized document ID and unbounded subjects array (>15)',
    collection: 'students',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { id: 'x'.repeat(200), subjectsCount: 25 },
  },
];
