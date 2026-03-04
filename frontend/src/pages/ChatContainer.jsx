import React, { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import assets from "../assets/assets";
import { formatMessageTime } from "../lib/utils";
import { ChatContext } from "../context/ChatContext.jsx";
import { AuthContext } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";
import { IoCheckmark, IoCheckmarkDone, IoTimeOutline } from "react-icons/io5";
import { FiTrash2 } from "react-icons/fi";

const ChatContainer = () => {
  const {
    messages,
    selectedUser,
    setSelectedUser,
    sendMessage,
    getMessages,
    deleteMessageForMe,
    clearSelectedChatForMe,
    toggleBlockSelectedUser,
  } = useContext(ChatContext);
  const { authUser, onlineUsers } = useContext(AuthContext);

  const scrollEnd = useRef();
  const avatarRef = useRef(null);
  const [input, setInput] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showClearChatModal, setShowClearChatModal] = useState(false);
  const [showProfilePreview, setShowProfilePreview] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [previewRect, setPreviewRect] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const isChatInputDisabled = selectedUser?.isBlockedByMe || false;

  const renderMessageStatus = (msg) => {
    if (msg.pending) {
      return <IoTimeOutline className="text-gray-400" size={14} />;
    }
    if (msg.seen) {
      return <IoCheckmarkDone className="text-sky-400" size={15} />;
    }
    return <IoCheckmark className="text-gray-400" size={14} />;
  };

  const getDateKey = (dateValue) => {
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return "invalid-date";
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  };

  const getDateLabel = (dateValue) => {
    const messageDate = new Date(dateValue);
    if (Number.isNaN(messageDate.getTime())) return "Recent";
    const today = new Date();

    const messageStart = new Date(
      messageDate.getFullYear(),
      messageDate.getMonth(),
      messageDate.getDate()
    );
    const todayStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const diffDays = Math.floor(
      (todayStart.getTime() - messageStart.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) {
      return messageDate.toLocaleDateString(undefined, { weekday: "long" });
    }

    return messageDate.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // handle sending message
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (isChatInputDisabled) return null;
    if (input.trim() === "") return null;
    await sendMessage({ text: input.trim() });
    setInput("");
  };

  // handle sending an image
  const handleSendImage = async (e) => {
    if (isChatInputDisabled) return;
    const file = e.target.files[0];
    if (!file || !file.type.startsWith("image/")) {
      toast.error("Select an image file");
      return;
    }
    const reader = new FileReader();

    reader.onload = async () => {
      await sendMessage({ image: reader.result });
      e.target.value = "";
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (selectedUser) {
      getMessages(selectedUser._id);
    }
  }, [selectedUser]);

  useEffect(() => {
    if (scrollEnd.current && messages) {
      scrollEnd.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [selectedUser?._id]);

  const openProfilePreview = () => {
    if (!avatarRef.current) return;
    const rect = avatarRef.current.getBoundingClientRect();
    const size = Math.min(window.innerWidth * 0.5, 420);

    setPreviewRect(rect);
    setPreviewTarget({
      top: window.innerHeight / 2 - size / 2,
      left: window.innerWidth / 2 - size / 2,
      width: size,
      height: size,
    });
    setShowProfilePreview(true);
    requestAnimationFrame(() => setPreviewExpanded(true));
  };

  const closeProfilePreview = () => {
    setPreviewExpanded(false);
    setTimeout(() => {
      setShowProfilePreview(false);
      setPreviewRect(null);
      setPreviewTarget(null);
    }, 260);
  };

  const selectedUserId = selectedUser?._id;
  const chatTimeline = selectedUserId
    ? messages
        .map((msg) => ({
          type: msg.messageType === "system" ? "notice" : "message",
          createdAt: msg.createdAt || new Date().toISOString(),
          data: msg,
          sortKey: new Date(msg.createdAt || Date.now()).getTime(),
        }))
        .filter((item) => !Number.isNaN(item.sortKey))
        .sort((a, b) => a.sortKey - b.sortKey)
    : [];

  return selectedUser ? (
    <div className="h-full overflow-scroll relative backdrop-blur-lg">
      {/*-------HEADER-------*/}
      <div className="flex items-center gap-3 py-3 mx-4 border-b border-stone-500">
        <img
          ref={avatarRef}
          src={selectedUser.profilePic || assets.avatar_icon}
          alt=""
          className="w-8 rounded-full cursor-pointer"
          onClick={openProfilePreview}
        />
        <p className="flex-1 text-lg text-white flex items-center gap-2">
          {selectedUser.fullName}
          {onlineUsers.includes(selectedUser._id) && (
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
          )}
        </p>
        <img
          onClick={() => setSelectedUser(null)}
          src={assets.arrow_icon}
          alt=""
          className="md:hidden max-w-7"
        />
        <div className="relative md:hidden">
          <img
            src={assets.menu_icon}
            alt="menu"
            className="max-w-5 cursor-pointer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          />
          {mobileMenuOpen && (
            <div className="absolute top-full right-0 z-20 w-32 p-5 rounded-md bg-[#282142] border border-gray-600 text-gray-100">
              <p
                onClick={() => {
                  setShowBlockModal(true);
                  setMobileMenuOpen(false);
                }}
                className="cursor-pointer text-sm"
              >
                {selectedUser.isBlockedByMe ? "Unblock User" : "Block User"}
              </p>
              <hr className="my-2 border border-gray-500" />
              <p
                onClick={() => {
                  setShowClearChatModal(true);
                  setMobileMenuOpen(false);
                }}
                className="cursor-pointer text-sm"
              >
                Clear Chat
              </p>
            </div>
          )}
        </div>
        <img src={assets.help_icon} alt="" className="max-md:hidden max-w-5" />
      </div>

      {showProfilePreview &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] cursor-pointer"
            onClick={closeProfilePreview}
          >
            <img
              src={selectedUser.profilePic || assets.avatar_icon}
              alt=""
              className="fixed rounded-2xl shadow-2xl transition-all duration-300 ease-out"
              style={
                previewRect && previewTarget
                  ? {
                      top: previewExpanded ? previewTarget.top : previewRect.top,
                      left: previewExpanded
                        ? previewTarget.left
                        : previewRect.left,
                      width: previewExpanded
                        ? previewTarget.width
                        : previewRect.width,
                      height: previewExpanded
                        ? previewTarget.height
                        : previewRect.height,
                    }
                  : undefined
              }
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}

      {showClearChatModal &&
        createPortal(
          <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/40 px-4">
            <div className="w-full max-w-sm rounded-xl border border-[#3a3b40] bg-[#1f2126] p-5 text-white shadow-2xl">
              <h3 className="text-base font-medium">Clear chat?</h3>
              <p className="mt-2 text-sm text-gray-300">
                This will clear messages only for you. The other user will still
                see the chat.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowClearChatModal(false)}
                  className="rounded-md border border-gray-600 px-4 py-2 text-sm hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearSelectedChatForMe();
                    setShowClearChatModal(false);
                  }}
                  className="rounded-md bg-red-500 px-4 py-2 text-sm hover:bg-red-600"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {showBlockModal &&
        createPortal(
          <div className="fixed inset-0 z-[141] flex items-center justify-center bg-black/40 px-4">
            <div className="w-full max-w-sm rounded-xl border border-[#3a3b40] bg-[#1f2126] p-5 text-white shadow-2xl">
              <h3 className="text-base font-medium">
                {selectedUser.isBlockedByMe ? "Unblock user?" : "Block user?"}
              </h3>
              <p className="mt-2 text-sm text-gray-300">
                {selectedUser.isBlockedByMe
                  ? "You will be able to send and receive messages again."
                  : "You will not be able to send or receive messages in this chat."}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBlockModal(false)}
                  className="rounded-md border border-gray-600 px-4 py-2 text-sm hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleBlockSelectedUser();
                    setShowBlockModal(false);
                  }}
                  className="rounded-md bg-red-500 px-4 py-2 text-sm hover:bg-red-600"
                >
                  {selectedUser.isBlockedByMe ? "Unblock" : "Block"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/*-------Chat Area-------*/}
      <div className="flex flex-col h-[calc(100%-120px)] overflow-y-scroll p-3 pb-6">
        <div className="mx-auto mb-3 rounded-full border border-amber-300/30 bg-amber-500/10 px-4 py-1 text-[11px] text-amber-200">
          Messages are end-to-end encrypted.
        </div>
        {chatTimeline.map((item, index) => {
          const currentDateKey = getDateKey(item.createdAt);
          const previousDateKey =
            index > 0 ? getDateKey(chatTimeline[index - 1].createdAt) : null;
          const showDateSeparator = currentDateKey !== previousDateKey;
          const msg = item.data;

          return (
            <React.Fragment key={msg._id || index}>
              {showDateSeparator && (
                <div className="mx-auto mb-3 mt-1 rounded-full border border-slate-300/20 bg-slate-500/10 px-3 py-1 text-[11px] text-slate-200">
                  {getDateLabel(item.createdAt)}
                </div>
              )}
              {item.type === "notice" ? (
                <div className="mx-auto mb-2 rounded-full border border-red-300/30 bg-red-500/10 px-4 py-1 text-[11px] text-red-200">
                  {msg.text}
                </div>
              ) : (
                <div
                  className={`group mb-2 flex items-end gap-2 ${
                    msg.senderId === authUser._id
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  {msg.image ? (
                    <div
                      className={`rounded-2xl p-1 ${
                        msg.senderId === authUser._id
                          ? "bg-gradient-to-br from-fuchsia-500 to-violet-700"
                          : "bg-[#2f3034]"
                      }`}
                    >
                      <img
                        src={msg.image}
                        alt=""
                        className="max-w-[230px] rounded-xl"
                      />
                    </div>
                  ) : (
                    <p
                      className={`px-3 py-2 max-w-[240px] md:text-sm font-light rounded-2xl break-words text-white ${
                        msg.senderId === authUser._id
                          ? "rounded-br-md bg-gradient-to-br from-fuchsia-500 to-violet-700"
                          : "rounded-bl-md bg-[#2f3034] border border-[#3a3b40]"
                      }`}
                    >
                      {msg.text}
                    </p>
                  )}
                  <div className="mt-1 flex items-center gap-1 text-xs">
                    <p className="text-gray-500">
                      {formatMessageTime(msg.createdAt)}
                    </p>
                    {msg.senderId === authUser._id && renderMessageStatus(msg)}
                    <button
                      type="button"
                      onClick={() => deleteMessageForMe(msg._id)}
                      className="ml-1 opacity-0 transition group-hover:opacity-100 text-gray-400 hover:text-red-300 disabled:opacity-20"
                      disabled={msg.pending}
                      title="Delete for me"
                    >
                      <FiTrash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
        <div ref={scrollEnd}></div>
      </div>

      {/*-----Bottom Area-----*/}
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 p-3 bg-gray-800/20">
        <div className="flex-1 flex items-center bg-gray-100/12 px-3 rounded-full">
          <input
            onChange={(e) => setInput(e.target.value)}
            value={input}
            onKeyDown={(e) => (e.key === "Enter" ? handleSendMessage(e) : null)}
            type="text"
            placeholder={
              isChatInputDisabled ? "You cannot send messages" : "Send a message"
            }
            disabled={isChatInputDisabled}
            className="flex-1 text-sm p-3 border-none rounded-lg outline-none text-white placeholder-gray-400"
          />
          <input
            onChange={handleSendImage}
            type="file"
            id="image"
            accept="image/png, image/jpeg"
            disabled={isChatInputDisabled}
            hidden
          />
          <label
            htmlFor="image"
            className={isChatInputDisabled ? "pointer-events-none opacity-40" : ""}
          >
            <img
              src={assets.gallery_icon}
              alt=""
              className="w-5 mr-2 cursor-pointer"
            />
          </label>
        </div>
        <img
          onClick={handleSendMessage}
          src={assets.send_button}
          alt=""
          className={`w-7 ${isChatInputDisabled ? "opacity-40" : "cursor-pointer"}`}
        />
      </div>
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center gap-2 text-gray-500 bg-white/10 max-md:hidden">
      <img src={assets.logo_icon} alt="" className="max-w-16" />
      <p className="text-lg font-medium text-white">Chat anytime, anywhere</p>
    </div>
  );
};

export default ChatContainer;
