import React, { useContext, useEffect, useState } from 'react'
import { DoctorContext } from '../../context/DoctorContext'
import { AppContext } from '../../context/AppContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const DoctorProfile = () => {

  const { dToken, profileData, setProfileData, getProfileData, backendUrl } = useContext(DoctorContext)
  const { currency } = useContext(AppContext)

  const [isEdit, setIsEdit] = useState(false)

  const updateProfile = async () => {

    try {
      const updateData = {
        name: profileData.name,
        email: profileData.email,
        speciality: profileData.speciality,
        degree: profileData.degree,
        experience: profileData.experience,
        about: profileData.about,
        address: profileData.address,
        fees: profileData.fees,
        available: profileData.available
      }

      const { data } = await axios.post(
        backendUrl + '/api/doctor/update-profile',
        updateData,
        { headers: { dToken } }
      )

      if (data.success) {
        toast.success(data.message)
        setIsEdit(false)
        getProfileData()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
      console.log(error)
    }

  }

  useEffect(() => {
    if (dToken) {
      getProfileData()
    }
  }, [dToken])

  return profileData && (
    <div>
      <div className="flex flex-col gap-4 m-5">
        <div>
          <img className="bg-primary/80 w-full sm:max-w-64 rounded-lg" src={profileData.image} alt="" />
        </div>

        <div className="flex-1 border border-stone-100 rounded-lg p-8 py-7 bg-white">

          <p className="flex items-center gap-2 text-3xl font-medium text-gray-700">
            {
              isEdit
                ? <input
                    type="text"
                    className="border rounded px-2 py-1 text-2xl w-full max-w-[400px]"
                    value={profileData.name}
                    onChange={(e) => setProfileData(prev => ({ ...prev, name: e.target.value }))}
                  />
                : profileData.name
            }
          </p>

          <div className="mt-3">
            <p className="text-sm font-medium text-neutral-800">Email:</p>
            {
              isEdit
                ? <input
                    type="email"
                    className="border rounded px-2 py-1 mt-1 w-full max-w-[400px]"
                    value={profileData.email}
                    onChange={(e) => setProfileData(prev => ({ ...prev, email: e.target.value }))}
                  />
                : <p className="text-sm text-gray-600 mt-1">{profileData.email}</p>
            }
          </div>

          <div className="flex items-center gap-2 mt-3 text-gray-600 flex-wrap">
            {
              isEdit ? (
                <>
                  <input
                    type="text"
                    className="border rounded px-2 py-1"
                    value={profileData.degree}
                    onChange={(e) => setProfileData(prev => ({ ...prev, degree: e.target.value }))}
                  />

                  <span>-</span>

                  <select
                    className="border rounded px-2 py-1"
                    value={profileData.speciality}
                    onChange={(e) => setProfileData(prev => ({ ...prev, speciality: e.target.value }))}
                  >
                    <option value="General physician">General physician</option>
                    <option value="Gynecologist">Gynecologist</option>
                    <option value="Dermatologist">Dermatologist</option>
                    <option value="Pediatricians">Pediatricians</option>
                    <option value="Neurologist">Neurologist</option>
                    <option value="Gastroenterologist">Gastroenterologist</option>
                  </select>

                  <select
                    className="py-0.5 px-2 border text-xs rounded-full"
                    value={profileData.experience}
                    onChange={(e) => setProfileData(prev => ({ ...prev, experience: e.target.value }))}
                  >
                    <option value="1 Year">1 Year</option>
                    <option value="2 Year">2 Year</option>
                    <option value="3 Year">3 Year</option>
                    <option value="4 Year">4 Year</option>
                    <option value="5 Year">5 Year</option>
                    <option value="6 Year">6 Year</option>
                    <option value="7 Year">7 Year</option>
                    <option value="8 Year">8 Year</option>
                    <option value="9 Year">9 Year</option>
                    <option value="10 Year">10 Year</option>
                  </select>
                </>
              ) : (
                <>
                  <p>{profileData.degree} - {profileData.speciality}</p>
                  <button className="py-0.5 px-2 border text-xs rounded-full">{profileData.experience}</button>
                </>
              )
            }
          </div>

          <div>
            <p className="flex items-center gap-1 text-sm font-medum text-neutral-800 mt-3">About:</p>
            {
              isEdit
                ? <textarea
                    className="w-full max-w-[700px] mt-1 border rounded px-3 py-2 text-sm text-gray-600"
                    rows={5}
                    value={profileData.about}
                    onChange={(e) => setProfileData(prev => ({ ...prev, about: e.target.value }))}
                  />
                : <p className="text-sm text-gray-600 max-w-[700px] mt-1">
                    {profileData.about}
                  </p>
            }
          </div>

          <p className="text-gray-600 font-medium mt-4">
            Appointment Fees:{' '}
            <span className="text-gray-800">
              {currency}{' '}
              {
                isEdit
                  ? <input
                      type="number"
                      className="border rounded px-2 py-1"
                      onChange={(e) => setProfileData(prev => ({ ...prev, fees: e.target.value }))}
                      value={profileData.fees}
                    />
                  : profileData.fees
              }
            </span>
          </p>

          <div className="flex gap-2 py-2">
            <p>Address:</p>
            <p className="text-sm">
              {
                isEdit
                  ? <input
                      type="text"
                      className="border rounded px-2 py-1"
                      onChange={(e) =>
                        setProfileData(prev => ({
                          ...prev,
                          address: { ...prev.address, line1: e.target.value }
                        }))
                      }
                      value={profileData.address?.line1 || ''}
                    />
                  : profileData.address?.line1
              }
              <br />
              {
                isEdit
                  ? <input
                      type="text"
                      className="border rounded px-2 py-1 mt-1"
                      onChange={(e) =>
                        setProfileData(prev => ({
                          ...prev,
                          address: { ...prev.address, line2: e.target.value }
                        }))
                      }
                      value={profileData.address?.line2 || ''}
                    />
                  : profileData.address?.line2
              }
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <input
              onChange={() => isEdit && setProfileData(prev => ({ ...prev, available: !prev.available }))}
              checked={profileData.available}
              type="checkbox"
            />
            <label htmlFor="">Available</label>
          </div>

          {
            isEdit
              ? <button onClick={updateProfile} className="px-4 py-1 border border-primary text-sm rounded-full mt-5 hover:bg-primary hover:text-white transition-all">Save</button>
              : <button onClick={() => setIsEdit(true)} className="px-4 py-1 border border-primary text-sm rounded-full mt-5 hover:bg-primary hover:text-white transition-all">Edit</button>
          }

        </div>
      </div>
    </div>
  )
}

export default DoctorProfile