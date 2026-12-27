import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { employees, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim().toLowerCase();
  const now = new Date().toISOString();
  const fallbackName = (displayName || cleanEmail.split('@')[0] || 'ERP User').trim();
  const usernameBase = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || `user_${cleanUid.slice(0, 6)}`;

  try {
    // Check if an account already exists by Firebase UID
    const byUid = await db.select().from(users).where(eq(users.uid, cleanUid)).limit(1);
    if (byUid[0]) {
      const updated = await db
        .update(users)
        .set({
          email: cleanEmail,
          lastLoginAt: now,
          lastActiveAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, byUid[0].id))
        .returning();
      return updated[0];
    }

    // Check if a pre-existing ERP user matches by email and safely link Firebase UID
    const byEmail = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${cleanEmail}`)
      .limit(1);

    if (byEmail[0]) {
      const linked = await db
        .update(users)
        .set({
          uid: cleanUid,
          lastLoginAt: now,
          lastActiveAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return linked[0];
    }

    // Ensure unique username before upserting on uid
    const existingUsername = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`LOWER(${users.username}) = ${usernameBase.toLowerCase()}`)
      .limit(1);
    const uniqueUsername = existingUsername[0]
      ? `${usernameBase}_${cleanUid.slice(0, 4)}`
      : usernameBase;

    const newUserId = `USR-FB-${cleanUid.slice(0, 12)}`;
    const empCode = `EMP-${cleanUid.slice(0, 5).toUpperCase()}`;

    const inserted = await db
      .insert(users)
      .values({
        id: newUserId,
        uid: cleanUid,
        username: uniqueUsername,
        email: cleanEmail,
        fullName: fallbackName,
        passwordSalt: '',
        passwordHash: '',
        roleId: 'ROLE-EMPLOYEE',
        roleName: 'Employee',
        organization: "SAM'S Solution India",
        city: 'Mumbai',
        phone: '',
        empCode,
        status: 'Active',
        accountCompleted: 1,
        isSuperAdmin: 0,
        lastLoginAt: now,
        lastActiveAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          lastLoginAt: now,
          lastActiveAt: now,
          updatedAt: now,
        },
      })
      .returning();

    const userRow = inserted[0];
    if (userRow) {
      await db
        .insert(employees)
        .values({
          id: `EMPREC-${userRow.id}`,
          userId: userRow.id,
          employeeId: userRow.empCode || empCode,
          fullName: userRow.fullName,
          email: userRow.email,
          phone: userRow.phone || '',
          department: 'Site Operations',
          designation: userRow.roleName || 'Employee',
          assignedProjectId: 'PRJ-MUM-WORLI-200',
          assignedProjectName: 'Worli Crest Residence Tower',
          assignedSite: 'Worli Sea Face Site · Zone A',
          roleId: userRow.roleId,
          status: 'Active',
          joiningDate: now.slice(0, 10),
          lastLoginAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }

    return userRow;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUsers() {
  try {
    return await db.select().from(users);
  } catch (error) {
    console.error('Database query failed in getUsers:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
