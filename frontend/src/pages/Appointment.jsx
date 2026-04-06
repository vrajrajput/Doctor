import React, { useContext, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import { assets } from '../assets/assets'
import { toast } from 'react-toastify'
import axios from 'axios'

const Appointment = () => {
  const { docId } = useParams()
  const { doctors, currencySymbol, backendUrl, token, getDoctorsData } = useContext(AppContext)
  const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

  const navigate = useNavigate()

  const [docInfo, setDocInfo] = useState(null)
  const [docSlots, setDocSlots] = useState([])
  const [slotIndex, setSlotIndex] = useState(0)
  const [slotTime, setSlotTime] = useState('')
  const [loading, setLoading] = useState(false)

  const fetchDocInfo = async () => {
    const selectedDoctor = doctors.find(doc => doc._id === docId)
    setDocInfo(selectedDoctor || null)
  }

  const getAvailabelSlots = async () => {
    setDocSlots([])

    if (!docInfo) return

    let today = new Date()
    let allSlots = []

    for (let i = 0; i < 7; i++) {
      let currentDate = new Date(today)
      currentDate.setDate(today.getDate() + i)

      let endTime = new Date(today)
      endTime.setDate(today.getDate() + i)
      endTime.setHours(21, 0, 0, 0)

      if (today.getDate() === currentDate.getDate()) {
        currentDate.setHours(currentDate.getHours() > 10 ? currentDate.getHours() + 1 : 10)
        currentDate.setMinutes(currentDate.getMinutes() > 30 ? 30 : 0)
      } else {
        currentDate.setHours(10)
        currentDate.setMinutes(0)
      }

      let timeSlots = []

      while (currentDate < endTime) {
        let formattedTime = currentDate.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        })

        let day = currentDate.getDate()
        let month = currentDate.getMonth() + 1
        let year = currentDate.getFullYear()

        const slotDate = day + "_" + month + "_" + year
        const slotTime = formattedTime

        const isSlotAvailable =
          docInfo.slots_booked &&
          docInfo.slots_booked[slotDate] &&
          docInfo.slots_booked[slotDate].includes(slotTime)
            ? false
            : true

        if (isSlotAvailable) {
          timeSlots.push({
            datetime: new Date(currentDate),
            time: formattedTime
          })
        }

        currentDate.setMinutes(currentDate.getMinutes() + 30)
      }

      allSlots.push(timeSlots)
    }

    setDocSlots(allSlots)
    setSlotTime('')
    setSlotIndex(0)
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

  const payWithRazorpay = async (appointmentId) => {
    try {
      const loaded = await loadRazorpayScript()

      if (!loaded) {
        toast.error('Razorpay SDK failed to load')
        return
      }

      const { data } = await axios.post(
        backendUrl + '/api/user/payment-razorpay',
        { appointmentId },
        { headers: { token } }
      )

      if (!data.success) {
        toast.error(data.message)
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
              await getDoctorsData()
              navigate('/my-appointments')
            } else {
              toast.error(verifyRes.data.message)
            }
          } catch (error) {
            console.log(error)
            toast.error(error.message)
          } finally {
            setLoading(false)
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false)
            toast.info('Payment cancelled. Appointment is still pending.')
          }
        },
        prefill: {
          name: '',
          email: '',
          contact: ''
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
      setLoading(false)
    }
  }

  const bookAppointment = async () => {
    if (!token) {
      toast.warn('Login to Book Appointment')
      return navigate('/login')
    }

    try {
      if (!slotTime) {
        return toast.error('Please select a time slot')
      }

      if (!docSlots[slotIndex] || !docSlots[slotIndex].length) {
        return toast.error('No available slots for selected date')
      }

      setLoading(true)

      const selectedDate = docSlots[slotIndex][0].datetime

      let day = selectedDate.getDate()
      let month = selectedDate.getMonth() + 1
      let year = selectedDate.getFullYear()

      const slotDate = day + "_" + month + "_" + year

      const { data } = await axios.post(
        backendUrl + '/api/user/book-appointment',
        { docId, slotDate, slotTime },
        { headers: { token } }
      )

      if (data.success) {
        toast.success('Appointment created, complete payment now')
        await payWithRazorpay(data.appointmentId)
      } else {
        toast.error(data.message)
        setLoading(false)
      }

    } catch (error) {
      console.log(error)
      toast.error(error.message)
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocInfo()
  }, [doctors, docId])

  useEffect(() => {
    if (docInfo) {
      getAvailabelSlots()
    }
  }, [docInfo])

  return docInfo && (
    <div>
      <div className="flex flex-col sm:flex-row gap-4">
        <div>
          <img
            className="bg-primary w-full sm:max-w-72 rounded-lg"
            src={docInfo.image}
            alt={docInfo.name}
          />
        </div>

        <div className="flex-1 border border-gray-400 rounded-lg p-8 py-7 bg-white mx-22 sm:mx-0 mt-[-80px] sm:mt-0">
          <p className="flex items-center gap-2 text-2xl font-medium text-gray-900">
            {docInfo.name}
            <img className="w-5" src={assets.verified_icon} alt="verified" />
          </p>

          <div className="flex items-center gap-2 text-sm mt-1 text-gray-600 flex-wrap">
            <p>{docInfo.degree} - {docInfo.speciality}</p>
            <button className="py-0.5 px-2 border text-xs rounded-full">{docInfo.experience}</button>
          </div>

          <div className="grid md:grid-cols-[1.6fr_1fr] gap-6 mt-4 items-start">
            <div>
              <p className="flex items-center gap-1 text-sm font-medium text-gray-900">
                About <img src={assets.info_icon} alt="info" />
              </p>
              <p className="text-sm text-gray-500 mt-1 leading-6 max-w-[720px]">
                {docInfo.about}
              </p>
            </div>

            <div className="md:border-l md:pl-6">
              <div>
                <p className="text-sm font-medium text-gray-900">Address</p>
                {docInfo.address ? (
                  <p className="text-sm text-gray-500 mt-1 leading-6">
                    {docInfo.address.line1 || 'Address not available'}
                    {docInfo.address.line2 && (
                      <>
                        <br />
                        {docInfo.address.line2}
                      </>
                    )}
                  </p>
                ) : (
                  <p className="text-sm text-gray-400 mt-1">Address not available</p>
                )}
              </div>

              <div className="mt-5">
                <p className="text-sm font-medium text-gray-900">Appointment fee</p>
                <p className="text-lg font-semibold text-gray-700 mt-1">
                  {currencySymbol}{docInfo.fees}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="sm:ml-72 sm:pl-4 mt-4 font-medium text-gray-700">
        <p>Booking Slots</p>

        <div className="flex gap-3 items-center w-full overflow-x-scroll mt-4">
          {
            docSlots.length > 0 && docSlots.map((item, index) => (
              <div
                onClick={() => setSlotIndex(index)}
                className={`text-center py-6 min-w-16 rounded-full cursor-pointer ${
                  slotIndex === index ? 'bg-primary text-white' : 'border border-gray-200'
                }`}
                key={index}
              >
                <p>{item[0] && daysOfWeek[item[0].datetime.getDay()]}</p>
                <p>{item[0] && item[0].datetime.getDate()}</p>
              </div>
            ))
          }
        </div>

        <div className="flex items-center gap-3 w-full overflow-x-scroll mt-3">
          {
            docSlots.length > 0 &&
            docSlots[slotIndex] &&
            docSlots[slotIndex].map((item, index) => (
              <p
                onClick={() => setSlotTime(item.time)}
                className={`text-sm font-light flex-shrink-0 px-5 py-2 rounded-full cursor-pointer ${
                  item.time === slotTime ? 'bg-primary text-white' : 'text-gray-400 border border-gray-300'
                }`}
                key={index}
              >
                {item.time.toLowerCase()}
              </p>
            ))
          }
        </div>

        <button
          onClick={bookAppointment}
          disabled={loading}
          className="bg-primary text-white text-sm font-light px-14 py-3 rounded-full my-6 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'Processing...' : 'Book an Appointment'}
        </button>
      </div>
    </div>
  )
}

export default Appointment