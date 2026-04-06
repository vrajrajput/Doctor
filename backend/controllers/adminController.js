import validator from "validator"
import bcrypt from 'bcrypt'
import { v2 as cloudinary } from 'cloudinary'
import doctorModel from "../models/doctorModel.js"
import jwt from 'jsonwebtoken'
import appointmentModel from "../models/appointmentModel.js"
import userModel from "../models/userModel.js"
import Razorpay from 'razorpay'

const razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
})

// API for Adding doctor
const addDoctor = async (req, res) => {
    try {
        const { name, email, password, speciality, degree, experience, about, fees, address } = req.body
        const imageFile = req.file

        if (!name || !email || !password || !speciality || !degree || !experience || !about || !fees || !address) {
            return res.json({ success: false, message: "Missing Details" })
        }

        if (!validator.isEmail(email)) {
            return res.json({ success: false, message: "Please Enter a valid email" })
        }

        if (password.length < 8) {
            return res.json({ success: false, message: "Please Enter a strong password" })
        }

        const existingDoctor = await doctorModel.findOne({ email })
        if (existingDoctor) {
            return res.json({ success: false, message: "Doctor already exists with this email" })
        }

        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(password, salt)

        const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: "image" })
        const imageUrl = imageUpload.secure_url

        const doctorData = {
            name,
            email,
            image: imageUrl,
            password: hashedPassword,
            speciality,
            degree,
            experience,
            about,
            fees,
            address: JSON.parse(address),
            date: Date.now()
        }

        const newDoctor = new doctorModel(doctorData)
        await newDoctor.save()

        res.json({ success: true, message: "Doctor Added" })

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message })
    }
}

// API for the admin login
const loginAdmin = async (req, res) => {
    try {
        const { email, password } = req.body

        if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
            const token = jwt.sign(email + password, process.env.JWT_SECRET)
            res.json({ success: true, token })
        } else {
            res.json({ success: false, message: "Invalid credentials" })
        }

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message })
    }
}

// API to get All doctors list for admin panel
const allDoctors = async (req, res) => {
    try {
        const doctors = await doctorModel.find({}).select('-password')
        res.json({ success: true, doctors })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message })
    }
}

// API to get all users list for admin panel
const allUsers = async (req, res) => {
    try {
        const users = await userModel.find({}).select('-password').sort({ _id: -1 })
        res.json({ success: true, users })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to update doctor by admin
const updateDoctorByAdmin = async (req, res) => {
    try {
        const {
            _id,
            name,
            email,
            speciality,
            degree,
            experience,
            about,
            fees,
            address,
            available
        } = req.body

        if (!_id || !name || !email || !speciality || !degree || !experience || !about || !fees || !address) {
            return res.json({ success: false, message: "Missing Details" })
        }

        if (!validator.isEmail(email)) {
            return res.json({ success: false, message: "Please Enter a valid email" })
        }

        const existingDoctor = await doctorModel.findOne({ email, _id: { $ne: _id } })
        if (existingDoctor) {
            return res.json({ success: false, message: "Email already exists" })
        }

        await doctorModel.findByIdAndUpdate(_id, {
            name,
            email,
            speciality,
            degree,
            experience,
            about,
            fees: Number(fees),
            address,
            available
        })

        res.json({ success: true, message: "Doctor Updated" })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to delete doctor by admin
const deleteDoctorByAdmin = async (req, res) => {
    try {
        const { docId } = req.body

        if (!docId) {
            return res.json({ success: false, message: "Doctor id is required" })
        }

        await appointmentModel.deleteMany({ docId })
        await doctorModel.findByIdAndDelete(docId)

        res.json({ success: true, message: "Doctor Deleted" })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to get all appointments list
const appointmentsAdmin = async (req, res) => {
    try {
        const appointments = await appointmentModel.find({})
        res.json({ success: true, appointments })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message })
    }
}

const appointmentCancel = async (req, res) => {
    try {
        const { appointmentId } = req.body

        const appointmentData = await appointmentModel.findById(appointmentId)

        if (!appointmentData) {
            return res.json({ success: false, message: "Appointment not found" })
        }

        if (appointmentData.isCompleted) {
            return res.json({ success: false, message: "Completed appointment cannot be cancelled" })
        }

        if (appointmentData.cancelled) {
            return res.json({ success: true, message: "Appointment already cancelled" })
        }

        let refundStatus = 'not_applicable'
        let refundId = ''
        let refundMessage = 'No refund because payment was not completed'

        if (appointmentData.payment) {
            if (!appointmentData.razorpayPaymentId) {
                refundStatus = 'failed'
                refundMessage = 'Refund failed because Razorpay payment id is missing'
            } else {
                try {
                    const refund = await razorpayInstance.payments.refund(
                        appointmentData.razorpayPaymentId,
                        {
                            amount: Number(appointmentData.amount) * 100,
                            speed: 'normal',
                            notes: {
                                appointmentId: String(appointmentData._id),
                                reason: 'Admin cancelled appointment - full refund'
                            }
                        }
                    )

                    refundStatus = 'processed'
                    refundId = refund.id || ''
                    refundMessage = `Full refund of ₹${appointmentData.amount} processed because admin cancelled the appointment`
                } catch (error) {
                    console.log('Admin refund error:', error?.error || error?.message || error)
                    refundStatus = 'failed'
                    refundMessage = error?.error?.description || error?.message || 'Refund processing failed'
                }
            }
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, {
            cancelled: true,
            status: 'cancelled',
            cancelledBy: 'admin',
            cancelledAt: Date.now(),
            refundAmount: appointmentData.payment ? Number(appointmentData.amount) : 0,
            refundPercent: appointmentData.payment ? 100 : 0,
            refundStatus,
            refundId,
            refundMessage
        })

        if (appointmentData.payment) {
            const { docId, slotDate, slotTime } = appointmentData
            const doctorData = await doctorModel.findById(docId)

            let slots_booked = doctorData?.slots_booked || {}

            if (slots_booked[slotDate]) {
                slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime)
            }

            await doctorModel.findByIdAndUpdate(docId, { slots_booked })
        }

        let message = 'Appointment Cancelled'

        if (appointmentData.payment && refundStatus === 'processed') {
            message = `Appointment Cancelled. Full refund of ₹${appointmentData.amount} processed to user.`
        } else if (appointmentData.payment && refundStatus === 'failed') {
            message = `Appointment Cancelled. Refund could not be processed right now: ${refundMessage}`
        }

        res.json({ success: true, message })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}
const adminDashboard = async (req, res) => {
    try {
        const doctors = await doctorModel.find({})
        const users = await userModel.find({})
        const appointments = await appointmentModel.find({})

        const dashData = {
            doctors: doctors.length,
            appointments: appointments.length,
            patients: users.length,
            latestAppointments: appointments.reverse().slice(0, 5)
        }

        res.json({ success: true, dashData })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

export {
    addDoctor,
    loginAdmin,
    allDoctors,
    allUsers,
    updateDoctorByAdmin,
    deleteDoctorByAdmin,
    appointmentsAdmin,
    appointmentCancel,
    adminDashboard
}