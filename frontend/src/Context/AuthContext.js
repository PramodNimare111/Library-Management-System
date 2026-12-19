import { createContext, useEffect, useReducer } from "react"
import AuthReducer from "./AuthReducer"
import {
    clearSession,
    getStoredUser,
    saveStoredUser
} from "../utils/session"

const INITIAL_STATE = {
    user: getStoredUser(),
    isLoading: false,
    isFetching: false,
    error: false
}

/* Reads the data from the Provider and changes INITIAL_STATE */
export const AuthContext = createContext(INITIAL_STATE)

export const AuthContextProvider = ({ children }) => {
    const [state, dispatch] = useReducer(AuthReducer, INITIAL_STATE)

    /* Persist only the profile object; the token is stored separately. */
    useEffect(() => {
        saveStoredUser(state.user)
    }, [state.user])

    /* Clear the session when the API rejects an expired/invalid token. */
    useEffect(() => {
        if (typeof window === "undefined") return undefined
        const onForcedLogout = () => {
            dispatch({ type: "LOGIN_FAILURE", payload: "Session expired" })
        }
        window.addEventListener("libro:logout", onForcedLogout)
        return () => window.removeEventListener("libro:logout", onForcedLogout)
    }, [])

    const logout = () => {
        clearSession()
        dispatch({ type: "LOGIN_FAILURE", payload: false })
    }

    return (
        <AuthContext.Provider
            value={{
                user: state.user,
                isLoading: state.isLoading,
                isFetching: state.isLoading,
                error: state.error,
                dispatch,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}
