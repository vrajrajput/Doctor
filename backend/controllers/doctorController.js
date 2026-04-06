import doctorModel from "../models/doctorModel.js";
import userModel from "../models/userModel.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import appointmentModel from "../models/appointmentModel.js";
import validator from "validator";
import Razorpay from "razorpay";

const razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

const processDoctorFullRefund = async (appointmentData) => {
    if (!appointmentData.payment) {
        return {
            refundStatus: 'not_applicable',
            refundId: '',
            refundMessage: 'No refund because payment was not completed'
        };
    }

    if (!appointmentData.razorpayPaymentId) {
        return {
            refundStatus: 'failed',
            refundId: '',
            refundMessage: 'Refund failed because Razorpay payment id is missing'
        };
    }

    try {
        const refund = await razorpayInstance.payments.refund(
            appointmentData.razorpayPaymentId,
            {
                amount: Number(appointmentData.amount) * 100,
                speed: 'normal',
                notes: {
                    appointmentId: String(appointmentData._id),
                    reason: 'Doctor cancelled appointment - full refund'
                }
            }
        );

        return {
            refundStatus: 'processed',
            refundId: refund.id || '',
            refundMessage: `Full refund of ₹${appointmentData.amount} processed because doctor cancelled the appointment`
        };
    } catch (error) {
        console.log('Doctor refund error:', error?.error || error?.message || error);

        return {
            refundStatus: 'failed',
            refundId: '',
            refundMessage: error?.error?.description || error?.message || 'Refund processing failed'
        };
    }
};

const changeAvailability = async (req, res) => {
    try {
        const { docId } = req.body;

        const docData = await doctorModel.findById(docId);
        await doctorModel.findByIdAndUpdate(docId, { available: !docData.available });

        res.json({ success: true, message: "Availability Changed" });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const getPatientHistory = async (req, res) => {
    try {
        const { userId } = req.params;
        const { docId } = req.body;

        const patientData = await userModel.findById(userId).select("-password");

        if (!patientData) {
            return res.json({ success: false, message: "Patient not found" });
        }

        const appointments = await appointmentModel
            .find({ userId, docId })
            .sort({ date: -1 });

        res.json({
            success: true,
            patientData,
            appointments
        });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const doctorList = async (req, res) => {
    try {
        const doctors = await doctorModel.find({}).select(["-password", "-email"]);
        res.json({ success: true, doctors });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const loginDoctor = async (req, res) => {
    try {
        const { email, password } = req.body;
        const doctor = await doctorModel.findOne({ email });

        if (!doctor) {
            return res.json({ success: false, message: "Invalid Credentials" });
        }

        const isMatch = await bcrypt.compare(password, doctor.password);

        if (isMatch) {
            const token = jwt.sign({ id: doctor._id }, process.env.JWT_SECRET);
            res.json({ success: true, token });
        } else {
            return res.json({ success: false, message: "Invalid Credentials" });
        }
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const appointmentsDoctor = async (req, res) => {
    try {
        const { docId } = req.body;
        const appointments = await appointmentModel.find({ docId });

        res.json({ success: true, appointments });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const appointmentComplete = async (req, res) => {
    try {
        const { docId, appointmentId } = req.body;
        const appointmentData = await appointmentModel.findById(appointmentId);

        if (!appointmentData) {
            return res.json({ success: false, message: "Appointment not found" });
        }

        if (appointmentData.docId !== docId) {
            return res.json({ success: false, message: "Mark failed" });
        }

        if (appointmentData.cancelled) {
            return res.json({ success: false, message: "Cancelled appointment cannot be completed" });
        }

        if (!appointmentData.payment || appointmentData.status !== "confirmed") {
            return res.json({ success: false, message: "Only confirmed appointments can be completed" });
        }

        if (appointmentData.isCompleted) {
            return res.json({ success: true, message: "Appointment already completed" });
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, {
            isCompleted: true,
            status: "completed"
        });

        return res.json({ success: true, message: "Appointment Completed" });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const appointmentCancel = async (req, res) => {
    try {
        const { docId, appointmentId } = req.body;
        const appointmentData = await appointmentModel.findById(appointmentId);

        if (!appointmentData) {
            return res.json({ success: false, message: "Appointment not found" });
        }

        if (appointmentData.docId !== docId) {
            return res.json({ success: false, message: "Cancellation failed" });
        }

        if (appointmentData.isCompleted) {
            return res.json({ success: false, message: "Completed appointment cannot be cancelled" });
        }

        if (appointmentData.cancelled) {
            return res.json({ success: true, message: "Appointment already cancelled" });
        }

        let refundResult = {
            refundStatus: 'not_applicable',
            refundId: '',
            refundMessage: 'No refund because payment was not completed'
        };

        if (appointmentData.payment) {
            refundResult = await processDoctorFullRefund(appointmentData);
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, {
            cancelled: true,
            status: "cancelled",
            cancelledBy: "doctor",
            cancelledAt: Date.now(),
            refundAmount: appointmentData.payment ? Number(appointmentData.amount) : 0,
            refundPercent: appointmentData.payment ? 100 : 0,
            refundStatus: refundResult.refundStatus,
            refundId: refundResult.refundId,
            refundMessage: refundResult.refundMessage,
            cancellationEmailSent: false
        });

        // IMPORTANT:
        // Doctor cancellation par slot ko slots_booked se remove nahi karna.
        // Isse wo slot same date par dubara available/show nahi hoga.

        let message = "Appointment Cancelled";

        if (appointmentData.payment && refundResult.refundStatus === 'processed') {
            message = `Appointment Cancelled. Full refund of ₹${appointmentData.amount} processed to user.`;
        } else if (appointmentData.payment && refundResult.refundStatus === 'failed') {
            message = `Appointment Cancelled. Refund could not be processed right now: ${refundResult.refundMessage}`;
        }

        return res.json({ success: true, message });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const doctorDashboard = async (req, res) => {
    try {
        const { docId } = req.body;
        const appointments = await appointmentModel.find({ docId });

        let earnings = 0;

        appointments.forEach((item) => {
            if (item.payment && !item.cancelled) {
                earnings += item.amount;
            }
        });

        let patients = [];

        appointments.forEach((item) => {
            if (!patients.includes(item.userId) && !item.cancelled) {
                patients.push(item.userId);
            }
        });

        const dashData = {
            earnings,
            appointments: appointments.length,
            patients: patients.length,
            latestAppointments: appointments.reverse().slice(0, 5),
        };

        res.json({ success: true, dashData });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const doctorProfile = async (req, res) => {
    try {
        const { docId } = req.body;
        const profileData = await doctorModel.findById(docId).select("-password");

        res.json({ success: true, profileData });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const getDoctorPatients = async (req, res) => {
    try {
        const { docId } = req.body;

        const appointments = await appointmentModel.find({ docId, cancelled: false });

        const uniquePatientsMap = new Map();

        appointments.forEach((item) => {
            if (!item.userId || !item.userData) return;
            uniquePatientsMap.set(item.userId.toString(), item.userData);
        });

        const patients = Array.from(uniquePatientsMap.values());

        res.json({
            success: true,
            patients
        });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

const updateDoctorProfile = async (req, res) => {
    try {
        const {
            docId,
            name,
            email,
            speciality,
            degree,
            experience,
            about,
            fees,
            address,
            available,
        } = req.body;

        if (!name || !email || !speciality || !degree || !experience || !about || !fees || !address) {
            return res.json({ success: false, message: "Missing Details" });
        }

        if (!validator.isEmail(email)) {
            return res.json({ success: false, message: "Please enter a valid email" });
        }

        const existingDoctor = await doctorModel.findOne({ email, _id: { $ne: docId } });

        if (existingDoctor) {
            return res.json({ success: false, message: "Email already exists" });
        }

        await doctorModel.findByIdAndUpdate(docId, {
            name,
            email,
            speciality,
            degree,
            experience,
            about,
            fees,
            address,
            available,
        });

        res.json({ success: true, message: "Profile Updated" });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

export {
    changeAvailability,
    doctorList,
    loginDoctor,
    appointmentsDoctor,
    appointmentCancel,
    appointmentComplete,
    doctorDashboard,
    doctorProfile,
    updateDoctorProfile,
    getPatientHistory,
    getDoctorPatients
};