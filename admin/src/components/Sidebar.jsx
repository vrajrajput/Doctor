import React from 'react'
import { useContext } from 'react'
import { AdminContext } from '../context/AdminContext'
import { NavLink } from 'react-router-dom'
import { assets } from '../assets/assets'
import { DoctorContext } from '../context/DoctorContext'

const Sidebar = () => {

    const { aToken } = useContext(AdminContext)
    const { dToken } = useContext(DoctorContext)

    const linkClass = ({ isActive }) =>
        `flex items-center gap-3 py-3.5 px-3 md:px-9 md:min-w-72 cursor-pointer transition-all duration-200 hover:bg-[#F8F9FD] ${
            isActive ? 'bg-[#F2F3FF] border-r-4 border-primary' : ''
        }`

    return (
        <div className="min-h-screen bg-white border-r">
            {aToken && (
                <ul className="text-[#515151] mt-5">
                    <NavLink className={linkClass} to="/admin-dashboard">
                        <img className="cursor-pointer" src={assets.home_icon} alt="" />
                        <p className="cursor-pointer">Dashboard</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/all-appointments">
                        <img className="cursor-pointer" src={assets.appointment_icon} alt="" />
                        <p className="cursor-pointer">Appointments</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/add-doctor">
                        <img className="cursor-pointer" src={assets.add_icon} alt="" />
                        <p className="cursor-pointer">Add Doctor</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/doctor-list">
                        <img className="cursor-pointer" src={assets.people_icon} alt="" />
                        <p className="cursor-pointer">Doctors List</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/users-list">
                        <img className="cursor-pointer" src={assets.people_icon} alt="" />
                        <p className="cursor-pointer">Users List</p>
                    </NavLink>
                </ul>
            )}

            {dToken && (
                <ul className="text-[#515151] mt-5">
                    <NavLink className={linkClass} to="/doctor-dashboard">
                        <img className="cursor-pointer" src={assets.home_icon} alt="" />
                        <p className="cursor-pointer">Dashboard</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/doctor-appointments">
                        <img className="cursor-pointer" src={assets.appointment_icon} alt="" />
                        <p className="cursor-pointer">Appointments</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/doctor-patients">
                        <img className="cursor-pointer" src={assets.people_icon} alt="" />
                        <p className="cursor-pointer">Patients</p>
                    </NavLink>

                    <NavLink className={linkClass} to="/doctor-profile">
                        <img className="cursor-pointer" src={assets.people_icon} alt="" />
                        <p className="cursor-pointer">Profile</p>
                    </NavLink>
                </ul>
            )}
        </div>
    )
}

export default Sidebar