import { Router } from "express";
import { createUser, getAllUsers, getUserById, updateUser,updateUserStatus,resetUserPassword } from "./user.service.js";
import { auth, authorize } from "../../middleware/middleware.js";

const router = Router()
router.post('/createuser', auth, authorize("admin", "supervisor"), createUser)
router.get('/getallusers', auth, authorize("admin", "supervisor"), getAllUsers)
router.get('/:id', auth, authorize("admin", "supervisor"), getUserById)
router.patch('/:id/updateuser', auth, authorize("admin"), updateUser)
router.patch("/:id/status", auth, authorize("admin"), updateUserStatus);
router.patch('/:id/reset-password', auth, authorize("admin"), resetUserPassword)

export default router