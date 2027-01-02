# OMS Firestore Security Specification

## 1. Data Invariants
1. Only authenticated users with a verified email (`request.auth.token.email_verified == true`) can perform write operations, and only the bootstrapped admin (`rrrinas44@gmail.com`) or users holding a document in `/admins/{uid}` have Admin privileges.
2. Users can never create or update their own `/admins/{uid}` marker (except the verified bootstrapped admin claiming their own marker on first sign-in).
3. Users can never change their own `role` field in `/users/{uid}` or `/employees/{employeeId}`.
4. Employee PII (`email`, `phone`, `address`, `baseMonthlySalary`) is only readable by Admins or the owning employee (`uid == request.auth.uid` or verified matching `email`).
5. Attendance documents use deterministic IDs (`${employeeId}_${date}`) and are strictly Admin-writeable; employees can only read records where `employeeUid == request.auth.uid`.
6. Leave requests submitted by employees must start with `status == "Pending"`, have `employeeUid == request.auth.uid`, and cannot set `reviewedBy` or `adminRemarks`. Employees can only transition their own `Pending` request to `Cancelled`; only Admins can `Approve` or `Reject`.
7. Working hours and overtime approval flags are strictly Admin-writeable; employees can only read their own records.
8. Announcements are readable by signed-in users only when `published == true` (Admins read all drafts and published items) and are strictly Admin-writeable.
9. Activity logs are append-only (`update` and `delete` always denied) and readable only by Admins.
10. All document IDs match `^[a-zA-Z0-9_\-]+$` and stay within length limits. All string fields enforce bounded `.size()` limits, and timestamps enforce `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: Authenticated employee calls `setDoc('/admins/{ownUid}', { uid: ownUid, email: 'emp@test.com', ... })` → **PERMISSION_DENIED**.
2. **Role Tampering**: Employee calls `updateDoc('/users/{ownUid}', { role: 'admin', updatedAt: serverTimestamp() })` → **PERMISSION_DENIED**.
3. **Spoofed Unverified Admin Email**: Unverified token claiming `email: 'rrrinas44@gmail.com', email_verified: false` tries to list `/employees` → **PERMISSION_DENIED**.
4. **Cross-Employee PII Read**: Employee A reads `/employees/EMP-1002` belonging to Employee B → **PERMISSION_DENIED**.
5. **Salary Self-Edit**: Employee updates own `/employees/EMP-1005` modifying `baseMonthlySalary` → **PERMISSION_DENIED**.
6. **Employee Forging Attendance**: Employee calls `setDoc('/attendance/EMP-1005_2027-01-01', { status: 'Present', ... })` → **PERMISSION_DENIED**.
7. **Employee Self-Approving Leave**: Employee calls `updateDoc('/leaveRequests/LVR-500', { status: 'Approved' })` → **PERMISSION_DENIED**.
8. **Shadow Field Injection**: Employee submits leave request with unexpected field `isApprovedOverride: true` → **PERMISSION_DENIED**.
9. **Overtime Self-Approval**: Employee calls `updateDoc('/workingHours/WH-1005', { overtimeApproved: true })` → **PERMISSION_DENIED**.
10. **Unauthorized Announcement Publish**: Employee calls `setDoc('/announcements/ANN-999', { title: 'Fake Notice', ... })` → **PERMISSION_DENIED**.
11. **ID Poisoning**: Caller attempts `setDoc('/employees/' + 'a'.repeat(300), ...)` → **PERMISSION_DENIED**.
12. **Blanket List Query**: Employee calls `getDocs(collection(db, 'employees'))` without scoping to own UID/email → **PERMISSION_DENIED**.
