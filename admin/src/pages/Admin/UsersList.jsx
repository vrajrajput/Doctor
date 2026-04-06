import React, { useContext, useEffect } from 'react'
import { AdminContext } from '../../context/AdminContext'

const UsersList = () => {

  const { users, aToken, getAllUsers } = useContext(AdminContext)

  useEffect(() => {
    if (aToken) {
      getAllUsers()
    }
  }, [aToken])

  return (
    <div className="m-5 w-full max-h-[90vh] overflow-y-scroll">
      <h1 className="text-lg font-medium">All Users</h1>

      <div className="bg-white border rounded-xl mt-5 overflow-hidden">
        <div className="hidden md:grid grid-cols-[80px_1.3fr_1.6fr_1fr_1fr_1fr_1.8fr] gap-2 px-6 py-3 border-b bg-gray-50 text-sm font-medium text-gray-700">
          <p>Image</p>
          <p>Name</p>
          <p>Email</p>
          <p>Phone</p>
          <p>Gender</p>
          <p>DOB</p>
          <p>Address</p>
        </div>

        {
          users.length > 0 ? users.map((item, index) => (
            <div
              key={index}
              className="grid grid-cols-1 md:grid-cols-[80px_1.3fr_1.6fr_1fr_1fr_1fr_1.8fr] gap-2 px-6 py-4 border-b text-sm text-gray-600 items-center"
            >
              <div>
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-12 h-12 rounded-full object-cover bg-gray-100"
                />
              </div>

              <p className="font-medium text-gray-800">{item.name}</p>
              <p className="break-all">{item.email}</p>
              <p>{item.phone || 'Not Available'}</p>
              <p>{item.gender || 'Not Selected'}</p>
              <p>{item.dob || 'Not Selected'}</p>
              <p>{item.address?.trim() ? item.address : 'Not Available'}</p>
            </div>
          )) : (
            <div className="px-6 py-8 text-gray-500 text-sm">
              No users found
            </div>
          )
        }
      </div>
    </div>
  )
}

export default UsersList