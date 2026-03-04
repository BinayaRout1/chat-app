import { createContext, useContext, useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import toast from "react-hot-toast";

export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unseenMessages, setUnseenMessages] = useState({});

  const { socket, axios, authUser } = useContext(AuthContext);

  const bumpUserToTop = (userId) => {
    setUsers((prevUsers) => {
      const idx = prevUsers.findIndex((user) => user._id === userId);
      if (idx <= 0) return prevUsers;
      const copy = [...prevUsers];
      const [user] = copy.splice(idx, 1);
      return [user, ...copy];
    });
  };

  //func to get allusers for sidebar

  const getUsers = async () => {
    try {
      const { data } = await axios.get("/api/messages/users", {
        skipLoader: true,
      });
      if (data.success) {
        setUsers(data.users);
        setUnseenMessages(data.unseenMessages);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // func to get message for selected user
  const getMessages = async (userId) => {
    try {
      const { data } = await axios.get(`/api/messages/${userId}`, {
        skipLoader: true,
      });
      if (data.success) {
        setMessages(data.messages);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message);
    }
  };

  // func to send message to selected user
  const sendMessage = async (messageData) => {
    if (!selectedUser || !authUser) return;

    const optimisticId = `temp-${Date.now()}`;
    const optimisticMessage = {
      _id: optimisticId,
      senderId: authUser._id,
      receiverId: selectedUser._id,
      text: messageData.text || "",
      image: messageData.image || "",
      seen: false,
      pending: true,
      createdAt: new Date().toISOString(),
    };

    setMessages((prevMessages) => [...prevMessages, optimisticMessage]);

    try {
      const { data } = await axios.post(
        `/api/messages/send/${selectedUser._id}`,
        messageData,
        { skipLoader: true }
      );
      if (data.success) {
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg._id === optimisticId ? data.newMessage : msg
          )
        );
        bumpUserToTop(selectedUser._id);
      } else {
        setMessages((prevMessages) =>
          prevMessages.filter((msg) => msg._id !== optimisticId)
        );
        toast.error(data.message);
      }
    } catch (error) {
      setMessages((prevMessages) =>
        prevMessages.filter((msg) => msg._id !== optimisticId)
      );
      toast.error(error?.response?.data?.message || error.message);
    }
  };

  const toggleBlockSelectedUser = async () => {
    if (!selectedUser) return;
    const targetId = selectedUser._id || selectedUser.id;

    if (!targetId) {
      toast.error("Invalid user selected");
      return;
    }

    const userExistsInList = users.some((user) => user._id === targetId);
    if (!userExistsInList) {
      await getUsers();
      toast.error("User list refreshed. Please select the user again.");
      return;
    }

    try {
      const { data } = await axios.put(`/api/auth/block/${targetId}`);
      if (!data.success) {
        toast.error(data.message);
        return;
      }

      setUsers((prevUsers) =>
        prevUsers.map((user) =>
          user._id === selectedUser._id
            ? { ...user, isBlockedByMe: data.blocked }
            : user
        )
      );

      setSelectedUser((prevSelectedUser) =>
        prevSelectedUser
          ? { ...prevSelectedUser, isBlockedByMe: data.blocked }
          : prevSelectedUser
      );

      toast.success(data.message);
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message);
    }
  };

  const deleteMessageForMe = async (messageId) => {
    if (!messageId || messageId.toString().startsWith("temp-")) return;
    try {
      const { data } = await axios.delete(`/api/messages/delete/${messageId}`, {
        skipLoader: true,
      });
      if (data.success) {
        setMessages((prevMessages) =>
          prevMessages.filter((msg) => msg._id !== messageId)
        );
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message);
    }
  };

  const clearSelectedChatForMe = async () => {
    if (!selectedUser?._id) return;
    try {
      const { data } = await axios.put(
        `/api/messages/clear/${selectedUser._id}`,
        null,
        { skipLoader: true }
      );
      if (data.success) {
        setMessages([]);
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message);
    }
  };

  // func to subscribe to messages for selected user
  const subscribeToMessages = async () => {
    if (!socket) return;

    socket.on("newMessage", (newMessage) => {
      bumpUserToTop(newMessage.senderId);
      if (selectedUser && newMessage.senderId === selectedUser._id) {
        newMessage.seen = true;
        setMessages((prevMessages) => [...prevMessages, newMessage]);
        axios.put(`/api/messages/mark/${newMessage._id}`, null, {
          skipLoader: true,
        });
      } else {
        setUnseenMessages((prevUnseenMessages) => ({
          ...prevUnseenMessages,
          [newMessage.senderId]: prevUnseenMessages[newMessage.senderId]
            ? prevUnseenMessages[newMessage.senderId] + 1
            : 1,
        }));
      }
    });

    socket.on("messageSeen", ({ messageId }) => {
      setMessages((prevMessages) =>
        prevMessages.map((msg) =>
          msg._id === messageId ? { ...msg, seen: true } : msg
        )
      );
    });

    socket.on("messagesSeen", ({ messageIds }) => {
      const seenSet = new Set(messageIds || []);
      setMessages((prevMessages) =>
        prevMessages.map((msg) =>
          seenSet.has(msg._id) ? { ...msg, seen: true } : msg
        )
      );
    });
  };

  //func to unsubscribe from messages
  const unsubscribeFromMessages = () => {
    if (socket) socket.off("newMessage");
  };

  useEffect(() => {
    subscribeToMessages();
    return () => {
      unsubscribeFromMessages();
    };
  }, [socket, selectedUser]);

  const value = {
    messages,
    users,
    selectedUser,
    getUsers,
    getMessages,
    sendMessage,
    toggleBlockSelectedUser,
    deleteMessageForMe,
    clearSelectedChatForMe,
    setSelectedUser,
    unseenMessages,
    setUnseenMessages,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
