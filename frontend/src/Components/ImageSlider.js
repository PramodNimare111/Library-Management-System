import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import './ImageSlider.css'
import { bookCover } from '../utils/bookImage'

import ArrowForwardIcon from '@material-ui/icons/ArrowForward'
import LocalLibraryIcon from '@material-ui/icons/LocalLibrary'
import AccessTimeIcon from '@material-ui/icons/AccessTime'
import BookmarkBorderIcon from '@material-ui/icons/BookmarkBorder'
import MenuBookIcon from '@material-ui/icons/MenuBook'

const ROOM_PHOTO = "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80"

const FALLBACK_BOOKS = [
    { _id: "a", bookName: "The Midnight Library", author: "Matt Haig" },
    { _id: "b", bookName: "Atomic Habits", author: "James Clear" },
    { _id: "c", bookName: "The Alchemist", author: "Paulo Coelho" }
]

function ImageSlider() {
    const API_URL = process.env.REACT_APP_API_URL
    const [featured, setFeatured] = useState([])

    useEffect(() => {
        const loadFeatured = async () => {
            try {
                const response = await axios.get(API_URL + "api/books/allbooks")
                setFeatured((response.data || []).slice(0, 3))
            } catch (err) {
                // Featured books are optional; the fallback shelf renders instead.
            }
        }
        loadFeatured()
    }, [API_URL])

    const books = featured.length > 0 ? featured : FALLBACK_BOOKS

    return (
        <section className="slider hero">
            <div className="hero-paper" aria-hidden="true"></div>

            <div className="hero-inner">
                <div className="hero-copy">
                    <span className="hero-kicker">
                        <span className="hero-kicker-dot"></span>
                        Campus library · Open today, 9:00 – 20:00
                    </span>
                    <h1 className="hero-title">
                        <em>Libro.</em>
                        <br />
                        Modern library
                    </h1>
                    <p className="hero-lead">
                        Wander the shelves, place a hold from anywhere and collect your
                        copy at the front desk. Every loan gives you ten unhurried days —
                        and if a pickup is missed, the book goes back on the shelf for
                        the next reader.
                    </p>
                    <div className="hero-actions">
                        <Link to="/books" className="hero-btn hero-btn-primary">
                            Browse the books
                            <ArrowForwardIcon />
                        </Link>
                        <Link to="/signin" className="hero-btn hero-btn-ghost">
                            <LocalLibraryIcon />
                            Member sign in
                        </Link>
                    </div>
                    <div className="hero-perks">
                        <span className="hero-perk">
                            <AccessTimeIcon /> 10-day loans
                        </span>
                        <span className="hero-perk">
                            <BookmarkBorderIcon /> Reserve &amp; collect
                        </span>
                        <span className="hero-perk">
                            <MenuBookIcon /> One issued + one reserved
                        </span>
                    </div>
                </div>

                <div className="hero-visual">
                    <div className="hero-room">
                        <img
                            src={ROOM_PHOTO}
                            alt="Rows of books inside the library reading room"
                        />
                        <span className="hero-room-tag">
                            <LocalLibraryIcon /> The reading room
                        </span>
                    </div>

                    <div className="hero-shelf">
                        <div className="hero-shelf-books">
                            {books.slice(0, 3).map((book, index) => (
                                <Link
                                    to={`/book/${book._id}`}
                                    key={book._id || index}
                                    className={`hero-book hero-book-${index + 1}`}
                                    title={book.bookName}
                                >
                                    <img src={bookCover(book)} alt={book.bookName} />
                                </Link>
                            ))}
                        </div>
                        <div className="hero-shelf-plank">
                            <span className="hero-shelf-label">Featured this week</span>
                            <span className="hero-shelf-note">
                                Ask the desk if you can’t find a title
                            </span>
                        </div>
                    </div>

                    <div className="hero-card" aria-hidden="true">
                        <div className="hero-card-head">
                            <span>Libro Library</span>
                            <span>No. 0042</span>
                        </div>
                        <p className="hero-card-title">Date Due</p>
                        <div className="hero-card-stamps">
                            <span>10 days</span>
                            <span>Return at desk</span>
                        </div>
                        <div className="hero-card-line"></div>
                        <p className="hero-card-foot">
                            Please return on or before the stamped date
                        </p>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default ImageSlider
