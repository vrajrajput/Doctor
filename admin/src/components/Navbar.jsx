import React from 'react'
import { assets } from '../assets/assets'
import { useContext } from 'react'
import { AdminContext } from '../context/AdminContext'
import { useNavigate } from 'react-router-dom'
import { DoctorContext } from '../context/DoctorContext'

const Navbar = () => {

    const { aToken, setAToken } = useContext(AdminContext)
    const { dToken, setDToken } = useContext(DoctorContext)

    const navigate = useNavigate()

    const logout = () => {
        navigate('/')
        aToken && setAToken('')
        aToken && localStorage.removeItem('aToken')
        dToken && setDToken('')
        dToken && localStorage.removeItem('dToken')
    }

    return (
       <div className="flex justify-between items-center px-4 sm:px-6 lg:px-8 xl:px-10 2xl:px-12 py-4 border-b border-b-gray-400 bg-white">
  <div className="flex items-center gap-2 text-sm">
    <img onClick={() => navigate('/')} className="w-44 cursor-pointer" src={assets.admin_logo} alt="" />
    <p className="border px-3 py-1 rounded-full border-gray-500 text-gray-600 leading-none">{aToken ? 'Admin' : 'Doctor'}</p>
  </div>
  <button onClick={logout} className="bg-primary text-white text-sm px-10 py-2 rounded-full">Logout</button>
</div>
    )
}

export default Navbar