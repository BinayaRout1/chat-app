import { generateToken } from "../lib/utils.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import bcrypt from "bcryptjs";
import cloudinary from "../lib/cloudinary.js";

// signup new user
export const signup = async (req, res) => {
  const { fullName, email, password, bio } = req.body;

  try {
    if (!fullName || !email || !password || !bio) {
      return res.json({ success: false, message: "Missing Details" });
    }
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.json({ success: false, message: "Account already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      fullName,
      email,
      password: hashedPassword,
      bio,
    });

    const token = generateToken(newUser._id);

    res.json({
      success: true,
      userData: newUser,
      token,
      message: "Account created successfully",
    });
  } catch (error) {
    console.log(error.message);
    res.json({ success: false, message: error.message });
  }
};

// login user
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const userData = await User.findOne({ email });

    if (!userData) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    const isPasswordCorrect = await bcrypt.compare(password, userData.password);
    if (!isPasswordCorrect) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    const token = generateToken(userData._id);
    res.json({
      success: true,
      userData,
      token,
      message: "Login Successful",
    });
  } catch (error) {
    console.log(error.message);
    res.json({ success: false, message: error.message });
  }
};

// check if user is authenticated
export const checkAuth = (req, res) => {
  res.json({ success: true, user: req.user });
};

// update user profile
export const updateProfile = async (req, res) => {
  try {
    const { profilePic, bio, fullName } = req.body;
    const userId = req.user._id;
    let updatedUser;

    if (!profilePic) {
      updatedUser = await User.findByIdAndUpdate(
        userId,
        { bio, fullName },
        { new: true }
      );
    } else {
      const upload = await cloudinary.uploader.upload(profilePic);
      updatedUser = await User.findByIdAndUpdate(
        userId,
        { profilePic: upload.secure_url, bio, fullName },
        { new: true }
      );
    }

    res.json({ success: true, user: updatedUser });
  } catch (error) {
    console.log(error.message);
    res.json({ success: false, message: error.message });
  }
};

// block or unblock a user
export const toggleBlockUser = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const targetUserId = req.params.id;

    if (userId === targetUserId) {
      return res
        .status(400)
        .json({ success: false, message: "You cannot block yourself" });
    }

    const targetUser = await User.findById(targetUserId).select("_id fullName");
    if (!targetUser) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const me = await User.findById(userId).select("blockedUsers");
    const alreadyBlocked = me.blockedUsers.some(
      (id) => id.toString() === targetUserId
    );

    const update = alreadyBlocked
      ? { $pull: { blockedUsers: targetUserId } }
      : { $addToSet: { blockedUsers: targetUserId } };

    const updatedUser = await User.findByIdAndUpdate(userId, update, {
      new: true,
    }).select("-password");

    await Message.create({
      senderId: userId,
      receiverId: targetUserId,
      text: alreadyBlocked
        ? `You unblocked ${targetUser.fullName}`
        : `You blocked ${targetUser.fullName}`,
      messageType: "system",
      onlyVisibleTo: userId,
      seen: true,
    });

    res.json({
      success: true,
      blocked: !alreadyBlocked,
      user: updatedUser,
      message: alreadyBlocked ? "User unblocked" : "User blocked",
    });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};
