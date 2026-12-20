import { React, useContext, useEffect, useState } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import './Header.css'
import { AuthContext } from '../Context/AuthContext'

import MenuIcon from '@material-ui/icons/Menu';
import ClearIcon from '@material-ui/icons/Clear';
import SearchIcon from '@material-ui/icons/Search';
import LocalLibraryIcon from '@material-ui/icons/LocalLibrary';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import ExitToAppIcon from '@material-ui/icons/ExitToApp';

function Header() {
    const [menutoggle, setMenutoggle] = useState(false)
    const [query, setQuery] = useState("")
    const history = useHistory()
    const location = useLocation()
    const auth = useContext(AuthContext)
    const user = auth ? auth.user : null

    const Toggle = () => {
        setMenutoggle(!menutoggle)
    }

    const closeMenu = () => {
        setMenutoggle(false)
    }

    /* keep the header search in sync with the books page query */
    useEffect(() => {
        if (location.pathname === "/books") {
            const params = new URLSearchParams(location.search)
            setQuery(params.get("q") || "")
        }
    }, [location.pathname, location.search])

    /* close the mobile menu after navigating */
    useEffect(() => {
        setMenutoggle(false)
    }, [location.pathname, location.search])

    const submitSearch = (e) => {
        e.preventDefault()
        closeMenu()
        const q = query.trim()
        history.push(q ? `/books?q=${encodeURIComponent(q)}` : "/books")
    }

    const handleLogout = () => {
        closeMenu()
        if (auth?.logout) auth.logout()
        history.push("/")
    }

    const isActive = (path) =>
        path === "/" ? location.pathname === "/" : location.pathname.startsWith(path)

    const dashboardPath = user
        ? (user.isAdmin ? "/dashboard@admin" : "/dashboard@member")
        : "/signin"

    const searchField = (extraClass) => (
        <form className={`header-search ${extraClass}`} onSubmit={submitSearch} role="search">
            <SearchIcon className="header-search-icon" />
            <input
                className="search-input"
                type="text"
                placeholder="Search a Book"
                aria-label="Search a book"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="header-search-go" aria-label="Search">
                <ArrowForwardIcon />
            </button>
        </form>
    )

    return (
        <header className="header">
            <Link to="/" className="logo-nav" onClick={closeMenu} aria-label="Libro home">
                <span className="logo-mark">
                    <LocalLibraryIcon />
                </span>
                <span className="logo-words">
                    <span className="logo-name">Libro<span className="logo-dot">.</span></span>
                    <span className="logo-sub">Modern Library</span>
                </span>
            </Link>

            <div className="header-center">
                {searchField("header-search-desktop")}
            </div>

            <div className="nav-right">
                <ul id="primary-navigation" className={menutoggle ? "nav-options active" : "nav-options"} aria-label="Primary navigation">
                    <li className="option option-mobile-search">
                        {searchField("header-search-mobile")}
                    </li>
                    <li className="option" onClick={closeMenu}>
                        <Link className={isActive("/") ? "nav-link active" : "nav-link"} aria-current={isActive("/") ? "page" : undefined} to="/">Home</Link>
                    </li>
                    <li className="option" onClick={closeMenu}>
                        <Link className={isActive("/books") ? "nav-link active" : "nav-link"} aria-current={isActive("/books") ? "page" : undefined} to="/books">Explore Books</Link>
                    </li>
                    {user && (
                        <li className="option" onClick={closeMenu}>
                            <Link className={location.pathname.startsWith("/dashboard") ? "nav-link active" : "nav-link"} aria-current={location.pathname.startsWith("/dashboard") ? "page" : undefined} to={dashboardPath}>
                                Dashboard
                            </Link>
                        </li>
                    )}
                    <li className="option option-cta">
                        {user ? (
                            <button type="button" className="nav-cta nav-logout" onClick={handleLogout}>
                                Logout
                                <ExitToAppIcon aria-hidden="true" />
                            </button>
                        ) : (
                            <Link className="nav-cta" to="/signin" onClick={closeMenu}>
                                Sign in
                                <ArrowForwardIcon aria-hidden="true" />
                            </Link>
                        )}
                    </li>
                </ul>

                <div
                    className="mobile-menu"
                    onClick={Toggle}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            Toggle()
                        }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={menutoggle ? "Close menu" : "Open menu"}
                    aria-expanded={menutoggle}
                    aria-controls="primary-navigation"
                >
                    {menutoggle ? (
                        <ClearIcon className="menu-icon" aria-hidden="true" />
                    ) : (
                        <MenuIcon className="menu-icon" aria-hidden="true" />
                    )}
                </div>
            </div>
        </header>
    )
}

export default Header
