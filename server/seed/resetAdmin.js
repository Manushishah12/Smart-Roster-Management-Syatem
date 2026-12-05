import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import Admin from "../models/Admin.js";
import readline from "readline";

dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = (question) => {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
};

const resetAdmin = async () => {
  try {
    await connectDB();

    const email = (await ask("Enter your admin email: ")).trim().toLowerCase();
    const password = await ask("Enter your new password: ");

    if (!email || password.length < 8) {
      throw new Error("Enter a valid email and a password of at least 8 characters.");
    }

    const admins = await Admin.find();

    if (admins.length === 0) {
      throw new Error("No administrator account exists.");
    }

    const existingEmail = await Admin.findOne({ email });

    if (existingEmail && !existingEmail._id.equals(admins[0]._id)) {
      throw new Error("This email is already assigned to another administrator.");
    }

    const admin = admins[0];

    admin.email = email;
    admin.password = await bcrypt.hash(password, 12);

    await admin.save();

    console.log("Admin email and password updated successfully!");

    await mongoose.connection.close();
    rl.close();
    process.exit(0);
  } catch (error) {
    console.error("Admin reset failed:", error.message);
    await mongoose.connection.close();
    rl.close();
    process.exit(1);
  }
};

resetAdmin();