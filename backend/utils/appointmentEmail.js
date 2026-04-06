import { sendEmail } from '../config/mailer.js'

const formatSlotDate = (slotDate) => {
    if (!slotDate) return 'N/A'

    let day, month, year

    if (slotDate.includes('_')) {
        [day, month, year] = slotDate.split('_')
    } else if (slotDate.includes('/')) {
        [day, month, year] = slotDate.split('/')
    } else if (slotDate.includes('-')) {
        const parts = slotDate.split('-')
        if (parts[0].length === 4) {
            year = parts[0]
            month = parts[1]
            day = parts[2]
        } else {
            [day, month, year] = parts
        }
    } else {
        return slotDate
    }

    const months = [
        '', 'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ]

    return `${day} ${months[Number(month)]} ${year}`
}

const buildEmailLayout = ({ title, preheader, bodyContent }) => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${title}</title>
    </head>
    <body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#1f2937;">
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f7fb;padding:24px 0;">
        <tr>
          <td align="center">
            <table width="680" cellpadding="0" cellspacing="0" border="0" style="max-width:680px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
              <tr>
                <td style="background:linear-gradient(135deg,#5f6FFF,#7c83ff);padding:28px 32px;color:#ffffff;">
                  <h1 style="margin:0;font-size:28px;line-height:1.2;">TrustDoc Clinic</h1>
                  <p style="margin:8px 0 0;font-size:14px;opacity:0.95;">Professional Appointment Notification</p>
                </td>
              </tr>

              <tr>
                <td style="padding:32px;">
                  ${bodyContent}
                </td>
              </tr>

              <tr>
                <td style="padding:20px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;">
                  <p style="margin:0 0 8px;font-size:13px;color:#6b7280;">
                    This is an automated email from TrustDoc Clinic. Please do not reply directly to this message.
                  </p>
                  <p style="margin:0;font-size:13px;color:#6b7280;">
                    © ${new Date().getFullYear()} TrustDoc Clinic. All rights reserved.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `
}

const appointmentSummaryBlock = (appointment) => `
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:16px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">
        <strong style="font-size:16px;color:#111827;">Appointment Details</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:20px;">
        <p style="margin:0 0 10px;font-size:14px;"><strong>Patient:</strong> ${appointment.userData?.name || 'N/A'}</p>
        <p style="margin:0 0 10px;font-size:14px;"><strong>Doctor:</strong> ${appointment.docData?.name || 'N/A'}</p>
        <p style="margin:0 0 10px;font-size:14px;"><strong>Speciality:</strong> ${appointment.docData?.speciality || 'N/A'}</p>
        <p style="margin:0 0 10px;font-size:14px;"><strong>Date:</strong> ${formatSlotDate(appointment.slotDate)}</p>
        <p style="margin:0 0 10px;font-size:14px;"><strong>Time:</strong> ${appointment.slotTime || 'N/A'}</p>
        <p style="margin:0 0 10px;font-size:14px;"><strong>Consultation Fee:</strong> ₹${appointment.amount || 0}</p>
        <p style="margin:0;font-size:14px;"><strong>Status:</strong> ${appointment.status || 'N/A'}</p>
      </td>
    </tr>
  </table>
`

const sendAppointmentConfirmationEmail = async (appointment) => {
    const to = appointment.userData?.email
    if (!to) return

    const subject = `Appointment Confirmed | ${appointment.docData?.name || 'Doctor'} | TrustDoc Clinic`

    const html = buildEmailLayout({
        title: 'Appointment Confirmed',
        preheader: 'Your appointment has been confirmed successfully.',
        bodyContent: `
          <h2 style="margin:0 0 12px;font-size:24px;color:#111827;">Appointment Confirmed</h2>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            Dear <strong>${appointment.userData?.name || 'Patient'}</strong>,
          </p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            Your appointment has been successfully confirmed. Please find the details below.
          </p>

          ${appointmentSummaryBlock(appointment)}

          <div style="padding:16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;">
            <p style="margin:0;font-size:14px;line-height:1.7;color:#1e3a8a;">
              Please arrive at least <strong>10 minutes before</strong> your scheduled time and carry any previous prescriptions or medical reports, if available.
            </p>
          </div>
        `
    })

    await sendEmail({ to, subject, html })
}

const sendAppointmentReminderEmail = async (appointment, reminderLabel = 'Appointment Reminder') => {
    const to = appointment.userData?.email
    if (!to) return

    const subject = `${reminderLabel} | ${appointment.docData?.name || 'Doctor'} | TrustDoc Clinic`

    const html = buildEmailLayout({
        title: reminderLabel,
        preheader: 'This is a reminder for your upcoming appointment.',
        bodyContent: `
          <h2 style="margin:0 0 12px;font-size:24px;color:#111827;">${reminderLabel}</h2>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            Dear <strong>${appointment.userData?.name || 'Patient'}</strong>,
          </p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            This is a friendly reminder that your appointment is coming up soon.
          </p>

          ${appointmentSummaryBlock(appointment)}

          <div style="padding:16px;border-radius:12px;background:#fffbeb;border:1px solid #fde68a;">
            <p style="margin:0;font-size:14px;line-height:1.7;color:#92400e;">
              Kindly be available on time. In case you need to cancel, please review the applicable refund policy before doing so.
            </p>
          </div>
        `
    })

    await sendEmail({ to, subject, html })
}

const sendAppointmentCancellationEmail = async (appointment) => {
    const to = appointment.userData?.email
    if (!to) return

    const cancelledByLabel =
        appointment.cancelledBy === 'user'
            ? 'You'
            : appointment.cancelledBy === 'doctor'
            ? 'Doctor'
            : appointment.cancelledBy === 'admin'
            ? 'Admin'
            : 'System'

    const subject = `Appointment Cancelled | ${appointment.docData?.name || 'Doctor'} | TrustDoc Clinic`

    const html = buildEmailLayout({
        title: 'Appointment Cancelled',
        preheader: 'Your appointment has been cancelled.',
        bodyContent: `
          <h2 style="margin:0 0 12px;font-size:24px;color:#111827;">Appointment Cancelled</h2>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            Dear <strong>${appointment.userData?.name || 'Patient'}</strong>,
          </p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
            Your appointment has been cancelled by <strong>${cancelledByLabel}</strong>.
          </p>

          ${appointmentSummaryBlock(appointment)}

          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:16px;background:#f9fafb;border-bottom:1px solid #e5e7eb;">
                <strong style="font-size:16px;color:#111827;">Refund Information</strong>
              </td>
            </tr>
            <tr>
              <td style="padding:20px;">
                <p style="margin:0 0 10px;font-size:14px;"><strong>Refund Percent:</strong> ${appointment.refundPercent || 0}%</p>
                <p style="margin:0 0 10px;font-size:14px;"><strong>Refund Amount:</strong> ₹${appointment.refundAmount || 0}</p>
                <p style="margin:0 0 10px;font-size:14px;"><strong>Refund Status:</strong> ${appointment.refundStatus || 'N/A'}</p>
                <p style="margin:0;font-size:14px;"><strong>Message:</strong> ${appointment.refundMessage || 'No refund message available.'}</p>
              </td>
            </tr>
          </table>
        `
    })

    await sendEmail({ to, subject, html })
}

export {
    sendAppointmentConfirmationEmail,
    sendAppointmentReminderEmail,
    sendAppointmentCancellationEmail
}