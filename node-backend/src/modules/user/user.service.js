import crypto from "node:crypto";
import { generateHash } from '../../utils/security/hashing.security.js';
import userModel from './../../DB/models/user.model.js';

//*create user
export const createUser = async (req, res, next) => {
    try {
        const {
            name,
            code,
            email,
            role
        } = req.body;
        //* Validation
        if (!name || !code || !email || !role) {
            return res.status(400).json({
                message: "name, code, email and role are required"
            });
        }

        //* Validate role
        const allowedRoles = [
            "admin",
            "supervisor",
            "worker"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                message: "Invalid role"
            });
        }


        //* Supervisor can create workers only
        if (
            req.user.role === "supervisor" &&
            role !== "worker"
        ) {
            return res.status(403).json({
                message: "Supervisor can create workers only"
            });
        }

        //* Check code
        const existingCode = await userModel.findOne({ code });

        if (existingCode) {
            return res.status(409).json({
                message: "Code already exists"
            });
        }

        // Check email
        const existingEmail = await userModel.findOne({ email });

        if (existingEmail) {
            return res.status(409).json({
                message: "Email already exists"
            });
        }

        // Temporary password
        const temporaryPassword = crypto.randomBytes(9).toString("base64url") + "A1!";

        const hashedPassword = generateHash({ plaintext: temporaryPassword })

        const user = await userModel.create({
            name,
            code,
            email,
            password: hashedPassword,
            role,
            isActive: true,
            mustChangePassword: true,
            createdBy: req.user._id
        });

        return res.status(201).json({
            message: "user created successfully",
            temporaryPassword,
            user: {
                id: user._id,
                name: user.name,
                code: user.code,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            },

        });

    } catch (err) {
        res.status(500).json({
            message: "Server err",
            err: err.message,
        });
    }
};

//*Get all users
export const getAllUsers = async (req, res, next) => {
    try {

        const users = await userModel.find()
            .select("-password")


        return res.status(200).json({
            message: "Users retrieved successfully",
            users
        });

    } catch (err) {
        res.status(500).json({
            message: "Server err.",
            err: err.message,
        });
    }
};

//*Get user by id
export const getUserById = async (req, res, next) => {
    try {

        const { id } = req.params;

        const user = await userModel.findById(id)
            .select("-password")

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            user
        });

    } catch (err) {
        res.status(500).json({
            message: "Server err.",
            err: err.message,
        });
    }
};

//*Edit user
export const updateUser = async (req, res, next) => {
    try {

        const { id } = req.params;
        const {
            name,
            email,
            code,
            role
        } = req.body;

        const user = await userModel.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (code && code !== user.code) {

            const existingCode = await userModel.findOne({ code });

            if (existingCode) {
                return res.status(409).json({
                    message: "Code already exists"
                });
            }

            user.code = code;
        }

        if (email && email !== user.email) {

            const existingEmail = await userModel.findOne({ email });

            if (existingEmail) {
                return res.status(409).json({
                    message: "Email already exists"
                });
            }

            user.email = email;
        }

        if (name) {
            user.name = name;
        }

        if (role) {
            if (req.user.role !== "admin") return res.status(403).json({ message: "Only admin can change roles" });

            const allowedRoles = [
                "admin",
                "supervisor",
                "worker"
            ];

            if (!allowedRoles.includes(role)) {
                return res.status(400).json({
                    message: "Invalid role"
                });
            }

            user.role = role;
        }

        await user.save();

        return res.status(200).json({
            message: "User updated successfully",
            user: {
                id: user._id,
                name: user.name,
                code: user.code,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });

    } catch (err) {
        res.status(500).json({
            message: "Server err.",
            err: err.message,
        });
    }
};

// //*update user status
export const updateUserStatus = async (req, res, next) => {
    try {

        const { id } = req.params;
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                message: "isActive must be true or false"
            });
        }

        const user = await userModel.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({
                message: "You cannot deactivate yourself"
            });
        }

        user.isActive = isActive;
        user.tokenVersion += 1;

        await user.save();

        return res.status(200).json({
            message: isActive
                ? "User activated successfully"
                : "User deactivated successfully"
        });

    } catch (err) {
        res.status(500).json({
            message: "Server err.",
            err: err.message,
        });
    }
};

// //*Reset password
export const resetUserPassword = async (req, res, next) => {
    try {

        const { id } = req.params;

        const user = await userModel.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const temporaryPassword = crypto.randomBytes(9).toString("base64url") + "A1!";

        const hashedPassword =  generateHash(
            { plaintext: temporaryPassword }
        );

        user.password = hashedPassword;
        user.mustChangePassword = true;
        user.tokenVersion += 1;

        await user.save();

        return res.status(200).json({
            message: "Password reset successfully",
            temporaryPassword
        });

    } catch (err) {
        res.status(500).json({
            message: "Server err.",
            err: err.message,
        });
    }
};

