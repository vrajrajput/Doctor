import React from 'react'
import { assets } from '../assets/assets'

const Header = () => {
  return (
    <div className="flex flex-col md:flex-row flex-wrap bg-primary rounded-2xl px-6 md:px-10 lg:px-14 xl:px-16 overflow-hidden">
      <div className="md:w-1/2 flex flex-col items-start justify-center gap-4 py-10 md:py-16 lg:py-20">
        <p className="text-3xl md:text-4xl lg:text-5xl text-white font-semibold leading-tight">
          Book Appointment <br /> With Trusted Doctors
        </p>

        <a
          href="#speciality"
          className="flex items-center gap-2 bg-white px-8 py-3 rounded-full text-gray-600 text-sm hover:scale-105 transition-all duration-300"
        >
          Book Appointment
          <img className="w-3" src={assets.arrow_icon} alt="" />
        </a>
      </div>

      <div className="md:w-1/2 relative flex items-end justify-center">
        <img
          className="w-full max-w-[550px] lg:max-w-[620px] h-auto object-contain"
          src={assets.header_img}
          alt=""
        />
      </div>
    </div>
  )
}

export default Header