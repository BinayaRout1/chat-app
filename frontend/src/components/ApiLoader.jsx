import React from "react";

const ApiLoader = ({ isVisible }) => {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
      <div className="flex items-center gap-3 rounded-xl border border-white/25 bg-black/70 px-4 py-3 text-white shadow-lg">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
        <p className="text-sm font-medium">Please wait...</p>
      </div>
    </div>
  );
};

export default ApiLoader;
