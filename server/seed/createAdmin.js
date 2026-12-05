import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import Admin from "../models/Admin.js";

dotenv.config();

const createAdmin = async () => {
  try {
    await connectDB();

    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL?.toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
      throw new Error("Admin environment variables are missing.");
    }

    if (password.length < 8) {
      throw new Error("Admin password must contain at least 8 characters.");
    }

    const existingAdmin = await Admin.findOne({ email });

    if (existingAdmin) {
      console.log("Administrator already exists.");
    } else {
      const hashedPassword = await bcrypt.hash(password, 12);

      await Admin.create({
        name,
        email,
        password: hashedPassword,
        role: "admin"
      });

      console.log("Administrator created successfully!");
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Admin creation failed:", error.message);
    await mongoose.connection.close();
    process.exit(1);
  }
};

createAdmin();