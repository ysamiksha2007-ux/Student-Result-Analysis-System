import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App, Firestore (with provisioned databaseId), and Auth
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ysamiksha2007@gmail.com';
const PORTAL_VIEW_KEY = 'sras_portal_view_mode';
const PENDING_SIGNUP_KEY = 'sras_pending_signup_profile';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client is offline.');
    }
  }
}
testConnection();

export function emailToDocId(email: string): string {
  return (email || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function sanitizeDocId(raw: string): string {
  const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 120) || `std_${Date.now()}`;
}

export interface UserProfileData {
  uid: string;
  email: string;
  name: string;
  role: 'teacher' | 'student';
  rollNo?: string;
  department?: string;
  className?: string;
  semester?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectRecord {
  code?: string;
  name: string;
  type?: string;
  marks: number;
  maxMarks?: number;
}

export interface StudentRecord {
  id: string;
  rollNo: string;
  name: string;
  studentEmail: string;
  studentUid?: string;
  className: string;
  academicYear: string;
  semester: string;
  subjects: SubjectRecord[];
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  result: string;
  dateAdded: string;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuthSessionState {
  ready: boolean;
  authenticated: boolean;
  emailVerified: boolean;
  user: User | null;
  profile: UserProfileData | null;
  firestoreRole: 'teacher' | 'student' | null;
  activeRole: 'teacher' | 'student' | null;
  isBootstrappedAdmin: boolean;
}

let currentSession: AuthSessionState = {
  ready: false,
  authenticated: false,
  emailVerified: false,
  user: null,
  profile: null,
  firestoreRole: null,
  activeRole: null,
  isBootstrappedAdmin: false,
};

let cachedStudents: StudentRecord[] = [];
let studentsLoaded = false;

let authInitResolve: ((state: AuthSessionState) => void) | null = null;
const authInitPromise = new Promise<AuthSessionState>((resolve) => {
  authInitResolve = resolve;
});

export function waitForAuthInit(): Promise<AuthSessionState> {
  if (currentSession.ready) return Promise.resolve(currentSession);
  return authInitPromise;
}

export function getAuthSession(): AuthSessionState {
  return currentSession;
}

export function getCachedStudents(): StudentRecord[] {
  return cachedStudents;
}

export function areStudentsLoaded(): boolean {
  return studentsLoaded;
}

async function checkIsAuthorizedTeacher(user: User): Promise<boolean> {
  const emailLower = (user.email || '').trim().toLowerCase();
  if (!emailLower || !user.emailVerified) return false;
  if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) return true;

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) return true;
  } catch {
    // Ignore permission error if not admin
  }

  try {
    const authTeacherId = emailToDocId(emailLower);
    const teacherSnap = await getDoc(doc(db, 'authorized_teachers', authTeacherId));
    if (teacherSnap.exists()) return true;
  } catch {
    // Ignore permission error if not in allowlist
  }

  return false;
}

async function syncUserProfile(
  user: User,
  intendedRole?: 'teacher' | 'student',
  extra?: Partial<UserProfileData>
): Promise<{ profile: UserProfileData | null; errorCode?: string }> {
  const emailLower = (user.email || '').trim().toLowerCase();
  if (!user.emailVerified) {
    return { profile: null, errorCode: 'EMAIL_NOT_VERIFIED' };
  }

  const userDocPath = `users/${user.uid}`;
  let existingProfile: UserProfileData | null = null;

  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      existingProfile = snap.data() as UserProfileData;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userDocPath);
  }

  const isAuthTeacher = await checkIsAuthorizedTeacher(user);

  // Recover pending signup details saved before email verification
  let pendingData: Partial<UserProfileData> = {};
  try {
    const rawPending = localStorage.getItem(PENDING_SIGNUP_KEY);
    if (rawPending) {
      const parsed = JSON.parse(rawPending);
      if (parsed && (parsed.email || '').toLowerCase() === emailLower) {
        pendingData = parsed;
      }
    }
  } catch {
    // ignore
  }

  const mergedExtra = { ...pendingData, ...extra };

  if (!existingProfile) {
    // Create profile strictly enforcing role rules
    if (intendedRole === 'teacher' && !isAuthTeacher) {
      return { profile: null, errorCode: 'TEACHER_NOT_AUTHORIZED' };
    }

    const assignedRole: 'teacher' | 'student' = isAuthTeacher ? 'teacher' : 'student';
    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      email: emailLower,
      name: (mergedExtra.name || user.displayName || emailLower.split('@')[0] || 'User').slice(0, 120),
      role: assignedRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (mergedExtra.rollNo) newProfile.rollNo = String(mergedExtra.rollNo).trim().slice(0, 64);
    if (mergedExtra.department) newProfile.department = String(mergedExtra.department).trim().slice(0, 120);
    if (mergedExtra.className) newProfile.className = String(mergedExtra.className).trim().slice(0, 120);
    if (mergedExtra.semester) newProfile.semester = String(mergedExtra.semester).trim().slice(0, 40);

    try {
      await setDoc(doc(db, 'users', user.uid), newProfile);
      localStorage.removeItem(PENDING_SIGNUP_KEY);
      existingProfile = {
        uid: user.uid,
        email: emailLower,
        name: newProfile.name as string,
        role: assignedRole,
        rollNo: newProfile.rollNo as string | undefined,
        department: newProfile.department as string | undefined,
        className: newProfile.className as string | undefined,
        semester: newProfile.semester as string | undefined,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userDocPath);
    }
  } else {
    // Upgrade existing student profile to teacher ONLY if authorized in Firestore
    if (isAuthTeacher && existingProfile.role !== 'teacher') {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          role: 'teacher',
          updatedAt: serverTimestamp(),
        });
        existingProfile.role = 'teacher';
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userDocPath);
      }
    }

    if (intendedRole === 'teacher' && existingProfile.role !== 'teacher') {
      return { profile: existingProfile, errorCode: 'TEACHER_NOT_AUTHORIZED' };
    }

    localStorage.removeItem(PENDING_SIGNUP_KEY);
  }

  return { profile: existingProfile };
}

function computeActiveRole(firestoreRole: 'teacher' | 'student'): 'teacher' | 'student' {
  if (firestoreRole !== 'teacher') {
    // Students can NEVER elevate to teacher view
    localStorage.removeItem(PORTAL_VIEW_KEY);
    return 'student';
  }
  const preferredView = localStorage.getItem(PORTAL_VIEW_KEY);
  return preferredView === 'student' ? 'student' : 'teacher';
}

export async function loadStudentsFromFirestore(): Promise<StudentRecord[]> {
  if (!currentSession.authenticated || !currentSession.emailVerified || !currentSession.user) {
    cachedStudents = [];
    studentsLoaded = true;
    return [];
  }

  const path = 'students';
  try {
    const emailLower = (currentSession.user.email || '').trim().toLowerCase();
    const isTeacherActive = currentSession.activeRole === 'teacher' && currentSession.firestoreRole === 'teacher';

    const q = isTeacherActive
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('studentEmail', '==', emailLower), limit(50));

    const snapshot = await getDocs(q);
    const items: StudentRecord[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as StudentRecord);
    });

    cachedStudents = items;
    studentsLoaded = true;
    window.dispatchEvent(new CustomEvent('studentsUpdated', { detail: { students: items } }));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStudentToFirestore(
  studentInput: Omit<StudentRecord, 'createdBy' | 'createdAt' | 'updatedAt'>,
  isEdit: boolean = false,
  skipReload: boolean = false
): Promise<StudentRecord> {
  if (!currentSession.user || !currentSession.emailVerified) {
    throw new Error('Please sign in with a verified account.');
  }
  if (currentSession.firestoreRole !== 'teacher') {
    throw new Error('Access Denied: Only Teachers can create or edit student records.');
  }

  const docId = sanitizeDocId(studentInput.id || studentInput.rollNo);
  const path = `students/${docId}`;
  const cleanEmail = (studentInput.studentEmail || '').trim().toLowerCase();

  const subjects = (studentInput.subjects || []).slice(0, 15).map((sub) => ({
    code: String(sub.code || 'SUB').slice(0, 32),
    name: String(sub.name || 'Subject').slice(0, 150),
    type: sub.type === 'Practical' ? 'Practical' : 'Theory',
    marks: Number(sub.marks) || 0,
    maxMarks: Number(sub.maxMarks) || 100,
  }));

  if (subjects.length === 0) {
    throw new Error('At least one subject is required.');
  }

  try {
    const existingSnap = await getDoc(doc(db, 'students', docId));
    if (existingSnap.exists() && isEdit) {
      const updatePayload: Record<string, unknown> = {
        rollNo: String(studentInput.rollNo).trim().slice(0, 64),
        name: String(studentInput.name).trim().slice(0, 120),
        studentEmail: cleanEmail.slice(0, 200),
        className: String(studentInput.className).trim().slice(0, 120),
        academicYear: String(studentInput.academicYear).trim().slice(0, 40),
        semester: String(studentInput.semester).trim().slice(0, 40),
        subjects,
        totalMarks: Number(studentInput.totalMarks) || 0,
        maxMarks: Number(studentInput.maxMarks) || 100,
        percentage: Number(studentInput.percentage) || 0,
        grade: studentInput.grade,
        result: studentInput.result,
        dateAdded: String(studentInput.dateAdded || new Date().toISOString().split('T')[0]).slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (studentInput.studentUid) {
        updatePayload.studentUid = String(studentInput.studentUid).slice(0, 128);
      }

      await updateDoc(doc(db, 'students', docId), updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: docId,
        rollNo: String(studentInput.rollNo).trim().slice(0, 64),
        name: String(studentInput.name).trim().slice(0, 120),
        studentEmail: cleanEmail.slice(0, 200),
        className: String(studentInput.className).trim().slice(0, 120),
        academicYear: String(studentInput.academicYear).trim().slice(0, 40),
        semester: String(studentInput.semester).trim().slice(0, 40),
        subjects,
        totalMarks: Number(studentInput.totalMarks) || 0,
        maxMarks: Number(studentInput.maxMarks) || 100,
        percentage: Number(studentInput.percentage) || 0,
        grade: studentInput.grade,
        result: studentInput.result,
        dateAdded: String(studentInput.dateAdded || new Date().toISOString().split('T')[0]).slice(0, 40),
        createdBy: currentSession.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (studentInput.studentUid) {
        createPayload.studentUid = String(studentInput.studentUid).slice(0, 128);
      }

      await setDoc(doc(db, 'students', docId), createPayload);
    }

    if (!skipReload) {
      await loadStudentsFromFirestore();
    }
    return { ...studentInput, id: docId, studentEmail: cleanEmail };
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteStudentFromFirestore(studentId: string): Promise<void> {
  if (!currentSession.user || currentSession.firestoreRole !== 'teacher') {
    throw new Error('Access Denied: Only Teachers can delete student records.');
  }
  const docId = sanitizeDocId(studentId);
  const path = `students/${docId}`;
  try {
    await deleteDoc(doc(db, 'students', docId));
    await loadStudentsFromFirestore();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedSampleStudentsToFirestore(sampleList: StudentRecord[]): Promise<void> {
  if (!currentSession.user || currentSession.firestoreRole !== 'teacher') {
    throw new Error('Access Denied: Only Teachers can load sample records.');
  }
  const limited = sampleList.slice(0, 25);
  for (const s of limited) {
    await saveStudentToFirestore(s, false, true);
  }
  await loadStudentsFromFirestore();
}

export async function authorizeTeacherEmail(email: string, name: string, department: string = 'Computer Science'): Promise<void> {
  if (!currentSession.user || currentSession.firestoreRole !== 'teacher') {
    throw new Error('Only Teachers/Admins can authorize new faculty accounts.');
  }
  const cleanEmail = email.trim().toLowerCase();
  const docId = emailToDocId(cleanEmail);
  const path = `authorized_teachers/${docId}`;

  try {
    await setDoc(doc(db, 'authorized_teachers', docId), {
      email: cleanEmail.slice(0, 200),
      name: (name || cleanEmail.split('@')[0]).trim().slice(0, 120),
      department: department.trim().slice(0, 120),
      addedBy: currentSession.user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listAuthorizedTeachers(): Promise<Array<{ id: string; email: string; name: string; department?: string }>> {
  if (!currentSession.user || !currentSession.isBootstrappedAdmin) {
    return [];
  }
  const path = 'authorized_teachers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const list: Array<{ id: string; email: string; name: string; department?: string }> = [];
    snap.forEach((d) => {
      const data = d.data();
      list.push({
        id: d.id,
        email: data.email,
        name: data.name,
        department: data.department,
      });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function removeAuthorizedTeacher(teacherDocId: string): Promise<void> {
  if (!currentSession.user || currentSession.firestoreRole !== 'teacher') {
    throw new Error('Only Teachers/Admins can remove authorized faculty.');
  }
  const path = `authorized_teachers/${teacherDocId}`;
  try {
    await deleteDoc(doc(db, 'authorized_teachers', teacherDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// AUTHENTICATION ACTIONS
// ==========================================

export async function signInWithGoogleRole(
  intendedRole: 'teacher' | 'student',
  extra?: Partial<UserProfileData>
): Promise<{ ok: boolean; errorCode?: string; message?: string }> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const user = cred.user;

    const { profile, errorCode } = await syncUserProfile(user, intendedRole, extra);
    if (errorCode === 'TEACHER_NOT_AUTHORIZED') {
      await signOut(auth);
      return {
        ok: false,
        errorCode,
        message: `Account (${user.email}) is not authorized for Teacher access. Ask the primary administrator (${BOOTSTRAPPED_ADMIN_EMAIL}) to authorize your email, or switch to the Student Portal.`,
      };
    }

    if (!profile) {
      return { ok: false, errorCode: 'PROFILE_ERROR', message: 'Unable to load user profile.' };
    }

    localStorage.setItem(PORTAL_VIEW_KEY, intendedRole === 'student' ? 'student' : profile.role);
    await refreshAuthSession(user);
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, errorCode: code, message: 'Google sign-in popup was closed.' };
    }
    return {
      ok: false,
      errorCode: code,
      message: err instanceof Error ? err.message : 'Google sign-in failed.',
    };
  }
}

export async function signInWithEmailRole(
  email: string,
  password: string,
  intendedRole: 'teacher' | 'student'
): Promise<{ ok: boolean; errorCode?: string; message?: string }> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const user = cred.user;

    if (!user.emailVerified) {
      await refreshAuthSession(user);
      return {
        ok: false,
        errorCode: 'EMAIL_NOT_VERIFIED',
        message: `Please verify your email (${user.email}) before accessing your portal. Check your inbox for the verification link.`,
      };
    }

    const { profile, errorCode } = await syncUserProfile(user, intendedRole);
    if (errorCode === 'TEACHER_NOT_AUTHORIZED') {
      await signOut(auth);
      return {
        ok: false,
        errorCode,
        message: `This account (${user.email}) is registered as a Student or not authorized for Teacher access. Please use Student Login.`,
      };
    }

    if (!profile) {
      return { ok: false, errorCode: 'PROFILE_ERROR', message: 'Could not load user profile.' };
    }

    localStorage.setItem(PORTAL_VIEW_KEY, intendedRole === 'student' ? 'student' : profile.role);
    await refreshAuthSession(user);
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return {
        ok: false,
        errorCode: code,
        message: 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it or use Google Sign-In.',
      };
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return { ok: false, errorCode: code, message: 'Invalid email or password. Try again or use Forgot Password.' };
    }
    return {
      ok: false,
      errorCode: code,
      message: err instanceof Error ? err.message : 'Sign in failed.',
    };
  }
}

export async function signUpWithEmailRole(params: {
  email: string;
  password: string;
  name: string;
  role: 'teacher' | 'student';
  rollNo?: string;
  department?: string;
  className?: string;
  semester?: string;
}): Promise<{ ok: boolean; errorCode?: string; message?: string; needsVerification?: boolean }> {
  try {
    const cleanEmail = params.email.trim().toLowerCase();
    localStorage.setItem(
      PENDING_SIGNUP_KEY,
      JSON.stringify({
        email: cleanEmail,
        name: params.name.trim(),
        role: params.role,
        rollNo: params.rollNo || '',
        department: params.department || '',
        className: params.className || '',
        semester: params.semester || '',
      })
    );

    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    const user = cred.user;
    await updateProfile(user, { displayName: params.name.trim() });

    await sendEmailVerification(user);
    await refreshAuthSession(user);

    return {
      ok: true,
      needsVerification: true,
      message: `Account created! A verification email has been sent to ${cleanEmail}. Please verify your email and click "I've Verified — Continue" below.`,
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return {
        ok: false,
        errorCode: code,
        message: 'Email/Password sign-up is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it or sign up with Google.',
      };
    }
    if (code === 'auth/email-already-in-use') {
      return { ok: false, errorCode: code, message: 'An account with this email already exists. Please Log In or use Forgot Password.' };
    }
    if (code === 'auth/weak-password') {
      return { ok: false, errorCode: code, message: 'Password must be at least 6 characters.' };
    }
    return {
      ok: false,
      errorCode: code,
      message: err instanceof Error ? err.message : 'Sign up failed.',
    };
  }
}

export async function sendResetPasswordEmail(email: string): Promise<{ ok: boolean; message: string }> {
  const cleanEmail = (email || '').trim();
  if (!cleanEmail) {
    return { ok: false, message: 'Please enter your registered email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      ok: true,
      message: `Password reset link sent to ${cleanEmail}. Check your inbox (and spam folder) to set a new password.`,
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/user-not-found') {
      return { ok: false, message: 'No account found with that email address.' };
    }
    if (code === 'auth/invalid-email') {
      return { ok: false, message: 'Please enter a valid email address.' };
    }
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not send password reset email.',
    };
  }
}

export async function resendVerification(): Promise<{ ok: boolean; message: string }> {
  if (!auth.currentUser) {
    return { ok: false, message: 'No active signed-in user.' };
  }
  try {
    await sendEmailVerification(auth.currentUser);
    return { ok: true, message: `Verification link re-sent to ${auth.currentUser.email}.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Failed to resend verification email.' };
  }
}

export async function reloadAndCheckVerification(intendedRole: 'teacher' | 'student'): Promise<{ ok: boolean; errorCode?: string; message?: string }> {
  if (!auth.currentUser) return { ok: false, message: 'Please sign in first.' };
  await auth.currentUser.reload();
  const user = auth.currentUser;
  if (!user.emailVerified) {
    return { ok: false, errorCode: 'EMAIL_NOT_VERIFIED', message: 'Email is still not verified. Please click the link in your inbox first.' };
  }
  const { profile, errorCode } = await syncUserProfile(user, intendedRole);
  if (errorCode === 'TEACHER_NOT_AUTHORIZED') {
    await signOut(auth);
    return {
      ok: false,
      errorCode,
      message: `Email verified, but ${user.email} is not authorized for Teacher access. Contact ${BOOTSTRAPPED_ADMIN_EMAIL} or sign in to the Student Portal.`,
    };
  }
  if (!profile) {
    return { ok: false, message: 'Could not sync user profile.' };
  }
  localStorage.setItem(PORTAL_VIEW_KEY, intendedRole === 'student' ? 'student' : profile.role);
  await refreshAuthSession(user);
  return { ok: true };
}

export async function signOutFirebase(): Promise<void> {
  localStorage.removeItem(PORTAL_VIEW_KEY);
  cachedStudents = [];
  studentsLoaded = false;
  await signOut(auth);
}

export function switchPortalView(targetRole: 'teacher' | 'student'): void {
  if (targetRole === 'teacher' && currentSession.firestoreRole !== 'teacher') {
    // Student cannot switch to teacher directly without signing into teacher account
    signOutFirebase().then(() => {
      window.location.href = 'login.html?role=teacher';
    });
    return;
  }
  if (currentSession.firestoreRole === 'teacher') {
    localStorage.setItem(PORTAL_VIEW_KEY, targetRole);
    window.location.reload();
  }
}

async function refreshAuthSession(user: User | null): Promise<void> {
  if (!user) {
    currentSession = {
      ready: true,
      authenticated: false,
      emailVerified: false,
      user: null,
      profile: null,
      firestoreRole: null,
      activeRole: null,
      isBootstrappedAdmin: false,
    };
    cachedStudents = [];
    studentsLoaded = true;
    window.dispatchEvent(new CustomEvent('firebaseAuthChanged', { detail: currentSession }));
    if (authInitResolve) {
      authInitResolve(currentSession);
      authInitResolve = null;
    }
    return;
  }

  const emailLower = (user.email || '').trim().toLowerCase();
  const isBootstrapped = Boolean(user.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL);

  if (!user.emailVerified) {
    currentSession = {
      ready: true,
      authenticated: true,
      emailVerified: false,
      user,
      profile: null,
      firestoreRole: null,
      activeRole: null,
      isBootstrappedAdmin: false,
    };
    cachedStudents = [];
    studentsLoaded = true;
    window.dispatchEvent(new CustomEvent('firebaseAuthChanged', { detail: currentSession }));
    if (authInitResolve) {
      authInitResolve(currentSession);
      authInitResolve = null;
    }
    return;
  }

  try {
    const { profile } = await syncUserProfile(user);
    const firestoreRole = profile?.role || (isBootstrapped ? 'teacher' : 'student');
    const activeRole = computeActiveRole(firestoreRole);

    currentSession = {
      ready: true,
      authenticated: true,
      emailVerified: true,
      user,
      profile,
      firestoreRole,
      activeRole,
      isBootstrappedAdmin: isBootstrapped,
    };

    await loadStudentsFromFirestore();
  } catch (err) {
    console.error('Error initializing auth session:', err);
    currentSession = {
      ready: true,
      authenticated: true,
      emailVerified: user.emailVerified,
      user,
      profile: null,
      firestoreRole: isBootstrapped ? 'teacher' : 'student',
      activeRole: isBootstrapped ? 'teacher' : 'student',
      isBootstrappedAdmin: isBootstrapped,
    };
    studentsLoaded = true;
  }

  window.dispatchEvent(new CustomEvent('firebaseAuthChanged', { detail: currentSession }));
  if (authInitResolve) {
    authInitResolve(currentSession);
    authInitResolve = null;
  }
}

// Subscribe to Firebase Auth state changes
onAuthStateChanged(auth, (user) => {
  refreshAuthSession(user);
});

// Expose Firebase service on window for multi-page HTML/JS integration
const firebaseBridge = {
  db,
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  waitForAuthInit,
  getAuthSession,
  getCachedStudents,
  areStudentsLoaded,
  loadStudentsFromFirestore,
  saveStudentToFirestore,
  deleteStudentFromFirestore,
  seedSampleStudentsToFirestore,
  authorizeTeacherEmail,
  listAuthorizedTeachers,
  removeAuthorizedTeacher,
  signInWithGoogleRole,
  signInWithEmailRole,
  signUpWithEmailRole,
  sendResetPasswordEmail,
  resendVerification,
  reloadAndCheckVerification,
  signOutFirebase,
  switchPortalView,
};

(window as unknown as { firebaseBridge: typeof firebaseBridge }).firebaseBridge = firebaseBridge;
