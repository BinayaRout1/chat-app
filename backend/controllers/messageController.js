import Message from "../models/Message.js";
import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";
import { io, userScocketMap } from "../server.js";

const getBlockState = (me, otherUser) => {
  const myBlockedSet = new Set((me.blockedUsers || []).map((id) => id.toString()));
  const otherBlockedSet = new Set(
    (otherUser.blockedUsers || []).map((id) => id.toString())
  );

  return {
    isBlockedByMe: myBlockedSet.has(otherUser._id.toString()),
    hasBlockedMe: otherBlockedSet.has(me._id.toString()),
  };
};

// Get all users except the logged-in user
export const getusersForSidebar = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const users = await User.find({ _id: { $ne: userId } }).select("-password");

    // Count unseen + fetch last visible message timestamp for sidebar ordering
    const unseenMessages = {};
    const usersWithActivity = await Promise.all(
      users.map(async (user) => {
        const unseen = await Message.find({
        senderId: user._id,
        receiverId: userId,
        seen: false,
        deletedFor: { $ne: userId },
        $or: [{ onlyVisibleTo: { $exists: false } }, { onlyVisibleTo: userId }],
        });

        if (unseen.length > 0) {
          unseenMessages[user._id] = unseen.length;
        }

        const lastMessage = await Message.findOne({
          deletedFor: { $ne: userId },
          $and: [
            {
              $or: [
                { onlyVisibleTo: { $exists: false } },
                { onlyVisibleTo: userId },
              ],
            },
            {
              $or: [
                { senderId: userId, receiverId: user._id },
                { senderId: user._id, receiverId: userId },
              ],
            },
          ],
        })
          .sort({ createdAt: -1 })
          .select("createdAt");

        const { isBlockedByMe, hasBlockedMe } = getBlockState(req.user, user);
        const userObj = user.toObject();
        delete userObj.blockedUsers;

        return {
          ...userObj,
          isBlockedByMe,
          hasBlockedMe,
          lastActivityAt: lastMessage ? lastMessage.createdAt : null,
        };
      })
    );

    usersWithActivity.sort((a, b) => {
      const aTime = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
      const bTime = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
      return bTime - aTime;
    });

    res.json({ success: true, users: usersWithActivity, unseenMessages });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all messages for a selected user
export const getMessages = async (req, res) => {
  try {
    const { id: selectedUserId } = req.params;
    const myId = req.user._id;
    const unseenMessages = await Message.find(
      {
        senderId: selectedUserId,
        receiverId: myId,
        seen: false,
        deletedFor: { $ne: myId },
      },
      { _id: 1, senderId: 1 }
    );

    const messages = await Message.find({
      deletedFor: { $ne: myId },
      $and: [
        {
          $or: [{ onlyVisibleTo: { $exists: false } }, { onlyVisibleTo: myId }],
        },
        {
          $or: [
            { senderId: myId, receiverId: selectedUserId },
            { senderId: selectedUserId, receiverId: myId },
          ],
        },
      ],
    });

    // Mark messages from selected user as seen
    await Message.updateMany(
      { _id: { $in: unseenMessages.map((msg) => msg._id) } },
      { seen: true }
    );

    // notify sender in real-time that their messages are seen
    const senderSocketId = userScocketMap[selectedUserId];
    if (senderSocketId && unseenMessages.length > 0) {
      io.to(senderSocketId).emit("messagesSeen", {
        messageIds: unseenMessages.map((msg) => msg._id.toString()),
      });
    }

    res.json({ success: true, messages });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mark a specific message as seen
export const markMessageAsSeen = async (req, res) => {
  try {
    const { id } = req.params;
    const myId = req.user._id;
    const updatedMessage = await Message.findOneAndUpdate(
      {
        _id: id,
        receiverId: myId,
        deletedFor: { $ne: myId },
      },
      { seen: true },
      { new: true }
    );

    if (updatedMessage) {
      const senderSocketId = userScocketMap[updatedMessage.senderId.toString()];
      if (senderSocketId) {
        io.to(senderSocketId).emit("messageSeen", {
          messageId: updatedMessage._id.toString(),
        });
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Send a message to a selected user
export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const receiverId = req.params.id;
    const senderId = req.user._id;
    const receiver = await User.findById(receiverId).select("blockedUsers");

    if (!receiver) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { isBlockedByMe, hasBlockedMe } = getBlockState(req.user, receiver);
    if (isBlockedByMe) {
      return res.status(403).json({
        success: false,
        message: "Message blocked. Unblock the user to continue",
      });
    }

    let imageUrl;
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    const newMessage = await Message.create(
      hasBlockedMe
        ? {
            senderId,
            receiverId,
            text,
            image: imageUrl,
            // Keep message only in sender chat when receiver has blocked sender.
            onlyVisibleTo: senderId,
          }
        : {
            senderId,
            receiverId,
            text,
            image: imageUrl,
          }
    );

    if (!hasBlockedMe) {
      // Emit the new message to the receiver's socket
      const receiverSocketId = userScocketMap[receiverId];
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("newMessage", newMessage);
      }
    }

    res.json({ success: true, newMessage });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete one message only for current user
export const deleteMessageForMe = async (req, res) => {
  try {
    const myId = req.user._id;
    const messageId = req.params.id;

    const message = await Message.findOne({
      _id: messageId,
      $or: [{ senderId: myId }, { receiverId: myId }],
    });

    if (!message) {
      return res
        .status(404)
        .json({ success: false, message: "Message not found" });
    }

    await Message.findByIdAndUpdate(messageId, {
      $addToSet: { deletedFor: myId },
    });

    res.json({ success: true, message: "Message deleted for you" });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Clear full chat only for current user
export const clearChatForMe = async (req, res) => {
  try {
    const myId = req.user._id;
    const otherUserId = req.params.id;

    await Message.updateMany(
      {
        $or: [
          { senderId: myId, receiverId: otherUserId },
          { senderId: otherUserId, receiverId: myId },
        ],
      },
      { $addToSet: { deletedFor: myId } }
    );

    res.json({ success: true, message: "Chat cleared for you" });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};
