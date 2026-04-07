import { Env, UserRow } from '../../utils/customTypes';
import { USER_ROLES } from '../../utils/constant';
import { hashPassword } from '../../utils/password';

/**
 * Seed initial administrative data
 * @param env - Environment bindings
 */
export const initializeSeed = async (env: Env) => {
    const correlationId = `seed-${Date.now()}`;
    const db = env.DB;

    try {
        const adminEmail = (env.SEED_ADMIN_EMAIL || 'admin@example.com').toLowerCase().trim();
        const adminUsername = env.SEED_ADMIN_USERNAME || 'admin';
        const adminPassword = env.SEED_ADMIN_PASSWORD || 'Admin@123';

        // Check if admin user already exists
        const existingAdmin = await db
            .prepare('SELECT id FROM users WHERE email = ?')
            .bind(adminEmail)
            .first<UserRow>();

        if (existingAdmin) {
            console.info(`[${correlationId}] Admin user already exists, skipping seed.`);
            return;
        }

        // Generate UUID for admin
        const uuid = crypto.randomUUID();

        // Hash password
        const hashedPassword = await hashPassword(adminPassword);

        // Seed admin user
        const result = await db
            .prepare(`
                INSERT INTO users (
                    uuid, email, username, password, role, 
                    total_score, total_games, global_rank
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .bind(
                uuid,
                adminEmail,
                adminUsername,
                hashedPassword,
                USER_ROLES.ADMIN,
                0, 0, 0
            )
            .run();

        if (result.success) {
            console.info(`[${correlationId}] Admin user seeded successfully (${adminEmail})`);
        } else {
            console.error(`[${correlationId}] Failed to seed admin user.`);
        }
    } catch (error) {
        // Handle specific D1/SQLite errors
        if (error instanceof Error) {
            if (error.message.includes('UNIQUE constraint failed')) {
                console.info(`[${correlationId}] Admin email or username already exists, skipping seed.`);
                return;
            }
        }
        console.error(`[${correlationId}] Error seeding admin:`, error);
    }
};
