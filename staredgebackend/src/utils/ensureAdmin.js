const User = require("../models/User");

// Seed (or repair) the Staredge Super Admin account on startup so the admin
// console is always reachable with the documented credentials. Credentials are
// overridable via env; defaults match the product spec.
//
// This is intentionally forceful: if an account already exists on the admin
// email, we make sure it is an active admin AND that its password matches the
// configured one — so a pre-existing (e.g. self-registered) account can't lock
// the console out. `role` is set on creation (it is immutable afterwards).
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || "staredge@gmail.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "123456";

  try {
    const existing = await User.findOne({ email }).select("+password");

    if (!existing) {
      await User.create({
        email,
        password, // hashed by the pre-save hook
        role: "admin",
        name: "Staredge Admin",
        companyName: "Staredge One",
        phone: "0000000000",
        plan: "enterprise",
        accountStatus: "active",
        verificationStatus: "approved",
      });
      console.log(`[admin] seeded Super Admin: ${email} (password: ${password})`);
      return;
    }

    let changed = false;

    // Ensure it's an active admin.
    if (existing.role !== "admin") {
      // role is immutable, so a normal update won't stick — rewrite via the raw
      // collection to force the elevation.
      await User.collection.updateOne({ _id: existing._id }, { $set: { role: "admin" } });
      changed = true;
    }
    if (existing.accountStatus !== "active") {
      existing.accountStatus = "active";
      changed = true;
    }

    // Guarantee the documented password works.
    const passwordOk = await existing.comparePassword(password);
    if (!passwordOk) {
      existing.password = password; // pre-save hook re-hashes
      existing.refreshToken = null;
      changed = true;
    }

    if (changed) {
      await existing.save({ validateBeforeSave: false });
      console.log(`[admin] repaired Super Admin: ${email} (password ensured)`);
    } else {
      console.log(`[admin] Super Admin ready: ${email}`);
    }
  } catch (err) {
    console.error("[admin] ensureAdmin failed:", err.message);
  }
}

// Allow running standalone:  node src/utils/ensureAdmin.js   (or `npm run seed:admin`)
if (require.main === module) {
  require("dotenv").config();
  const connectDB = require("../config/db");
  connectDB()
    .then(ensureAdmin)
    .then(() => {
      console.log("[admin] done");
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { ensureAdmin };
