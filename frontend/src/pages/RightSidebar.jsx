import React, { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import assets from "../assets/assets";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";

const RightSidebar = () => {
  const {
    selectedUser,
    messages,
    toggleBlockSelectedUser,
    clearSelectedChatForMe,
  } = useContext(ChatContext);
  const { logout, onlineUsers } = useContext(AuthContext);
  const [msgImages, setMsgImages] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const menuRef = useRef(null);

  // get all the images from the messages and set them to state
  useEffect(() => {
    setMsgImages(messages.filter((msg) => msg.image).map((msg) => msg.image));
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    selectedUser && (
      <div
        className={`bg-[#8185B2]/10 text-white w-full relative overflow-y-scroll ${
          selectedUser ? "max-md:hidden" : ""
        }`}
      >
        <div className="absolute top-4 right-4 z-20" ref={menuRef}>
          <img
            src={assets.menu_icon}
            alt="menu"
            className="max-w-5 cursor-pointer"
            onClick={() => setMenuOpen((prev) => !prev)}
          />

          {menuOpen && (
            <div className="absolute top-full right-0 z-20 w-32 p-5 rounded-md bg-[#282142] border border-gray-600 text-gray-100">
              <p
                onClick={() => {
                  setShowBlockModal(true);
                  setMenuOpen(false);
                }}
                className="cursor-pointer text-sm"
              >
                {selectedUser.isBlockedByMe ? "Unblock User" : "Block User"}
              </p>
              <hr className="my-2 border border-gray-500" />
              <p
                onClick={() => {
                  clearSelectedChatForMe();
                  setMenuOpen(false);
                }}
                className="cursor-pointer text-sm"
              >
                Clear Chat
              </p>
            </div>
          )}
        </div>

        <div className="pt-16 flex flex-col items-center gap-2 text-xs font-light mx-auto">
          <img
            src={selectedUser?.profilePic || assets.avatar_icon}
            alt=""
            className="w-20 aspect-[1/1] rounded-full"
          />
          <h1 className="px-10 text-xl font-medium mx-auto flex items-center gap-2">
            {onlineUsers.includes(selectedUser._id) && (
              <p className="w-2 h-2 rounded-full bg-green-500"></p>
            )}
            {selectedUser.fullName}
          </h1>
          <p className="px-10 mx-auto">{selectedUser.bio}</p>
          {selectedUser.isBlockedByMe && (
            <p className="mt-2 rounded-full bg-red-500/20 px-3 py-1 text-[11px] text-red-300">
              You blocked this user
            </p>
          )}
          {selectedUser.hasBlockedMe && (
            <p className="mt-2 rounded-full bg-orange-500/20 px-3 py-1 text-[11px] text-orange-300">
              This user blocked you
            </p>
          )}
        </div>
        <hr className="border-[#ffffff50] my-4" />
        <div className="px-5 text-xs">
          <p>Media</p>
          <div className="mt-2 max-h-[200px] overflow-y-scroll grid grid-cols-2 gap-4 opacity-80">
            {msgImages.map((url, index) => (
              <div
                key={index}
                onClick={() => window.open(url)}
                className="cursor-pointer rounded"
              >
                <img src={url} alt="" className="h-full rounded-md" />
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => {
            logout();
          }}
          className="absolute bottom-5 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-purple-400 to-violet-600 text-white border-none text-sm font-light py-2 px-20 rounded-full cursor-pointer"
        >
          Logout
        </button>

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
      </div>
    )
  );
};

export default RightSidebar;
