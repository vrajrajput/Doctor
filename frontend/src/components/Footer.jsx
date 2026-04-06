import React from 'react'
import { assets } from '../assets/assets'
import { Link } from 'react-router-dom'

const Footer = () => {

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-14 my-10 mt-40 text-sm">

        {/* ------- Left Section ------*/}
        <div>
          <img className="mb-5 w-40" src={assets.logo} alt="" />
          <p className="w-full md:w-2/3 text-gray-600 leading-6">
            TrustDoc is a smart and reliable healthcare platform designed to make
            doctor appointments simple and convenient for everyone. Our system allows
            patients to easily find qualified doctors, book appointments online, and
            manage their medical visits without hassle. With a user-friendly interface
            and secure platform, TrustDoc helps patients connect with trusted
            healthcare professionals while saving time and improving access to quality
            medical services.
          </p>
        </div>

        {/* ------- Center Section ------*/}
        <div>
          <p className="text-xl font-medium mb-5">COMPANY</p>
          <ul className="flex flex-col gap-2 text-gray-600">

            <li>
              <Link to="/" onClick={scrollToTop} className="hover:text-primary cursor-pointer">
                Home
              </Link>
            </li>

            <li>
              <Link to="/doctors" onClick={scrollToTop} className="hover:text-primary cursor-pointer">
                All Doctors
              </Link>
            </li>

            <li>
              <Link to="/about" onClick={scrollToTop} className="hover:text-primary cursor-pointer">
                About Us
              </Link>
            </li>

            <li>
              <Link to="/contact" onClick={scrollToTop} className="hover:text-primary cursor-pointer">
                Contact Us
              </Link>
            </li>



          </ul>
        </div>

        {/* ------- Right Section ------*/}
        <div>
          <p className="text-xl font-medium mb-5">GET IN TOUCH</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>+91 1234567890</li>
            <li>trustdoc@gmail.com</li>
          </ul>
        </div>

      </div>

      <div>
        <div>
          <hr />
          <p className="py-5 text-sm text-center">Copyright 2024@ TrustDoc - All Right Reserved.</p>
        </div>
      </div>
    </div>
  )
}

export default Footer