import validator from 'validator'
import bcrypt from 'bcrypt'
import userModel from '../models/userModel.js'
import jwt from 'jsonwebtoken'
import { v2 as cloudinary } from 'cloudinary'
import doctorModel from '../models/doctorModel.js'
import appointmentModel from '../models/appointmentModel.js'
import Razorpay from 'razorpay'
import crypto from 'crypto'
import { sendAppointmentConfirmationEmail } from '../utils/appointmentEmail.js'

const razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
})

const expirePendingAppointments = async () => {
    const now = Date.now()

    await appointmentModel.updateMany(
        {
            payment: false,
            cancelled: false,
            isCompleted: false,
            paymentExpiresAt: { $gt: 0, $lt: now }
        },
        {
            $set: {
                cancelled: true,
                status: 'cancelled',
                cancelledBy: 'system',
                cancelledAt: now,
                refundStatus: 'not_applicable',
                refundMessage: 'Payment session expired',
                cancellationEmailSent: false
            }
        }
    )
}

const parseSlotDateTimeToDate = (slotDate, slotTime) => {
    try {
        let day, month, year

        if (slotDate.includes('_')) {
            const parts = slotDate.split('_')
            day = Number(parts[0])
            month = Number(parts[1]) - 1
            year = Number(parts[2])
        } else if (slotDate.includes('/')) {
            const parts = slotDate.split('/')
            day = Number(parts[0])
            month = Number(parts[1]) - 1
            year = Number(parts[2])
        } else if (slotDate.includes('-')) {
            const parts = slotDate.split('-')

            if (parts[0].length === 4) {
                year = Number(parts[0])
                month = Number(parts[1]) - 1
                day = Number(parts[2])
            } else {
                day = Number(parts[0])
                month = Number(parts[1]) - 1
                year = Number(parts[2])
            }
        } else {
            return null
        }

        let hours = 0
        let minutes = 0

        if (slotTime) {
            const cleaned = slotTime.trim().toUpperCase()
            const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/)

            if (match) {
                hours = Number(match[1])
                minutes = Number(match[2])
                const period = match[3]

                if (period === 'PM' && hours !== 12) hours += 12
                if (period === 'AM' && hours === 12) hours = 0
            } else {
                const simple = cleaned.match(/^(\d{1,2}):(\d{2})$/)
                if (simple) {
                    hours = Number(simple[1])
                    minutes = Number(simple[2])
                }
            }
        }

        const dateObj = new Date(year, month, day, hours, minutes, 0, 0)

        if (isNaN(dateObj.getTime())) return null
        return dateObj
    } catch (error) {
        return null
    }
}

const getUserRefundDetails = (appointmentData) => {
    if (!appointmentData.payment) {
        return {
            refundPercent: 0,
            refundAmount: 0,
            refundStatus: 'not_applicable',
            refundMessage: 'No refund because payment was not completed'
        }
    }

    const appointmentDateTime = parseSlotDateTimeToDate(
        appointmentData.slotDate,
        appointmentData.slotTime
    )

    if (!appointmentDateTime) {
        return {
            refundPercent: 0,
            refundAmount: 0,
            refundStatus: 'failed',
            refundMessage: 'Unable to calculate refund because appointment date/time format is invalid'
        }
    }

    const now = new Date()
    const diffMs = appointmentDateTime.getTime() - now.getTime()
    const diffHours = diffMs / (1000 * 60 * 60)

    let refundPercent = 0

    if (diffHours >= 24) {
        refundPercent = 100
    } else if (diffHours >= 12) {
        refundPercent = 50
    } else {
        refundPercent = 0
    }

    const refundAmount = Math.round((Number(appointmentData.amount) * refundPercent) / 100)

    if (refundPercent === 100) {
        return {
            refundPercent,
            refundAmount,
            refundStatus: 'pending',
            refundMessage: 'Full refund eligible because cancellation was done 24+ hours before appointment'
        }
    }

    if (refundPercent === 50) {
        return {
            refundPercent,
            refundAmount,
            refundStatus: 'pending',
            refundMessage: '50% refund eligible because cancellation was done between 12 and 24 hours before appointment'
        }
    }

    return {
        refundPercent,
        refundAmount,
        refundStatus: 'not_applicable',
        refundMessage: 'No refund because cancellation was done less than 12 hours before appointment'
    }
}

const processRefundIfEligible = async (appointmentData, refundAmount, refundMessage) => {
    if (!appointmentData.payment) {
        return {
            refundStatus: 'not_applicable',
            refundId: '',
            refundMessage: refundMessage || 'No refund because payment was not completed'
        }
    }

    if (!appointmentData.razorpayPaymentId) {
        return {
            refundStatus: 'failed',
            refundId: '',
            refundMessage: 'Refund failed because Razorpay payment id is missing'
        }
    }

    if (!refundAmount || refundAmount <= 0) {
        return {
            refundStatus: 'not_applicable',
            refundId: '',
            refundMessage: refundMessage || 'Refund amount is zero'
        }
    }

    try {
        const refund = await razorpayInstance.payments.refund(
            appointmentData.razorpayPaymentId,
            {
                amount: refundAmount * 100,
                speed: 'normal',
                notes: {
                    appointmentId: String(appointmentData._id),
                    reason: refundMessage || 'Appointment cancellation refund'
                }
            }
        )

        return {
            refundStatus: 'processed',
            refundId: refund.id || '',
            refundMessage: refundMessage || 'Refund processed successfully'
        }
    } catch (error) {
        console.log('Refund error:', error?.error || error?.message || error)

        return {
            refundStatus: 'failed',
            refundId: '',
            refundMessage: error?.error?.description || error?.message || 'Refund processing failed'
        }
    }
}

const registerUser = async (req, res) => {
    try {
        const { name, email, password, phone, gender, dob, address } = req.body

        if (!name || !email || !password || !phone || !gender || !dob || !address) {
            return res.json({ success: false, message: 'Missing Details' })
        }

        if (!name.trim()) {
            return res.json({ success: false, message: 'Name is required' })
        }

        if (!validator.isEmail(email)) {
            return res.json({ success: false, message: 'Enter a valid Email' })
        }

        if (password.length < 8) {
            return res.json({ success: false, message: 'Password must be at least 8 characters' })
        }

        if (!/^[0-9]{10}$/.test(phone)) {
            return res.json({ success: false, message: 'Phone number must be exactly 10 digits' })
        }

        if (!['Male', 'Female', 'Other'].includes(gender)) {
            return res.json({ success: false, message: 'Select a valid gender' })
        }

        if (!address.trim()) {
            return res.json({ success: false, message: 'Address is required' })
        }

        const dobDate = new Date(dob)
        const today = new Date()
        today.setHours(0, 0, 0, 0)

        const currentYear = today.getFullYear()
        const dobYear = dobDate.getFullYear()

        if (isNaN(dobDate.getTime())) {
            return res.json({ success: false, message: 'Enter a valid birth date' })
        }

        if (dobDate >= today) {
            return res.json({ success: false, message: 'Birth date cannot be today or in the future' })
        }

        if (dobYear >= currentYear) {
            return res.json({ success: false, message: 'Current year is not allowed in birth date' })
        }

        const userExists = await userModel.findOne({ email: email.trim() })
        if (userExists) {
            return res.json({ success: false, message: 'User already exists' })
        }

        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(password, salt)

        const newUser = new userModel({
            name: name.trim(),
            email: email.trim(),
            password: hashedPassword,
            phone: phone.trim(),
            gender,
            dob,
            address: address.trim()
        })

        const user = await newUser.save()
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)

        res.json({ success: true, token, message: 'Account created successfully' })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body

        const user = await userModel.findOne({ email })

        if (!user) {
            return res.json({ success: false, message: 'User does not exist' })
        }

        const isMatch = await bcrypt.compare(password, user.password)

        if (!isMatch) {
            return res.json({ success: false, message: 'Invalid Credentials' })
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
        res.json({ success: true, token, message: 'Login successful' })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const getProfile = async (req, res) => {
    try {
        const userId = req.userId
        const userData = await userModel.findById(userId).select('-password')

        if (!userData) {
            return res.json({ success: false, message: 'User not found' })
        }

        res.json({ success: true, userData })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const updateProfile = async (req, res) => {
    try {
        const userId = req.userId
        const { name, phone, address, dob, gender } = req.body
        const imageFile = req.file

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        if (!name || !phone || !dob || !gender || !address) {
            return res.json({ success: false, message: 'Data Missing' })
        }

        if (!name.trim()) {
            return res.json({ success: false, message: 'Name is required' })
        }

        if (!/^[0-9]{10}$/.test(phone)) {
            return res.json({ success: false, message: 'Phone number must be exactly 10 digits' })
        }

        if (!['Male', 'Female', 'Other'].includes(gender)) {
            return res.json({ success: false, message: 'Select a valid gender' })
        }

        if (!address.trim()) {
            return res.json({ success: false, message: 'Address is required' })
        }

        const dobDate = new Date(dob)
        const today = new Date()
        today.setHours(0, 0, 0, 0)

        const currentYear = today.getFullYear()
        const dobYear = dobDate.getFullYear()

        if (isNaN(dobDate.getTime())) {
            return res.json({ success: false, message: 'Enter a valid birth date' })
        }

        if (dobDate >= today) {
            return res.json({ success: false, message: 'Birth date cannot be today or in the future' })
        }

        if (dobYear >= currentYear) {
            return res.json({ success: false, message: 'Current year is not allowed in birth date' })
        }

        const existingUser = await userModel.findById(userId)
        if (!existingUser) {
            return res.json({ success: false, message: 'User not found' })
        }

        await userModel.findByIdAndUpdate(userId, {
            name: name.trim(),
            phone: phone.trim(),
            address: address.trim(),
            dob,
            gender
        })

        if (imageFile) {
            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: 'image' })
            const imageURL = imageUpload.secure_url
            await userModel.findByIdAndUpdate(userId, { image: imageURL })
        }

        res.json({ success: true, message: 'Profile Updated' })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const bookAppointment = async (req, res) => {
    try {
        await expirePendingAppointments()

        const { docId, slotDate, slotTime } = req.body
        const userId = req.userId
        const now = Date.now()

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        if (!docId || !slotDate || !slotTime) {
            return res.json({ success: false, message: 'Missing appointment details' })
        }

        const userData = await userModel.findById(userId).select('-password')
        if (!userData) {
            return res.json({ success: false, message: 'User not found' })
        }

        const docData = await doctorModel.findById(docId).select('-password')
        if (!docData || !docData.available) {
            return res.json({ success: false, message: 'Doctor not available' })
        }

        const existingAppointment = await appointmentModel.findOne({
            userId,
            slotDate,
            slotTime,
            cancelled: false,
            $or: [
                { payment: true },
                { payment: false, paymentExpiresAt: { $gt: now } }
            ]
        })

        if (existingAppointment) {
            return res.json({
                success: false,
                message: 'You already have an appointment at this time'
            })
        }

        const sameDoctorSameDayAppointment = await appointmentModel.findOne({
            userId,
            docId,
            slotDate,
            cancelled: false,
            $or: [
                { payment: true },
                { payment: false, paymentExpiresAt: { $gt: now } }
            ]
        })

        if (sameDoctorSameDayAppointment) {
            return res.json({
                success: false,
                message: 'You already have an appointment with this doctor on this day'
            })
        }

        const slots_booked = docData.slots_booked || {}

        if (slots_booked[slotDate] && slots_booked[slotDate].includes(slotTime)) {
            return res.json({ success: false, message: 'Slot not available' })
        }

        const appointmentData = {
            userId,
            docId,
            slotDate,
            slotTime,
            userData,
            docData,
            amount: docData.fees,
            date: Date.now(),
            cancelled: false,
            payment: false,
            isCompleted: false,
            status: 'pending',
            paymentExpiresAt: Date.now() + 10 * 60 * 1000,
            razorpayOrderId: '',
            razorpayPaymentId: '',
            razorpaySignature: '',
            cancelledBy: 'none',
            cancelledAt: 0,
            refundAmount: 0,
            refundPercent: 0,
            refundStatus: 'none',
            refundId: '',
            refundMessage: '',
            confirmationEmailSent: false,
            reminder24hSent: false,
            reminder2hSent: false,
            cancellationEmailSent: false
        }

        const newAppointment = new appointmentModel(appointmentData)
        const savedAppointment = await newAppointment.save()

        res.json({
            success: true,
            message: 'Appointment created. Please complete payment.',
            appointmentId: savedAppointment._id
        })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const listAppointment = async (req, res) => {
    try {
        await expirePendingAppointments()

        const userId = req.userId

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        const appointments = await appointmentModel.find({ userId })

        res.json({ success: true, appointments })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const cancelAppointment = async (req, res) => {
    try {
        const userId = req.userId
        const { appointmentId } = req.body

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        const appointmentData = await appointmentModel.findById(appointmentId)

        if (!appointmentData) {
            return res.json({ success: false, message: 'Appointment not found' })
        }

        if (appointmentData.userId !== userId) {
            return res.json({ success: false, message: 'Unauthorized action' })
        }

        if (appointmentData.isCompleted) {
            return res.json({ success: false, message: 'Completed appointment cannot be cancelled' })
        }

        if (appointmentData.cancelled) {
            return res.json({ success: true, message: 'Appointment already cancelled' })
        }

        const refundDetails = getUserRefundDetails(appointmentData)

        let refundResult = {
            refundStatus: refundDetails.refundStatus,
            refundId: '',
            refundMessage: refundDetails.refundMessage
        }

        if (refundDetails.refundStatus === 'pending' && refundDetails.refundAmount > 0) {
            refundResult = await processRefundIfEligible(
                appointmentData,
                refundDetails.refundAmount,
                refundDetails.refundMessage
            )
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, {
            cancelled: true,
            status: 'cancelled',
            cancelledBy: 'user',
            cancelledAt: Date.now(),
            refundAmount: refundDetails.refundAmount,
            refundPercent: refundDetails.refundPercent,
            refundStatus: refundResult.refundStatus,
            refundId: refundResult.refundId,
            refundMessage: refundResult.refundMessage,
            cancellationEmailSent: false
        })

        if (appointmentData.payment) {
            const doctorData = await doctorModel.findById(appointmentData.docId)
            let slots_booked = doctorData?.slots_booked || {}

            if (slots_booked[appointmentData.slotDate]) {
                slots_booked[appointmentData.slotDate] =
                    slots_booked[appointmentData.slotDate].filter(
                        e => e !== appointmentData.slotTime
                    )
            }

            await doctorModel.findByIdAndUpdate(appointmentData.docId, { slots_booked })
        }

        let message = 'Appointment Cancelled'

        if (refundDetails.refundPercent === 100 && refundResult.refundStatus === 'processed') {
            message = `Appointment Cancelled. Full refund of ₹${refundDetails.refundAmount} processed.`
        } else if (refundDetails.refundPercent === 50 && refundResult.refundStatus === 'processed') {
            message = `Appointment Cancelled. 50% refund of ₹${refundDetails.refundAmount} processed.`
        } else if (refundDetails.refundPercent === 0) {
            message = 'Appointment Cancelled. No refund as cancellation was done less than 12 hours before appointment.'
        } else if (refundResult.refundStatus === 'failed') {
            message = `Appointment Cancelled. Refund could not be processed right now: ${refundResult.refundMessage}`
        }

        res.json({ success: true, message })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const paymentRazorpay = async (req, res) => {
    try {
        await expirePendingAppointments()

        const { appointmentId } = req.body
        const userId = req.userId

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        const appointmentData = await appointmentModel.findById(appointmentId)

        if (!appointmentData) {
            return res.json({ success: false, message: 'Appointment not found' })
        }

        if (appointmentData.userId !== userId) {
            return res.json({ success: false, message: 'Unauthorized' })
        }

        if (appointmentData.cancelled) {
            return res.json({ success: false, message: 'Appointment cancelled' })
        }

        if (appointmentData.isCompleted) {
            return res.json({ success: false, message: 'Appointment already completed' })
        }

        if (appointmentData.payment) {
            return res.json({ success: false, message: 'Payment already completed' })
        }

        if (appointmentData.paymentExpiresAt && Date.now() > appointmentData.paymentExpiresAt) {
            await appointmentModel.findByIdAndUpdate(appointmentId, {
                cancelled: true,
                status: 'cancelled',
                cancelledBy: 'system',
                cancelledAt: Date.now(),
                refundStatus: 'not_applicable',
                refundMessage: 'Payment session expired',
                cancellationEmailSent: false
            })

            return res.json({
                success: false,
                message: 'Payment session expired. Please book again.'
            })
        }

        const options = {
            amount: appointmentData.amount * 100,
            currency: process.env.CURRENCY || 'INR',
            receipt: String(appointmentId)
        }

        const order = await razorpayInstance.orders.create(options)

        await appointmentModel.findByIdAndUpdate(appointmentId, {
            razorpayOrderId: order.id,
            paymentExpiresAt: Date.now() + 10 * 60 * 1000
        })

        res.json({
            success: true,
            order,
            key: process.env.RAZORPAY_KEY_ID
        })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const verifyRazorpay = async (req, res) => {
    try {
        await expirePendingAppointments()

        const {
            appointmentId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body

        const appointmentData = await appointmentModel.findById(appointmentId)

        if (!appointmentData) {
            return res.json({ success: false, message: 'Appointment not found' })
        }

        if (appointmentData.cancelled) {
            return res.json({ success: false, message: 'Appointment cancelled' })
        }

        if (appointmentData.payment) {
            return res.json({ success: true, message: 'Payment already verified' })
        }

        if (appointmentData.paymentExpiresAt && Date.now() > appointmentData.paymentExpiresAt) {
            await appointmentModel.findByIdAndUpdate(appointmentId, {
                cancelled: true,
                status: 'cancelled',
                cancelledBy: 'system',
                cancelledAt: Date.now(),
                refundStatus: 'not_applicable',
                refundMessage: 'Payment session expired',
                cancellationEmailSent: false
            })

            return res.json({
                success: false,
                message: 'Payment session expired. Please book again.'
            })
        }

        if (!appointmentData.razorpayOrderId) {
            return res.json({ success: false, message: 'Order ID not found for this appointment' })
        }

        if (appointmentData.razorpayOrderId !== razorpay_order_id) {
            return res.json({ success: false, message: 'Invalid Razorpay order id' })
        }

        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex')

        if (expectedSignature !== razorpay_signature) {
            return res.json({ success: false, message: 'Payment verification failed' })
        }

        const doctorData = await doctorModel.findById(appointmentData.docId)

        if (!doctorData || !doctorData.available) {
            return res.json({ success: false, message: 'Doctor not available' })
        }

        let slots_booked = doctorData.slots_booked || {}

        if (slots_booked[appointmentData.slotDate]?.includes(appointmentData.slotTime)) {
            return res.json({ success: false, message: 'Slot already booked' })
        }

        if (!slots_booked[appointmentData.slotDate]) {
            slots_booked[appointmentData.slotDate] = []
        }

        slots_booked[appointmentData.slotDate].push(appointmentData.slotTime)

        await doctorModel.findByIdAndUpdate(appointmentData.docId, { slots_booked })

        const updatedAppointment = await appointmentModel.findByIdAndUpdate(
            appointmentId,
            {
                payment: true,
                status: 'confirmed',
                razorpayPaymentId: razorpay_payment_id,
                razorpaySignature: razorpay_signature,
                paymentExpiresAt: 0,
                refundAmount: 0,
                refundPercent: 0,
                refundStatus: 'none',
                refundId: '',
                refundMessage: '',
                confirmationEmailSent: true,
                reminder24hSent: false,
                reminder2hSent: false,
                cancellationEmailSent: false
            },
            { new: true }
        )

        try {
            await sendAppointmentConfirmationEmail(updatedAppointment)
        } catch (emailError) {
            console.log('Instant confirmation email error:', emailError.message)
        }

        res.json({ success: true, message: 'Payment successful, appointment confirmed' })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const getAppointmentById = async (req, res) => {
    try {
        await expirePendingAppointments()

        const userId = req.userId
        const { appointmentId } = req.params

        if (!userId) {
            return res.json({ success: false, message: 'User not authorized' })
        }

        const appointment = await appointmentModel.findById(appointmentId)

        if (!appointment) {
            return res.json({ success: false, message: 'Appointment not found' })
        }

        if (appointment.userId !== userId) {
            return res.json({ success: false, message: 'Unauthorized action' })
        }

        res.json({ success: true, appointment })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

export {
    registerUser,
    loginUser,
    getProfile,
    updateProfile,
    bookAppointment,
    listAppointment,
    cancelAppointment,
    paymentRazorpay,
    verifyRazorpay,
    getAppointmentById
}