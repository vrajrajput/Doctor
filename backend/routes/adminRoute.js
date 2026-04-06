import express from 'express'
import {
  addDoctor,
  allDoctors,
  allUsers,
  loginAdmin,
  appointmentsAdmin,
  appointmentCancel,
  adminDashboard,
  updateDoctorByAdmin,
  deleteDoctorByAdmin
} from '../controllers/adminController.js'
import upload from '../middlewares/multer.js'
import authAdmin from '../middlewares/authAdmin.js'
import { changeAvailability } from '../controllers/doctorController.js'


const adminRouter = express.Router()

adminRouter.post('/add-doctor', authAdmin, upload.single('image'), addDoctor)
adminRouter.post('/login', loginAdmin)
adminRouter.post('/all-doctors', authAdmin, allDoctors)
adminRouter.get('/all-users', authAdmin, allUsers)
adminRouter.post('/change-availability', authAdmin, changeAvailability)
adminRouter.post('/update-doctor', authAdmin, updateDoctorByAdmin)
adminRouter.post('/delete-doctor', authAdmin, deleteDoctorByAdmin)
adminRouter.get('/appointments', authAdmin, appointmentsAdmin)
adminRouter.post('/cancel-appointment', authAdmin, appointmentCancel)
adminRouter.get('/dashboard', authAdmin, adminDashboard)

export default adminRouter