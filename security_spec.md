# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Role Isolation (RBAC)**:
   - Only verified teachers (`role == 'teacher'` via admin/authorized_teachers) and the bootstrapped admin (`ysamiksha2007@gmail.com` with `email_verified == true`) can create, update, or delete records in `/students/{studentId}`.
   - Students (`role == 'student'`) can ONLY read (`get` and `list`) `/students/{studentId}` documents where `studentEmail == request.auth.token.email.lower()` or `studentUid == request.auth.uid`. They can NEVER view other students' records or write to `/students`.
2. **Prevent Self-Assigned Roles**:
   - Users registering in `/users/{userId}` cannot self-assign `role: 'teacher'` unless they are the bootstrapped admin or their lowercase email exists in `/authorized_teachers/{teacherId}`.
   - Users updating their own `/users/{userId}` profile cannot alter `role`, `uid`, `email`, or `createdAt`.
3. **Verified Identity & Temporal Integrity**:
   - All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
   - `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Schema & Bounds Integrity**:
   - Every document ID must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
   - `subjects` array is strictly bounded between `1` and `15` items and validated at index `0`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Anonymous/null `request.auth` attempting to list `/students` or create `/users/u1`.
2. **Unverified Email Spoof**: User with `email: 'ysamiksha2007@gmail.com'` and `email_verified: false` attempting admin write.
3. **Privilege Escalation on Create**: Student creating `/users/{uid}` with `role: 'teacher'` when not in `/authorized_teachers`.
4. **Privilege Escalation on Update**: Student updating `/users/{uid}` to change `role` from `'student'` to `'teacher'`.
5. **Cross-Student Snooping (Get)**: Student A (`alice@edu.com`) calling `get(/students/bob_doc)` where `studentEmail == 'bob@edu.com'`.
6. **Cross-Student Snooping (List)**: Student A running unbounded `collection('students')` list query without matching `studentEmail`.
7. **Student Write Tampering**: Student attempting `create`, `update`, or `delete` on their own `/students/{studentId}` result document.
8. **Shadow/Ghost Field Injection**: Teacher creating `/students/{id}` with an extra unallowed field `isVerifiedByDean: true`.
9. **Identity Spoofing on Create**: Teacher creating `/students/{id}` with `createdBy` set to another teacher's UID.
10. **Immutable Field Mutation**: Teacher updating `/students/{id}` while modifying `createdAt` or `createdBy`.
11. **Timestamp Forgery**: Client passing a hardcoded past/future `Date` instead of `serverTimestamp()` (`request.time`) for `createdAt`/`updatedAt`.
12. **Resource Poisoning / Unbounded Array**: Creating `/students/{id}` with a 200-char document ID or `subjects` array with `> 15` items or `name` > `150` chars.
