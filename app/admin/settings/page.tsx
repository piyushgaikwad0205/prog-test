"use client"

import { useState } from "react"
import { Settings, Shield, Bell, Database, Info } from "lucide-react"

export default function SettingsPage() {
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-[#2D3A4A] mb-6">Settings</h1>

      <div className="space-y-5">
        {/* Platform Info */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
              <Info size={16} className="text-blue-500" />
            </div>
            <h2 className="font-semibold text-[#2D3A4A]">Platform Info</h2>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500 mb-1">Platform Name</p>
              <input
                defaultValue="Progrentures"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#10B981]"
              />
            </div>
            <div>
              <p className="text-gray-500 mb-1">Support Email</p>
              <input
                defaultValue="support@progrentures.com"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#10B981]"
              />
            </div>
          </div>
        </div>

        {/* Proctoring Defaults */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center">
              <Shield size={16} className="text-green-500" />
            </div>
            <h2 className="font-semibold text-[#2D3A4A]">Proctoring Defaults</h2>
          </div>
          <div className="space-y-3 text-sm">
            {[
              { label: "Enable face detection by default", defaultChecked: true },
              { label: "Enable tab-switch detection by default", defaultChecked: true },
              { label: "Enable fullscreen monitoring by default", defaultChecked: true },
            ].map((item) => (
              <label key={item.label} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked={item.defaultChecked}
                  className="w-4 h-4 rounded border-gray-300 accent-[#2D3A4A]"
                />
                <span className="text-gray-700">{item.label}</span>
              </label>
            ))}
            <div className="pt-2">
              <p className="text-gray-500 mb-1">Default max warnings before auto-submit</p>
              <input
                type="number"
                defaultValue={3}
                min={1}
                max={10}
                className="w-24 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[#10B981]"
              />
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 bg-yellow-50 rounded-lg flex items-center justify-center">
              <Bell size={16} className="text-yellow-500" />
            </div>
            <h2 className="font-semibold text-[#2D3A4A]">Notifications</h2>
          </div>
          <div className="space-y-3 text-sm">
            {[
              { label: "Notify on new exam submission", defaultChecked: true },
              { label: "Notify on proctoring violations", defaultChecked: false },
            ].map((item) => (
              <label key={item.label} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked={item.defaultChecked}
                  className="w-4 h-4 rounded border-gray-300 accent-[#2D3A4A]"
                />
                <span className="text-gray-700">{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* DB Info */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center">
              <Database size={16} className="text-purple-500" />
            </div>
            <h2 className="font-semibold text-[#2D3A4A]">Database</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-sm text-gray-600">Connected to MongoDB</span>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="px-6 py-2.5 bg-[#2D3A4A] text-white text-sm font-medium rounded-lg hover:bg-[#1e2a38] transition-colors"
        >
          {saved ? "Saved!" : "Save Settings"}
        </button>
      </div>
    </div>
  )
}
