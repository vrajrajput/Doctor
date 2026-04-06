import React, { useContext, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { DoctorContext } from '../../context/DoctorContext'
import { AppContext } from '../../context/AppContext'

const PatientHistory = () => {
  const { userId } = useParams()
  const { getPatientHistory } = useContext(DoctorContext)
  const { calculateAge, currency } = useContext(AppContext)

  const [patientData, setPatientData] = useState(null)
  const [appointments, setAppointments] = useState([])

  useEffect(() => {
    const loadPatientHistory = async () => {
      const data = await getPatientHistory(userId)
      if (data) {
        setPatientData(data.patientData)
        setAppointments(data.appointments)
      }
    }

    loadPatientHistory()
  }, [userId])

  return (
    <div className="w-full max-w-6xl m-5">
      <p className="mb-4 text-xl font-semibold">Patient History</p>

      {patientData && (
        <div className="bg-white border rounded-lg p-6 mb-6">
          <div className="flex items-center gap-4 mb-4">
            <img
              src={patientData.image}
              alt=""
              className="w-20 h-20 rounded-full object-cover border"
            />
            <div>
              <p className="text-xl font-semibold text-gray-800">{patientData.name}</p>
              <p className="text-gray-500">{patientData.email}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm text-gray-700">
            <p><span className="font-medium">Phone:</span> {patientData.phone || 'N/A'}</p>
            <p><span className="font-medium">Gender:</span> {patientData.gender || 'N/A'}</p>
            <p><span className="font-medium">DOB:</span> {patientData.dob || 'N/A'}</p>
            <p><span className="font-medium">Age:</span> {patientData.dob ? calculateAge(patientData.dob) : 'N/A'}</p>
            <p className="sm:col-span-2">
              <span className="font-medium">Address:</span> {patientData.address || 'N/A'}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border rounded-lg p-4">
        <p className="text-lg font-medium mb-4">Appointment History</p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-gray-700">
                <th className="py-2">Date</th>
                <th className="py-2">Time</th>
                <th className="py-2">Payment</th>
                <th className="py-2">Fees</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length > 0 ? (
                appointments.map((item, index) => (
                  <tr key={index} className="border-b text-gray-600">
                    <td className="py-3">{item.slotDate}</td>
                    <td className="py-3">{item.slotTime}</td>
                    <td className="py-3">{item.payment ? 'PAID' : 'PENDING'}</td>
                    <td className="py-3">{currency} {item.amount}</td>
                    <td className="py-3">
                      {item.cancelled ? (
                        <span className="text-red-500 font-medium">Cancelled</span>
                      ) : item.payment || item.status === 'confirmed' ? (
                        <span className="text-green-600 font-medium">Confirmed</span>
                      ) : (
                        <span className="text-yellow-600 font-medium">Pending</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="py-4 text-center text-gray-500">
                    No appointment history found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default PatientHistory