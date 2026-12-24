import { connectDB, disconnectDB } from '../config/db.js';
import { User, ROLES, USER_STATUS } from '../models/index.js';

const main = async () => {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD || '';
  const name = process.argv[4] || process.env.ADMIN_NAME || 'Brand Owner';

  if (!email || !password || password.length < 8) {
    console.error('Usage: node src/scripts/createBrandOwner.js <email> <password(min 8 chars)> [name]');
    process.exit(1);
  }

  await connectDB();
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`User ${email} already exists with role ${existing.role}.`);
    await disconnectDB();
    return;
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.BRAND_OWNER,
    status: USER_STATUS.ACTIVE,
  });

  console.log(`Created BRAND_OWNER: ${user.email} (${user._id})`);
  await disconnectDB();
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
