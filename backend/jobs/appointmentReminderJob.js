import appointmentModel from '../models/appointmentModel.js'
import cron from 'node-cron'
import {
    sendAppointmentReminderEmail,
    sendAppointmentCancellationEmail
} from '../utils/appointmentEmail.js'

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

const processAppointmentEmails = async () => {
    try {
        const appointments = await appointmentModel.find({})

        for (const appointment of appointments) {
            const appointmentDate = parseSlotDateTimeToDate(appointment.slotDate, appointment.slotTime)
            if (!appointmentDate) continue

            const now = new Date()
            const diffMs = appointmentDate.getTime() - now.getTime()
            const diffHours = diffMs / (1000 * 60 * 60)

            if (
                appointment.payment &&
                appointment.status === 'confirmed' &&
                !appointment.cancelled &&
                !appointment.reminder24hSent &&
                diffHours <= 24 &&
                diffHours > 23
            ) {
                try {
                    await sendAppointmentReminderEmail(appointment, '24 Hour Appointment Reminder')
                    await appointmentModel.findByIdAndUpdate(appointment._id, {
                        reminder24hSent: true
                    })
                } catch (error) {
                    console.log('24h reminder error:', error.message)
                }
            }

            if (
                appointment.payment &&
                appointment.status === 'confirmed' &&
                !appointment.cancelled &&
                !appointment.reminder2hSent &&
                diffHours <= 2 &&
                diffHours > 1
            ) {
                try {
                    await sendAppointmentReminderEmail(appointment, '2 Hour Appointment Reminder')
                    await appointmentModel.findByIdAndUpdate(appointment._id, {
                        reminder2hSent: true
                    })
                } catch (error) {
                    console.log('2h reminder error:', error.message)
                }
            }

            if (
                appointment.cancelled &&
                !appointment.cancellationEmailSent
            ) {
                try {
                    await sendAppointmentCancellationEmail(appointment)
                    await appointmentModel.findByIdAndUpdate(appointment._id, {
                        cancellationEmailSent: true
                    })
                } catch (error) {
                    console.log('Cancellation email error:', error.message)
                }
            }
        }
    } catch (error) {
        console.log('Appointment email job error:', error.message)
    }
}

const startAppointmentReminderJob = () => {
    cron.schedule('* * * * *', async () => {
        await processAppointmentEmails()
    })

    console.log('Appointment reminder email job started')
}

export default startAppointmentReminderJob