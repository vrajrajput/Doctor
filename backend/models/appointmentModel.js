import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    docId: { type: String, required: true },
    slotDate: { type: String, required: true },
    slotTime: { type: String, required: true },
    userData: { type: Object, required: true },
    docData: { type: Object, required: true },
    amount: { type: Number, required: true },
    date: { type: Number, required: true },

    cancelled: { type: Boolean, default: false },
    payment: { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },

    status: {
        type: String,
        enum: ["pending", "confirmed", "completed", "cancelled"],
        default: "pending"
    },

    paymentExpiresAt: { type: Number, default: 0 },

    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },

    cancelledBy: {
        type: String,
        enum: ["none", "user", "doctor", "admin", "system"],
        default: "none"
    },
    cancelledAt: { type: Number, default: 0 },

    refundAmount: { type: Number, default: 0 },
    refundPercent: { type: Number, default: 0 },
    refundStatus: {
        type: String,
        enum: ["none", "not_applicable", "pending", "processed", "failed"],
        default: "none"
    },
    refundId: { type: String, default: "" },
    refundMessage: { type: String, default: "" },

    confirmationEmailSent: { type: Boolean, default: false },
    reminder24hSent: { type: Boolean, default: false },
    reminder2hSent: { type: Boolean, default: false },
    cancellationEmailSent: { type: Boolean, default: false }
});

appointmentSchema.index(
    { userId: 1, slotDate: 1, slotTime: 1, cancelled: 1 },
    { unique: true }
);

const appointmentModel =
    mongoose.models.appointment || mongoose.model("appointment", appointmentSchema);

export default appointmentModel;