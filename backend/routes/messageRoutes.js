import express from "express";
import { protectRoute } from "../middleware/auth.js";
import {
  clearChatForMe,
  deleteMessageForMe,
  getMessages,
  getusersForSidebar,
  markMessageAsSeen,
  sendMessage,
} from "../controllers/messageController.js";

const messageRouter = express.Router();

// ✅ static first
messageRouter.get("/users", protectRoute, getusersForSidebar);
messageRouter.put("/mark/:id", protectRoute, markMessageAsSeen);
messageRouter.delete("/delete/:id", protectRoute, deleteMessageForMe);
messageRouter.put("/clear/:id", protectRoute, clearChatForMe);

// ✅ dynamic after static
messageRouter.get("/:id", protectRoute, getMessages);

// ✅ send message
messageRouter.post("/send/:id", protectRoute, sendMessage);

export default messageRouter;
