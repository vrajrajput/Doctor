import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'
import jsPDF from 'jspdf'

const MyAppointments = () => {
  const { backendUrl, token, getDoctorsData, currencySymbol, slotDateFormat } = useContext(AppContext)

  const [appointments, setAppointments] = useState([])
  const [payingId, setPayingId] = useState('')
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [cancelLoading, setCancelLoading] = useState(false)

  const formatCreatedDate = (timestamp) => {
    if (!timestamp) return 'N/A'
    const date = new Date(Number(timestamp))
    if (Number.isNaN(date.getTime())) return 'N/A'
    return date.toLocaleDateString('en-GB')
  }

  const formatAmount = (value) => {
    return Number(value || 0).toFixed(2)
  }

  const amountInWords = (amount = 0) => {
    const num = Math.round(Number(amount || 0))
    if (!num) return 'Zero Rupees Only'

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

    const convertBelowThousand = (n) => {
      let str = ''
      if (n >= 100) {
        str += `${ones[Math.floor(n / 100)]} Hundred `
        n %= 100
      }
      if (n >= 20) {
        str += `${tens[Math.floor(n / 10)]} `
        n %= 10
      }
      if (n > 0) {
        str += `${ones[n]} `
      }
      return str.trim()
    }

    let n = num
    const parts = []

    const crore = Math.floor(n / 10000000)
    n %= 10000000
    const lakh = Math.floor(n / 100000)
    n %= 100000
    const thousand = Math.floor(n / 1000)
    n %= 1000
    const hundred = n

    if (crore) parts.push(`${convertBelowThousand(crore)} Crore`)
    if (lakh) parts.push(`${convertBelowThousand(lakh)} Lakh`)
    if (thousand) parts.push(`${convertBelowThousand(thousand)} Thousand`)
    if (hundred) parts.push(convertBelowThousand(hundred))

    return `${parts.join(' ')} Rupees Only`.replace(/\s+/g, ' ').trim()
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

  const getRefundPreview = (item) => {
    if (!item?.payment) {
      return {
        refundPercent: 0,
        refundAmount: 0,
        title: 'No Refund Applicable',
        description: 'This appointment is unpaid, so no refund will be processed.'
      }
    }

    const appointmentDateTime = parseSlotDateTimeToDate(item.slotDate, item.slotTime)

    if (!appointmentDateTime) {
      return {
        refundPercent: 0,
        refundAmount: 0,
        title: 'Refund Could Not Be Calculated',
        description: 'Appointment date/time format is invalid, so refund estimate could not be calculated.'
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

    const refundAmount = Math.round((Number(item.amount || 0) * refundPercent) / 100)

    if (refundPercent === 100) {
      return {
        refundPercent,
        refundAmount,
        title: 'Full Refund Eligible',
        description: 'You are cancelling 24+ hours before the appointment, so you are eligible for a full refund.'
      }
    }

    if (refundPercent === 50) {
      return {
        refundPercent,
        refundAmount,
        title: '50% Refund Eligible',
        description: 'You are cancelling between 12 and 24 hours before the appointment, so you are eligible for a 50% refund.'
      }
    }

    return {
      refundPercent,
      refundAmount,
      title: 'No Refund Applicable',
      description: 'You are cancelling less than 12 hours before the appointment, so no refund will be processed.'
    }
  }

  const openCancelModal = (item) => {
    setSelectedAppointment(item)
    setCancelModalOpen(true)
  }

  const closeCancelModal = () => {
    if (cancelLoading) return
    setCancelModalOpen(false)
    setSelectedAppointment(null)
  }

  const getUserAppointments = async () => {
    try {
      const { data } = await axios.get(backendUrl + '/api/user/appointments', { headers: { token } })

      if (data.success) {
        setAppointments(data.appointments.reverse())
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    }
  }

  const confirmCancelAppointment = async () => {
    if (!selectedAppointment?._id) return

    try {
      setCancelLoading(true)

      const { data } = await axios.post(
        backendUrl + '/api/user/cancel-appointment',
        { appointmentId: selectedAppointment._id },
        { headers: { token } }
      )

      if (data.success) {
        toast.success(data.message)
        closeCancelModal()
        getUserAppointments()
        getDoctorsData()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    } finally {
      setCancelLoading(false)
    }
  }

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true)
        return
      }

      const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')
      if (existingScript) {
        existingScript.onload = () => resolve(true)
        resolve(true)
        return
      }

      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  const payOnline = async (appointmentId) => {
    try {
      setPayingId(appointmentId)

      const loaded = await loadRazorpayScript()
      if (!loaded) {
        toast.error('Razorpay SDK failed to load')
        setPayingId('')
        return
      }

      const { data } = await axios.post(
        backendUrl + '/api/user/payment-razorpay',
        { appointmentId },
        { headers: { token } }
      )

      if (!data.success) {
        toast.error(data.message)
        setPayingId('')
        return
      }

      const order = data.order

      const options = {
        key: data.key,
        amount: order.amount,
        currency: order.currency,
        name: 'Doctor Appointment',
        description: 'Appointment Payment',
        order_id: order.id,
        handler: async function (response) {
          try {
            const verifyRes = await axios.post(
              backendUrl + '/api/user/verify-razorpay',
              {
                appointmentId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              },
              { headers: { token } }
            )

            if (verifyRes.data.success) {
              toast.success('Payment successful, appointment confirmed')
              getUserAppointments()
              getDoctorsData()
            } else {
              toast.error(verifyRes.data.message)
            }
          } catch (error) {
            console.log(error)
            toast.error(error.message)
          } finally {
            setPayingId('')
          }
        },
        modal: {
          ondismiss: function () {
            toast.info('Payment cancelled. Appointment is still pending.')
            setPayingId('')
          }
        },
        theme: {
          color: '#5f6FFF'
        }
      }

      const rzp = new window.Razorpay(options)
      rzp.open()

    } catch (error) {
      console.log(error)
      toast.error(error.message)
      setPayingId('')
    }
  }

  const downloadAppointmentSlip = (item) => {
    if (!item.payment) {
      toast.error('Slip can only be downloaded after successful payment')
      return
    }

    const doc = new jsPDF('p', 'mm', 'a4')
    const pageWidth = 210
    const margin = 10
    const contentWidth = pageWidth - margin * 2
    let y = 10

    const appointmentStatus = item.cancelled
      ? 'Cancelled'
      : item.isCompleted
        ? 'Completed'
        : item.status === 'confirmed'
          ? 'Confirmed'
          : 'Confirmed'

    const paymentStatus = item.payment ? 'Paid' : 'Pending'

    const hospital = {
      name: 'TrustDoc Clinic',
      address: 'Surat, Gujarat - 395006',
      phone: '+91 9157984618',
      email: 'trustdocclinic@gmail.com',
    }

    const patientAddress =
      typeof item.userData?.address === 'string'
        ? item.userData?.address
        : item.userData?.address
          ? `${item.userData?.address?.line1 || ''} ${item.userData?.address?.line2 || ''}`.trim()
          : 'N/A'

    const doctorAddress =
      `${item.docData?.address?.line1 || ''} ${item.docData?.address?.line2 || ''}`.trim() || 'N/A'

    const drawText = (text, x, yPos, options = {}) => {
      const { size = 10, style = 'normal', align = 'left' } = options
      doc.setFont('helvetica', style)
      doc.setFontSize(size)
      doc.text(String(text), x, yPos, { align })
    }

    const drawLine = (yPos) => {
      doc.setDrawColor(120)
      doc.line(margin, yPos, pageWidth - margin, yPos)
    }

    const drawBox = (x, yPos, w, h) => {
      doc.setDrawColor(120)
      doc.rect(x, yPos, w, h)
    }

    const drawMultiLine = (label, value, x, yPos, maxWidth, labelWidth = 38) => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.text(label, x, yPos)

      doc.setFont('helvetica', 'normal')
      const split = doc.splitTextToSize(`: ${value || 'N/A'}`, maxWidth - labelWidth)
      doc.text(split, x + labelWidth, yPos)
      return split.length * 6
    }

    drawBox(margin, y, contentWidth, 277)
    drawText('Page No. 1 of 1', margin + 3, y + 6, { size: 9 })
    drawText('APPOINTMENT SLIP', pageWidth / 2, y + 6, { size: 11, style: 'bold', align: 'center' })
    drawText('Patient Copy', pageWidth - margin - 3, y + 6, { size: 9, align: 'right' })

    y += 9
    drawLine(y)

    doc.setFillColor(245, 247, 250)
    doc.rect(margin + 1, y + 1, 18, 18, 'F')
    doc.setDrawColor(100)
    doc.rect(margin + 1, y + 1, 18, 18)
    drawText('TD', margin + 10, y + 12, { size: 14, style: 'bold', align: 'center' })

    drawText(hospital.name, pageWidth / 2, y + 7, { size: 16, style: 'bold', align: 'center' })
    drawText(hospital.address, pageWidth / 2, y + 13, { size: 9, align: 'center' })
    drawText(`Mobile: ${hospital.phone} | Email: ${hospital.email}`, pageWidth / 2, y + 18, { size: 9, align: 'center' })

    y += 26
    drawLine(y)

    const metaTop = y
    const leftMetaX = margin + 3
    const rightMetaX = 108
    drawLine(metaTop + 26)
    doc.line(105, metaTop, 105, metaTop + 26)

    drawMultiLine('Appointment ID', item._id || 'N/A', leftMetaX, metaTop + 7, 90)
    drawMultiLine('Booking Date', formatCreatedDate(item.date), leftMetaX, metaTop + 15, 90)
    drawMultiLine('Appointment Date', slotDateFormat(item.slotDate), leftMetaX, metaTop + 23, 90)

    drawMultiLine('Appointment Time', item.slotTime || 'N/A', rightMetaX, metaTop + 7, 88)
    drawMultiLine('Payment Status', paymentStatus, rightMetaX, metaTop + 15, 88)
    drawMultiLine('Appointment Status', appointmentStatus, rightMetaX, metaTop + 23, 88)

    y += 26

    doc.line(105, y, 105, y + 52)
    drawLine(y + 52)

    drawText('Patient Details', margin + 3, y + 7, { size: 10, style: 'bold' })
    let leftY = y + 15
    leftY += drawMultiLine('Name', item.userData?.name || 'N/A', margin + 3, leftY, 90)
    leftY += drawMultiLine('Email', item.userData?.email || 'N/A', margin + 3, leftY, 90)
    leftY += drawMultiLine('Phone', item.userData?.phone || 'N/A', margin + 3, leftY, 90)
    leftY += drawMultiLine('Gender', item.userData?.gender || 'N/A', margin + 3, leftY, 90)
    leftY += drawMultiLine('DOB', item.userData?.dob || 'N/A', margin + 3, leftY, 90)
    drawMultiLine('Address', patientAddress, margin + 3, leftY, 90)

    drawText('Doctor Details', 108, y + 7, { size: 10, style: 'bold' })
    let rightY = y + 15
    rightY += drawMultiLine('Name', item.docData?.name || 'N/A', 108, rightY, 88)
    rightY += drawMultiLine('Speciality', item.docData?.speciality || 'N/A', 108, rightY, 88)
    rightY += drawMultiLine('Experience', item.docData?.experience || 'N/A', 108, rightY, 88)
    rightY += drawMultiLine('Fees', `Rs. ${formatAmount(item.amount)}`, 108, rightY, 88)
    drawMultiLine('Address', doctorAddress, 108, rightY, 88)

    y += 52

    drawBox(margin, y, contentWidth, 40)
    doc.line(20, y, 20, y + 40)
    doc.line(95, y, 95, y + 40)
    doc.line(130, y, 130, y + 40)
    doc.line(160, y, 160, y + 40)
    doc.line(margin, y + 10, pageWidth - margin, y + 10)
    doc.line(margin, y + 28, pageWidth - margin, y + 28)

    drawText('Sr.', 15, y + 6.5, { size: 9, style: 'bold', align: 'center' })
    drawText('Description', 57.5, y + 6.5, { size: 9, style: 'bold', align: 'center' })
    drawText('Date', 112.5, y + 6.5, { size: 9, style: 'bold', align: 'center' })
    drawText('Time', 145, y + 6.5, { size: 9, style: 'bold', align: 'center' })
    drawText('Fees (Rs.)', 180, y + 6.5, { size: 9, style: 'bold', align: 'center' })

    drawText('1', 15, y + 22, { size: 10, align: 'center' })

    const descLines = doc.splitTextToSize('Doctor Appointment Consultation', 66)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text(descLines, 23, y + 18)

    drawText(slotDateFormat(item.slotDate), 112.5, y + 22, { size: 9.5, align: 'center' })
    drawText(item.slotTime || 'N/A', 145, y + 22, { size: 9.5, align: 'center' })
    drawText(formatAmount(item.amount), 180, y + 22, { size: 9.5, align: 'center' })

    drawText('Total', 145, y + 35, { size: 11, style: 'bold', align: 'center' })
    drawText(formatAmount(item.amount), 180, y + 35, { size: 11, style: 'bold', align: 'center' })

    y += 40

    drawBox(margin, y, contentWidth, 32)
    drawText(amountInWords(item.amount), margin + 3, y + 10, { size: 13, style: 'bold' })
    drawText(`Payment Mode : Razorpay / Online | Payment Status : ${paymentStatus}`, margin + 3, y + 20, { size: 10 })
    drawText('Note : This slip confirms your appointment booking details and payment/appointment status.', margin + 3, y + 28, { size: 10 })

    y += 32

    drawBox(margin, y, 100, 72)
    drawBox(110, y, 90, 72)

    drawText('Instructions', margin + 3, y + 8, { size: 11, style: 'bold' })
    const instructions = [
      '1. Please arrive 10 minutes before appointment time.',
      '2. Carry valid ID proof at the time of visit.',
      '3. Bring previous reports or prescriptions if available.',
      '4. This slip is valid only for the mentioned date and time.'
    ]

    let insY = y + 18
    instructions.forEach((line) => {
      const split = doc.splitTextToSize(line, 90)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(split, margin + 3, insY)
      insY += split.length * 5.5 + 2
    })

    drawText('Details', 155, y + 8, { size: 11, style: 'bold', align: 'center' })
    drawText(`Doctor : ${item.docData?.name || 'N/A'}`, 113, y + 18, { size: 9.5 })
    drawText(`Speciality : ${item.docData?.speciality || 'N/A'}`, 113, y + 30, { size: 9.5 })
    drawText(`Patient : ${item.userData?.name || 'N/A'}`, 113, y + 42, { size: 9.5 })

    const referenceText = item.razorpayPaymentId || item.razorpayOrderId || 'N/A'
    const refLines = doc.splitTextToSize(`Reference : ${referenceText}`, 80)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text(refLines, 113, y + 54)

    doc.save(`appointment-slip-${item._id}.pdf`)
  }

  useEffect(() => {
    if (token) {
      getUserAppointments()
    }
  }, [token])

  const getMainStatusBadge = (item) => {
    if (item.cancelled) {
      return <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-600">Cancelled</span>
    }
    if (item.isCompleted) {
      return <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-medium text-green-600">Completed</span>
    }
    if (item.payment && item.status === 'confirmed') {
      return <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-600">Confirmed</span>
    }
    return <span className="inline-flex rounded-full border border-yellow-200 bg-yellow-50 px-3 py-1 text-xs font-medium text-yellow-700">Payment Pending</span>
  }

  const getRefundBadge = (item) => {
    if (!item.cancelled) return null

    if (item.refundStatus === 'processed') {
      return <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-medium text-green-600">Refund Processed</span>
    }
    if (item.refundStatus === 'pending') {
      return <span className="inline-flex rounded-full border border-yellow-200 bg-yellow-50 px-3 py-1 text-xs font-medium text-yellow-700">Refund Pending</span>
    }
    if (item.refundStatus === 'failed') {
      return <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-600">Refund Failed</span>
    }
    if (item.refundStatus === 'not_applicable') {
      return <span className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">No Refund</span>
    }

    return null
  }

  const refundPreview = selectedAppointment ? getRefundPreview(selectedAppointment) : null

  return (
    <>
      <div className="mt-10">
        <div className="border-b pb-3 mb-6">
          <p className="text-2xl font-semibold text-gray-800">My Appointments</p>
          <p className="text-sm text-gray-500 mt-1">Track appointment status, payments, slips, and refunds.</p>
        </div>

        <div className="space-y-5">
          {appointments.map((item, index) => (
            <div
              key={item._id || index}
              className="rounded-2xl border border-gray-200 bg-white shadow-sm p-5"
            >
              <div className="flex flex-col lg:flex-row gap-5 lg:items-start lg:justify-between">
                <div className="flex gap-4">
                  <img
                    className="w-28 h-28 rounded-xl object-cover bg-indigo-50 border"
                    src={item.docData?.image}
                    alt={item.docData?.name}
                  />

                  <div className="text-sm text-zinc-600">
                    <p className="text-xl font-semibold text-gray-800">{item.docData?.name}</p>
                    <p className="text-base text-gray-600 mt-1">{item.docData?.speciality}</p>

                    <div className="mt-3">
                      <p className="font-semibold text-gray-700">Address</p>
                      <p className="text-sm">{item.docData?.address?.line1}</p>
                      <p className="text-sm">{item.docData?.address?.line2}</p>
                    </div>

                    <div className="mt-3">
                      <p className="text-sm">
                        <span className="font-semibold text-gray-700">Date & Time:</span>{' '}
                        {slotDateFormat(item.slotDate)} | {item.slotTime}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {getMainStatusBadge(item)}
                      {getRefundBadge(item)}
                    </div>
                  </div>
                </div>

                <div className="w-full lg:w-[240px] flex flex-col gap-3">
                  {!item.cancelled && !item.payment && !item.isCompleted && (
                    <button
                      onClick={() => payOnline(item._id)}
                      disabled={payingId === item._id}
                      className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-600 hover:bg-indigo-600 hover:text-white transition disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {payingId === item._id ? 'Processing...' : 'Pay Online'}
                    </button>
                  )}

                  {!item.cancelled && !item.isCompleted && (
                    <button
                      onClick={() => openCancelModal(item)}
                      className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-600 hover:text-white transition"
                    >
                      Cancel Appointment
                    </button>
                  )}

                  {!item.cancelled && item.payment && (
                    <button
                      onClick={() => downloadAppointmentSlip(item)}
                      className="w-full rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-600 hover:bg-green-600 hover:text-white transition"
                    >
                      Download Slip
                    </button>
                  )}

                  {item.cancelled && !item.isCompleted && (
                    <button className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600 cursor-default">
                      Appointment Cancelled
                    </button>
                  )}

                  {!item.cancelled && item.payment && !item.isCompleted && (
                    <button className="w-full rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-600 cursor-default">
                      Confirmed
                    </button>
                  )}

                  {!item.cancelled && !item.payment && !item.isCompleted && (
                    <button className="w-full rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-700 cursor-default">
                      Payment Pending
                    </button>
                  )}

                  {item.isCompleted && (
                    <button className="w-full rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-600 cursor-default">
                      Completed
                    </button>
                  )}
                </div>
              </div>

              {item.cancelled && (
                <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                  <p className="text-sm font-semibold text-gray-800 mb-2">Cancellation & Refund Details</p>
                  <div className="grid sm:grid-cols-2 gap-2 text-sm text-gray-600">
                    <p>
                      <span className="font-medium text-gray-700">Cancelled By:</span>{' '}
                      {item.cancelledBy === 'user'
                        ? 'User'
                        : item.cancelledBy === 'doctor'
                          ? 'Doctor'
                          : item.cancelledBy === 'admin'
                            ? 'Admin'
                            : 'System / Expired'}
                    </p>
                    <p><span className="font-medium text-gray-700">Refund Percent:</span> {item.refundPercent || 0}%</p>
                    <p><span className="font-medium text-gray-700">Refund Amount:</span> {currencySymbol} {item.refundAmount || 0}</p>
                    {item.refundId && (
                      <p><span className="font-medium text-gray-700">Refund ID:</span> {item.refundId}</p>
                    )}
                  </div>
                  {item.refundMessage && (
                    <p className="text-sm text-gray-500 mt-3">{item.refundMessage}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {cancelModalOpen && selectedAppointment && refundPreview && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-6 sm:py-10 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-200 max-h-[90vh] overflow-hidden">

            <div className="flex items-start justify-between gap-4 p-6 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-xl font-semibold text-gray-800">Cancel Appointment</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Please review the refund details before cancelling.
                </p>
              </div>
              <button
                onClick={closeCancelModal}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="p-6 pt-5 overflow-y-auto max-h-[calc(90vh-88px)]">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Doctor:</span> {selectedAppointment.docData?.name}
                </p>
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Date:</span> {slotDateFormat(selectedAppointment.slotDate)}
                </p>
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Time:</span> {selectedAppointment.slotTime}
                </p>
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Paid Amount:</span> {currencySymbol} {selectedAppointment.amount}
                </p>
              </div>

              <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-base font-semibold text-blue-700">{refundPreview.title}</p>
                <p className="text-sm text-blue-600 mt-1">{refundPreview.description}</p>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-white border border-blue-100 p-3">
                    <p className="text-xs text-gray-500">Estimated Refund %</p>
                    <p className="text-lg font-semibold text-gray-800">{refundPreview.refundPercent}%</p>
                  </div>
                  <div className="rounded-lg bg-white border border-blue-100 p-3">
                    <p className="text-xs text-gray-500">Estimated Refund Amount</p>
                    <p className="text-lg font-semibold text-gray-800">
                      {currencySymbol} {refundPreview.refundAmount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-700">Cancellation Policy</p>
                <ul className="mt-2 text-sm text-amber-700 space-y-1">
                  <li>• 24+ hours before appointment → 100% refund</li>
                  <li>• 12 to 24 hours before appointment → 50% refund</li>
                  <li>• Less than 12 hours before appointment → No refund</li>
                </ul>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={closeCancelModal}
                  disabled={cancelLoading}
                  className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition disabled:opacity-60"
                >
                  Keep Appointment
                </button>

                <button
                  onClick={confirmCancelAppointment}
                  disabled={cancelLoading}
                  className="flex-1 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-600 hover:text-white transition disabled:opacity-60"
                >
                  {cancelLoading ? 'Cancelling...' : 'Yes, Cancel Appointment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default MyAppointments