import React, { useContext, useState } from 'react'
import './Signin.css'
import axios from 'axios'
import { AuthContext } from '../Context/AuthContext.js'
import { clearSession, saveStoredUser, saveToken } from '../utils/session.js'
import Switch from '@material-ui/core/Switch';
import LocalLibraryIcon from '@material-ui/icons/LocalLibrary';
import AccessTimeIcon from '@material-ui/icons/AccessTime';
import BookmarkBorderIcon from '@material-ui/icons/BookmarkBorder';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';

function Signin() {
    const [isStudent, setIsStudent] = useState(true)
    const [admissionId, setAdmissionId] = useState()
    const [employeeId, setEmployeeId] = useState()
    const [password, setPassword] = useState()
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")
    const { dispatch } = useContext(AuthContext)

    const API_URL = process.env.REACT_APP_API_URL

    const loginCall = async (userCredential, dispatch) => {
        dispatch({ type: "LOGIN_START" });
        try {
            const res = await axios.post(API_URL + "api/auth/signin", userCredential);
            const data = res.data && typeof res.data === "object" ? res.data : {};
            const { token, ...safeUser } = data;
            if (token) saveToken(token);
            saveStoredUser(safeUser);
            dispatch({ type: "LOGIN_SUCCESS", payload: safeUser });
        }
        catch (err) {
            clearSession();
            dispatch({ type: "LOGIN_FAILURE", payload: err })
            setError("Wrong Password Or Username")
        }
    }

    const handleForm = (e) => {
        e.preventDefault()
        isStudent
            ? loginCall({ admissionId, password }, dispatch)
            : loginCall({ employeeId, password }, dispatch)
    }

    return (
        <div className='signin-container'>
            <div className="signin-glow signin-glow-one" aria-hidden="true"></div>
            <div className="signin-glow signin-glow-two" aria-hidden="true"></div>

            <div className="signin-shell">
                <div className="signin-visual">
                    <a href="/" className="signin-brand">
                        <span className="signin-brand-mark"><LocalLibraryIcon /></span>
                        <span>Libro<span className="signin-brand-dot">.</span></span>
                    </a>

                    <div className="signin-visual-body">
                        <span className="signin-quote-mark">&ldquo;</span>
                        <h1>
                            A world of stories,
                            <br />
                            <em>one shelf away.</em>
                        </h1>
                        <p>
                            Sign in to browse the catalogue, reserve your next read and
                            keep every due date in one calm place.
                        </p>
                    </div>

                    <ul className="signin-perks">
                        <li><BookmarkBorderIcon /> Reserve online, collect on your date</li>
                        <li><AccessTimeIcon /> Keep every book for 10 quiet days</li>
                    </ul>

                    <a href="/" className="signin-back">
                        <ArrowBackIcon /> Back to home
                    </a>
                </div>

                <div className="signin-card">
                    <form onSubmit={handleForm}>
                        <p className="signin-kicker">Welcome back</p>
                        <h2 className="signin-title">Log in to your account</h2>
                        <p className="signin-subtitle">
                            Use your campus ID to open the library.
                        </p>

                        <div className="persontype-question">
                            <div className="persontype-label">
                                <strong>{isStudent ? "Student access" : "Staff access"}</strong>
                                <span>
                                    {isStudent
                                        ? "Sign in with your admission ID"
                                        : "Sign in with your employee ID"}
                                </span>
                            </div>
                            <div className="persontype-toggle">
                                <span className={isStudent ? "toggle-text active" : "toggle-text"}>Student</span>
                                <Switch
                                    checked={!isStudent}
                                    onChange={() => {
                                        setIsStudent(!isStudent)
                                        setError("")
                                        setNotice("")
                                    }}
                                    color="primary"
                                    inputProps={{ "aria-label": "Toggle staff login" }}
                                />
                                <span className={!isStudent ? "toggle-text active" : "toggle-text"}>Staff</span>
                            </div>
                        </div>

                        <div className="error-message" role="alert">
                            <p>{error}</p>
                        </div>

                        <div className="signin-fields">
                            <label htmlFor={isStudent ? "admissionId" : "employeeId"}>
                                {isStudent ? "Admission ID" : "Employee ID"}
                            </label>
                            <input
                                className='signin-textbox'
                                id={isStudent ? "admissionId" : "employeeId"}
                                type="text"
                                placeholder={isStudent ? "Enter Admission ID" : "Enter Employee ID"}
                                name={isStudent ? "admissionId" : "employeeId"}
                                autoComplete="username"
                                required
                                onChange={(e) => { isStudent ? setAdmissionId(e.target.value) : setEmployeeId(e.target.value) }}
                            />
                            <label htmlFor="password">Password</label>
                            <input
                                className='signin-textbox'
                                id="password"
                                type="password"
                                minLength='6'
                                placeholder="Enter Password"
                                name="psw"
                                autoComplete="current-password"
                                required
                                onChange={(e) => { setPassword(e.target.value) }}
                            />
                        </div>

                        <button className="signin-button" type="submit">
                            Log In
                            <ArrowForwardIcon />
                        </button>

                        <div className="signin-links">
                            <button
                                type="button"
                                className="forget-pass"
                                onClick={() => {
                                    setError("")
                                    setNotice("Password resets are handled by the librarian. Please visit the front desk with your campus ID.")
                                }}
                            >
                                Forgot password?
                            </button>
                        </div>
                        {notice && <p className="signin-notice" role="status">{notice}</p>}
                    </form>
                    <div className='signup-option'>
                        <h1 className="signup-question">
                            Don't have an account ? <span><u> Contact the Librarian</u></span>
                        </h1>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Signin
