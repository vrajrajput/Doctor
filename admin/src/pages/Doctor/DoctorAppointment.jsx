import React, { useContext, useEffect } from 'react'
import { DoctorContext } from '../../context/DoctorContext'
import { AppContext } from '../../context/AppContext'
import { assets } from '../../assets/assets'
import { useNavigate } from 'react-router-dom'

const DoctorAppointment = () => {
  const { dToken, appointments, getAppointments, cancelAppointment, completeAppointment } = useContext(DoctorContext)
  const { calculateAge, currencySymbol, slotDateFormat } = useContext(AppContext)
  const navigate = useNavigate()

  useEffect(() => {
    if (dToken) {
      getAppointments()
    }
  }, [dToken])

  const getStatusClass = (item) => {
    if (item.cancelled) return 'border-red-200 bg-red-50 text-red-600'
    if (item.isCompleted || item.status === 'completed') return 'border-blue-200 bg-blue-50 text-blue-600'
    if (item.payment && item.status === 'confirmed') return 'border-green-200 bg-green-50 text-green-600'
    return 'border-yellow-200 bg-yellow-50 text-yellow-700'
  }

  const getStatusText = (item) => {
    if (item.cancelled) return 'CANCELLED'
    if (item.isCompleted || item.status === 'completed') return 'COMPLETED'
    if (item.payment && item.status === 'confirmed') return 'CONFIRMED'
    return 'PENDING'
  }

  const getRefundBadge = (item) => {
    if (!item.cancelled) return null

    const map = {
      processed: 'border-green-200 bg-green-50 text-green-600',
      pending: 'border-yellow-200 bg-yellow-50 text-yellow-700',
      failed: 'border-red-200 bg-red-50 text-red-600',
      not_applicable: 'border-gray-200 bg-gray-50 text-gray-600',
      none: 'border-gray-200 bg-gray-50 text-gray-600'
    }

    const textMap = {
      processed: 'Refund Processed',
      pending: 'Refund Pending',
      failed: 'Refund Failed',
      not_applicable: 'No Refund',
      none: 'No Refund'
    }

    return (
      <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-medium ${map[item.refundStatus] || map.none}`}>
        {textMap[item.refundStatus] || 'No Refund'}
      </span>
    )
  }

  return (
    <div className="w-full p-5">
      <div className="mb-5">
        <h2 className="text-2xl font-semibold text-gray-800">All Appointments</h2>
        <p className="text-sm text-gray-500 mt-1">Manage appointments, cancellations, and refunds professionally.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="hidden md:grid grid-cols-[60px_2fr_1.2fr_90px_1.3fr_100px_1.5fr] gap-4 px-6 py-4 bg-gray-50 border-b text-sm font-semibold text-gray-700">
          <p>#</p>
          <p>Patient</p>
          <p>Status</p>
          <p>Age</p>
          <p>Date & Time</p>
          <p>Fees</p>
          <p>Action / Refund</p>
        </div>

        <div className="max-h-[78vh] overflow-y-auto">
          {appointments.length === 0 ? (
            <div className="py-16 text-center text-gray-500">No appointments found.</div>
          ) : (
            appointments.slice().reverse().map((item, index) => (
              <div
                key={item._id || index}
                className="grid grid-cols-1 md:grid-cols-[60px_2fr_1.2fr_90px_1.3fr_100px_1.5fr] gap-4 px-6 py-5 border-b last:border-b-0 hover:bg-gray-50 transition"
              >
                <div className="hidden md:flex items-center text-gray-600 font-medium">
                  {index + 1}
                </div>

                <div className="flex items-center gap-3 min-w-0">
                  <img
                    className="w-12 h-12 rounded-full object-cover border bg-gray-100"
                    src={item.userData?.image}
                    alt={item.userData?.name}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-800 truncate">{item.userData?.name}</p>
                    <p className="text-sm text-gray-500 truncate">{item.userData?.email}</p>
                    <p className="text-sm text-gray-500">Phone: {item.userData?.phone || 'N/A'}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 justify-center">
                  <span className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-[11px] font-semibold ${getStatusClass(item)}`}>
                    {getStatusText(item)}
                  </span>
                  {getRefundBadge(item)}
                </div>

                <div className="flex items-center text-gray-700 font-medium">
                  {calculateAge(item.userData?.dob)}
                </div>

                <div className="flex flex-col justify-center">
                  <p className="font-medium text-gray-800">{slotDateFormat ? slotDateFormat(item.slotDate) : item.slotDate}</p>
                  <p className="text-sm text-gray-500">{item.slotTime}</p>
                </div>

                <div className="flex items-center font-semibold text-gray-800">
                  {currencySymbol} {item.amount}
                </div>

                <div className="flex flex-col gap-3 justify-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => navigate(`/patient-history/${item.userId}`)}
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition"
                    >
                      View History
                    </button>

                    {item.cancelled ? (
                      <span className="text-xs font-semibold text-red-600">Cancelled</span>
                    ) : item.isCompleted || item.status === 'completed' ? (
                      <span className="text-xs font-semibold text-blue-600">Completed</span>
                    ) : item.payment && item.status === 'confirmed' ? (
                      <>
                        <button
                          onClick={() => completeAppointment(item._id)}
                          className="w-10 h-10 rounded-full border border-green-200 bg-green-50 flex items-center justify-center hover:bg-green-100 transition"
                          title="Complete Appointment"
                        >
                          <img className="w-5 h-5" src={assets.tick_icon} alt="Complete" />
                        </button>
                        <button
                          onClick={() => cancelAppointment(item._id)}
                          className="w-10 h-10 rounded-full border border-red-200 bg-red-50 flex items-center justify-center hover:bg-red-100 transition"
                          title="Cancel Appointment"
                        >
                          <img className="w-5 h-5" src={assets.cancel_icon} alt="Cancel" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => cancelAppointment(item._id)}
                        className="w-10 h-10 rounded-full border border-red-200 bg-red-50 flex items-center justify-center hover:bg-red-100 transition"
                        title="Cancel Appointment"
                      >
                        <img className="w-5 h-5" src={assets.cancel_icon} alt="Cancel" />
                      </button>
                    )}
                  </div>

                  {item.cancelled && (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 leading-5">
                      <p><span className="font-semibold text-gray-700">Cancelled By:</span> {item.cancelledBy || 'N/A'}</p>
                      <p><span className="font-semibold text-gray-700">Refund:</span> {currencySymbol} {item.refundAmount || 0} ({item.refundPercent || 0}%)</p>
                      {item.refundMessage && (
                        <p className="text-gray-500 break-words mt-1">{item.refundMessage}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default DoctorAppointment