"use client";
import { signIn } from "next-auth/react";
import { Shield, LogIn } from "lucide-react";

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] p-4">
      <div className="bg-[#1a1a1a] p-10 rounded-2xl border border-gray-800 text-center max-w-md w-full">
        <Shield className="w-14 h-14 text-red-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">ASRP Panel</h1>
        <p className="text-gray-400 mb-6 text-sm">Login with Discord to verify your staff role and access the dashboard.</p>
        <button
          onClick={() => signIn("discord", { callbackUrl: "/staff" })}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold w-full"
        >
          <LogIn className="w-5 h-5" /> Sign in with Discord
        </button>
      </div>
    </div>
  );
}