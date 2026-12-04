"use client"

import { useState } from "react"

import Register from "@modules/account/components/register"
import Login from "@modules/account/components/login"
import { LOGIN_VIEW } from "@modules/account/login-view"

const LoginTemplate = ({ initialView = LOGIN_VIEW.SIGN_IN }: { initialView?: LOGIN_VIEW }) => {
  const [currentView, setCurrentView] = useState(initialView)

  return (
    <div className="w-full flex justify-center py-4 small:py-8">
      {currentView === LOGIN_VIEW.SIGN_IN ? (
        <Login setCurrentView={setCurrentView} />
      ) : (
        <Register setCurrentView={setCurrentView} />
      )}
    </div>
  )
}

export default LoginTemplate
