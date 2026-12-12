import { MongoClient } from 'mongodb';
import { getAuth } from '../lib/betterAuth.js';
import { config, validateConfig } from '../config/index.js';

async function run() {
  validateConfig();
  const targetEmail = process.argv[2]?.trim().toLowerCase();
  const client = new MongoClient(config.mongodbUri);
  await client.connect();
  const db = client.db();
  const auth = getAuth();

  console.log('--- Admin Management Tool ---');

  if (targetEmail) {
    const user = await db.collection('user').findOne({ email: targetEmail });
    if (!user) {
      console.error(`User with email "${targetEmail}" does not exist in the database.`);
      console.log(`Please create an account first at ${config.clientUrl}/register, then run this command again.`);
      await client.close();
      process.exit(1);
    }

    await db.collection('user').updateOne(
      { _id: user._id },
      { $set: { role: 'ADMIN', updatedAt: new Date() } }
    );
    console.log(`Success! User "${targetEmail}" (${user.name}) is now an ADMIN.`);
    await client.close();
    process.exit(0);
  }

  // Ensure default demo admin exists
  const defaultAdminEmail = 'admin@example.com';
  const defaultAdminPass = 'Admin@123456';
  
  const existingDefault = await db.collection('user').findOne({ email: defaultAdminEmail });
  if (!existingDefault) {
    try {
      console.log(`Creating default admin: ${defaultAdminEmail} ...`);
      await auth.api.signUpEmail({
        body: {
          name: 'System Administrator',
          email: defaultAdminEmail,
          password: defaultAdminPass,
        },
      });
      await db.collection('user').updateOne(
        { email: defaultAdminEmail },
        { $set: { role: 'ADMIN', updatedAt: new Date() } }
      );
      console.log(`Default admin created successfully!`);
      console.log(`Email: ${defaultAdminEmail}`);
      console.log(`Password: ${defaultAdminPass}`);
    } catch (err) {
      console.log(`Note creating default admin:`, err.message);
    }
  } else {
    await db.collection('user').updateOne(
      { _id: existingDefault._id },
      { $set: { role: 'ADMIN' } }
    );
    console.log(`Default admin exists: ${defaultAdminEmail} (Role: ADMIN)`);
  }

  // Also list all admin users
  const admins = await db.collection('user').find({ role: 'ADMIN' }).toArray();
  console.log('\nCurrent Admin Accounts:');
  admins.forEach((adm) => {
    console.log(` - ${adm.email} (${adm.name})`);
  });

  await client.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('Error running admin setup:', err);
  process.exit(1);
});
