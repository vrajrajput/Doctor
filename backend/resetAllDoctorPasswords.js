import mongoose from "mongoose";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import doctorModel from "./models/doctorModel.js";

dotenv.config();

const resetAllDoctorPasswords = async () => {
  try {
    const MONGO_URI = process.env.MONGODB_URI;
    const NEW_COMMON_PASSWORD = process.env.DOCTOR_COMMON_PASSWORD || "Doctor@123";

    if (!MONGO_URI) {
      throw new Error("MONGODB_URI not found in .env");
    }

    if (!NEW_COMMON_PASSWORD || NEW_COMMON_PASSWORD.length < 6) {
      throw new Error("DOCTOR_COMMON_PASSWORD must be at least 6 characters");
    }

    await mongoose.connect(MONGO_URI);

    console.log("MongoDB connected");
    console.log("Connected DB Name:", mongoose.connection.name);
    console.log("Doctor collection name:", doctorModel.collection.name);

    const directCount = await mongoose.connection.db
      .collection("doctors")
      .countDocuments();

    console.log("Direct doctors collection count:", directCount);

    const modelCount = await doctorModel.countDocuments();
    console.log("doctorModel count:", modelCount);

    const sampleDoctors = await doctorModel.find({}, "_id name email").limit(3);
    console.log("Sample doctors:", sampleDoctors);

    if (!modelCount) {
      console.log("No doctors found");
      await mongoose.connection.close();
      return;
    }

    const hashedPassword = await bcrypt.hash(NEW_COMMON_PASSWORD, 10);

    const result = await doctorModel.updateMany(
      {},
      { $set: { password: hashedPassword } }
    );

    console.log("Matched:", result.matchedCount ?? result.n);
    console.log("Modified:", result.modifiedCount ?? result.nModified);
    console.log(`All doctor passwords reset successfully to: ${NEW_COMMON_PASSWORD}`);
    console.log("Stored value in DB will remain hashed.");

    await mongoose.connection.close();
    console.log("MongoDB connection closed");
  } catch (error) {
    console.error("Error resetting doctor passwords:", error.message);
    try {
      await mongoose.connection.close();
    } catch {}
    process.exit(1);
  }
};

resetAllDoctorPasswords();