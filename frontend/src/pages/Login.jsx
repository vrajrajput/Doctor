import React, { useContext, useEffect, useState } from 'react'
import { AppContext } from '../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useLocation, useNavigate } from 'react-router-dom'

const Login = () => {
  const { backendUrl, token, setToken } = useContext(AppContext)
  const navigate = useNavigate()
  const location = useLocation()

  const [state, setState] = useState('Sign Up')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [gender, setGender] = useState('')
  const [dob, setDob] = useState('')
  const [address, setAddress] = useState('')

  const validateSignUpForm = () => {
    if (!name.trim()) {
      toast.error('Full Name is required')
      return false
    }

    if (!email.trim()) {
      toast.error('Email is required')
      return false
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast.error('Enter a valid email')
      return false
    }

    if (!password) {
      toast.error('Password is required')
      return false
    }

    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return false
    }

    const phoneRegex = /^[0-9]{10}$/
    if (!phoneRegex.test(phone)) {
      toast.error('Phone number must be exactly 10 digits')
      return false
    }

    if (!gender) {
      toast.error('Please select gender')
      return false
    }

    if (!dob) {
      toast.error('Please select birthday')
      return false
    }

    if (!address.trim()) {
      toast.error('Address is required')
      return false
    }

    return true
  }

  const onSubmitHandler = async (event) => {
    event.preventDefault()

    try {
      if (state === 'Sign Up') {
        const isValid = validateSignUpForm()
        if (!isValid) return

        const { data } = await axios.post(backendUrl + '/api/user/register', {
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          gender,
          dob,
          address: address.trim()
        })

        if (data.success) {
          localStorage.setItem('token', data.token)
          setToken(data.token)
          toast.success('Account created successfully')
        } else {
          toast.error(data.message)
        }
      } else {
        if (!email.trim()) {
          toast.error('Email is required')
          return
        }

        if (!password) {
          toast.error('Password is required')
          return
        }

        const { data } = await axios.post(backendUrl + '/api/user/login', {
          password,
          email: email.trim()
        })

        if (data.success) {
          localStorage.setItem('token', data.token)
          setToken(data.token)
          toast.success('Login successful')
        } else {
          toast.error(data.message)
        }
      }
    } catch (error) {
      console.log(error)
      toast.error(error.response?.data?.message || error.message)
    }
  }

  useEffect(() => {
    if (token && location.pathname === '/login') {
      navigate('/')
    }
  }, [token, location.pathname, navigate])

  return (
    <form onSubmit={onSubmitHandler} className="min-h-[80vh] flex items-center px-4">
      <div className="flex flex-col gap-3 m-auto items-start p-8 w-full max-w-[520px] border rounded-xl text-zinc-600 text-sm shadow-lg bg-white">
        <p className="text-2xl font-semibold">
          {state === 'Sign Up' ? 'Create Account' : 'Login'}
        </p>

        <p>
          Please {state === 'Sign Up' ? 'sign up' : 'log in'} to book appointment
        </p>

        {state === 'Sign Up' && (
          <>
            <div className="w-full">
              <p>Full Name</p>
              <input
                className="border border-zinc-300 rounded w-full p-2 mt-1"
                type="text"
                onChange={(e) => setName(e.target.value)}
                value={name}
                required
              />
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p>Phone</p>
                <input
                  className="border border-zinc-300 rounded w-full p-2 mt-1"
                  type="text"
                  maxLength={10}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  value={phone}
                  required
                />
              </div>

              <div>
                <p>Email</p>
                <input
                  className="border border-zinc-300 rounded w-full p-2 mt-1"
                  type="email"
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                  required
                />
              </div>
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p>Gender</p>
                <select
                  className="border border-zinc-300 rounded w-full p-2 mt-1"
                  onChange={(e) => setGender(e.target.value)}
                  value={gender}
                  required
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <p>Birthday</p>
                <input
                  className="border border-zinc-300 rounded w-full p-2 mt-1"
                  type="date"
                  onChange={(e) => setDob(e.target.value)}
                  value={dob}
                  required
                />
              </div>
            </div>

            <div className="w-full">
              <p>Address</p>
              <input
                className="border border-zinc-300 rounded w-full p-2 mt-1"
                type="text"
                onChange={(e) => setAddress(e.target.value)}
                value={address}
                required
              />
            </div>
          </>
        )}

        {state === 'Login' && (
          <div className="w-full">
            <p>Email</p>
            <input
              className="border border-zinc-300 rounded w-full p-2 mt-1"
              type="email"
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              required
            />
          </div>
        )}

        <div className="w-full">
          <p>Password</p>
          <input
            className="border border-zinc-300 rounded w-full p-2 mt-1"
            type="password"
            onChange={(e) => setPassword(e.target.value)}
            value={password}
            required
          />
        </div>

        <button
          type="submit"
          className="bg-primary text-white w-full py-2 rounded-md text-base"
        >
          {state === 'Sign Up' ? 'Create Account' : 'Login'}
        </button>

        {state === 'Sign Up' ? (
          <p>
            Already have an account?{' '}
            <span
              onClick={() => setState('Login')}
              className="text-primary underline cursor-pointer"
            >
              Login here
            </span>
          </p>
        ) : (
          <p>
            Create a new Account?{' '}
            <span
              onClick={() => setState('Sign Up')}
              className="text-primary underline cursor-pointer"
            >
              Click here
            </span>
          </p>
        )}
      </div>
    </form>
  )
}

export default Login